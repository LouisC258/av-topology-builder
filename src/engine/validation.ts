import { areSignalTypesCompatible, SIGNAL_TYPES } from '../data/signals';
import type {
  AVCableInstance,
  AVNodeInstance,
  AVRoom,
  AVZone,
  ValidationWarning,
} from '../types/av';

export function getZoneForNode(node: AVNodeInstance, zones: AVZone[]): AVZone | undefined {
  const cx = node.x + 110;
  const cy = node.y + 60;
  return zones.find(
    (z) => cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height
  );
}

export function validateRoom(room: AVRoom): {
  cables: AVCableInstance[];
  nodes: AVNodeInstance[];
  warnings: ValidationWarning[];
} {
  const warnings: ValidationWarning[] = [];
  const typeCounters: Record<string, number> = {};

  const nodes = room.nodes.map((n) => ({ ...n, hasIpConflict: false }));
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // 1. Auto-number cables & clear previous errors
  const cables = room.cables.map((cab) => {
    const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.LAN;
    typeCounters[spec.prefix] = (typeCounters[spec.prefix] || 0) + 1;
    const label = `${spec.prefix}-${String(typeCounters[spec.prefix]).padStart(2, '0')}`;
    return {
      ...cab,
      label,
      errors: [] as string[],
      warnings: [] as string[],
    };
  });

  // 2. Duplicate IP check within room
  const ipMap = new Map<string, AVNodeInstance[]>();
  nodes.forEach((n) => {
    const ip = (n.ip || '').trim();
    if (!ip) return;
    const list = ipMap.get(ip) || [];
    list.push(n);
    ipMap.set(ip, list);
  });

  ipMap.forEach((list, ip) => {
    if (list.length > 1) {
      list.forEach((n) => {
        n.hasIpConflict = true;
      });
      warnings.push({
        id: `ip_dup_${room.id}_${ip}`,
        roomId: room.id,
        roomName: room.name,
        level: 'error',
        title: `IP Address Conflict (${ip})`,
        desc: `${list.map((x) => x.label).join(' & ')} share the same static IP address.`,
        fixType: 'auto_ip',
        targetId: room.id,
        selectKind: 'node',
        selectId: list[0].id,
      });
    }
  });

  // 3. Per-cable engineering validation
  cables.forEach((cab) => {
    const sNode = nodeMap.get(cab.fromNode);
    const tNode = nodeMap.get(cab.toNode);
    if (!sNode || !tNode) return;

    const sPort = sNode.outputs.find((p) => p.id === cab.fromPort);
    const tPort = tNode.inputs.find((p) => p.id === cab.toPort);
    if (!sPort || !tPort) return;

    const sZone = getZoneForNode(sNode, room.zones);
    const tZone = getZoneForNode(tNode, room.zones);
    cab.isCrossZone = Boolean(
      (sZone && tZone && sZone.id !== tZone.id) || cab.length >= 15
    );
    cab.routingType = cab.isCrossZone
      ? 'Trunk (Inter-Zone Conduit)'
      : 'Patch (In-Rack / Local)';

    // Rule A: Port compatibility
    if (!areSignalTypesCompatible(sPort.type, tPort.type)) {
      const msg = `[${cab.label}] Interface mismatch: ${sNode.label} (${sPort.type}) → ${tNode.label} (${tPort.type})`;
      cab.errors.push(msg);
      warnings.push({
        id: `port_mismatch_${cab.id}`,
        roomId: room.id,
        roomName: room.name,
        level: 'error',
        title: `Signal Port Mismatch (${cab.label})`,
        desc: msg,
        selectKind: 'cable',
        selectId: cab.id,
      });
    }

    // Rule B: HDMI length > 15m
    if (cab.type === 'HDMI' && cab.length > 15) {
      const msg = `[${cab.label}] HDMI run is ${cab.length}m (>15m passive copper limit). Recommend AOC fiber HDMI or AVoIP/HDBT extension.`;
      cab.warnings.push(msg);
      warnings.push({
        id: `hdmi_len_${cab.id}`,
        roomId: room.id,
        roomName: room.name,
        level: 'warn',
        title: `HDMI Distance Limit Exceeded (${cab.label}: ${cab.length}m)`,
        desc: msg,
        fixType: 'fix_hdmi_length',
        targetId: cab.id,
        selectKind: 'cable',
        selectId: cab.id,
      });
    }

    // Rule C: Unbalanced Analog Audio Long Run -> Ground Loop 50Hz Hum Warning + 1-Click DI Box
    // Exclude Power Amp -> Loudspeaker high-level speaker runs (never insert DI box on speaker outputs!)
    const isSpeakerRun =
      sNode.typeId.includes('amp') ||
      sNode.name.toLowerCase().includes('amp') ||
      sNode.name.toLowerCase().includes('功放') ||
      tNode.typeId.includes('speaker') ||
      tNode.typeId.includes('line_array') ||
      tNode.name.toLowerCase().includes('speaker') ||
      tNode.name.toLowerCase().includes('喇叭');

    if (
      cab.type === 'AUDIO' &&
      !isSpeakerRun &&
      (sPort.unbalanced || cab.length >= 15) &&
      sNode.typeId !== 'di_box' &&
      tNode.typeId !== 'di_box'
    ) {
      const msg = `[${cab.label}] Long-run (${cab.length}m) unbalanced/cross-zone analog audio risk of 50Hz Ground Loop hum. Insert passive DI Box isolator.`;
      cab.warnings.push(msg);
      warnings.push({
        id: `ground_loop_${cab.id}`,
        roomId: room.id,
        roomName: room.name,
        level: 'warn',
        title: `50Hz Ground Loop Risk (${cab.label})`,
        desc: `${sNode.label} → ${tNode.label} (${cab.length}m analog)`,
        fixType: 'insert_di_box',
        targetId: cab.id,
        selectKind: 'cable',
        selectId: cab.id,
      });
    }

    // Rule D: 4K60 -> 1080p EDID bottleneck
    if (cab.type === 'HDMI' && sNode.resCap === '4K60' && tNode.resCap === '1080p') {
      const msg = `[${cab.label}] EDID / resolution bottleneck: 4K60 source feeding 1080p sink (${tNode.label}).`;
      cab.warnings.push(msg);
      warnings.push({
        id: `edid_${cab.id}`,
        roomId: room.id,
        roomName: room.name,
        level: 'warn',
        title: `4K60 → 1080p Resolution Bottleneck (${tNode.label})`,
        desc: msg,
        selectKind: 'node',
        selectId: tNode.id,
      });
    }

    // Rule E: Cat6A / Dante > 100m
    if ((cab.type === 'LAN' || cab.type === 'DANTE' || cab.type === 'HDBT') && cab.length > 100) {
      const msg = `[${cab.label}] Copper twisted-pair length is ${cab.length}m (>100m TIA-568 limit). Upgrade to OM3/OM4 Fiber.`;
      cab.errors.push(msg);
      warnings.push({
        id: `copper_len_${cab.id}`,
        roomId: room.id,
        roomName: room.name,
        level: 'error',
        title: `Cat6A 100m Limit Exceeded (${cab.label})`,
        desc: msg,
        selectKind: 'cable',
        selectId: cab.id,
      });
    }
  });

  // 4. PoE Budget & Switch Port utilization
  const totalPoeRequired = nodes.reduce((acc, n) => acc + (Number(n.poeWatts) || 0), 0);
  const switches = nodes.filter((n) => n.isSwitch);
  const totalPoeBudget = switches.reduce((acc, s) => acc + (Number(s.poeBudget) || 0), 0);

  if (totalPoeRequired > 0 && switches.length > 0 && totalPoeRequired > totalPoeBudget) {
    warnings.push({
      id: `poe_over_${room.id}`,
      roomId: room.id,
      roomName: room.name,
      level: 'error',
      title: `PoE Budget Exceeded (${totalPoeRequired}W > ${totalPoeBudget}W)`,
      desc: `Total PoE demand (${totalPoeRequired}W) exceeds switch PoE budget (${totalPoeBudget}W) in ${room.name}. Upgrade switch or add external PSU/injectors.`,
    });
  } else if (totalPoeRequired > 0 && totalPoeBudget > 0 && totalPoeRequired > totalPoeBudget * 0.85) {
    warnings.push({
      id: `poe_headroom_${room.id}`,
      roomId: room.id,
      roomName: room.name,
      level: 'warn',
      title: `Low PoE Headroom (${Math.round((totalPoeRequired / totalPoeBudget) * 100)}% used)`,
      desc: `PoE load is ${totalPoeRequired}W / ${totalPoeBudget}W. Recommend maintaining >=15% headroom for university reliability.`,
    });
  }

  // 5. Rack Thermal & UPS Check
  const rackNodes = nodes.filter((n) => n.ru > 0 && n.rackId !== 'UNMOUNTED');
  const rackWatts = rackNodes.reduce((acc, n) => acc + (Number(n.powerWatts) || 0), 0);
  const rackBtu = Math.round(rackWatts * 3.412);
  const hasUps = rackNodes.some((n) => n.isUps);

  if (rackNodes.length >= 4 && !hasUps) {
    warnings.push({
      id: `no_ups_${room.id}`,
      roomId: room.id,
      roomName: room.name,
      level: 'warn',
      title: `No Rackmount UPS Allocated (${room.name})`,
      desc: `AV Rack contains ${rackNodes.length} active rack units (${rackWatts}W / ${rackBtu} BTU/hr) with no UPS protection.`,
    });
  }

  if (rackWatts > 2800) {
    warnings.push({
      id: `rack_power_${room.id}`,
      roomId: room.id,
      roomName: room.name,
      level: 'warn',
      title: `Single 13A Circuit Load Warning (${rackWatts}W / ${rackBtu} BTU/hr)`,
      desc: `Rack power exceeds HK 13A (2860W @ 220V) single-spur limit. Specify dual dedicated 13A/16A circuits and active rack cooling.`,
    });
  }

  return { cables, nodes, warnings };
}

export function validateProjectCrossRoom(rooms: AVRoom[]): ValidationWarning[] {
  const allWarnings: ValidationWarning[] = [];
  const globalIpMap = new Map<string, Array<{ room: AVRoom; node: AVNodeInstance }>>();

  rooms.forEach((room) => {
    const res = validateRoom(room);
    allWarnings.push(...res.warnings);
    room.nodes.forEach((n) => {
      const ip = (n.ip || '').trim();
      if (!ip) return;
      const list = globalIpMap.get(ip) || [];
      list.push({ room, node: n });
      globalIpMap.set(ip, list);
    });
  });

  // Check cross-room IP conflicts if multiple rooms share IPs
  globalIpMap.forEach((entries, ip) => {
    const distinctRooms = new Set(entries.map((e) => e.room.id));
    if (distinctRooms.size > 1) {
      allWarnings.push({
        id: `cross_ip_${ip}`,
        roomId: entries[0].room.id,
        roomName: 'Project-Wide',
        level: 'warn',
        title: `Cross-Room IP Overlap (${ip})`,
        desc: `${entries.map((e) => `${e.room.code}:${e.node.label}`).join(' & ')} use ${ip}. Ensure separate VLAN/subnet isolation per room.`,
      });
    }
  });

  return allWarnings;
}

export function computeSignalTrace(
  startNodeId: string | null,
  cables: AVCableInstance[]
): { nodes: Set<string>; cables: Set<string> } {
  const visitedNodes = new Set<string>();
  const visitedCables = new Set<string>();
  if (!startNodeId) return { nodes: visitedNodes, cables: visitedCables };

  visitedNodes.add(startNodeId);
  // Traverse both downstream and upstream so engineer sees full signal chain
  const queueDown = [startNodeId];
  while (queueDown.length > 0) {
    const curr = queueDown.shift()!;
    cables.forEach((cab) => {
      if (cab.fromNode === curr && !visitedCables.has(cab.id)) {
        visitedCables.add(cab.id);
        if (!visitedNodes.has(cab.toNode)) {
          visitedNodes.add(cab.toNode);
          queueDown.push(cab.toNode);
        }
      }
    });
  }

  const queueUp = [startNodeId];
  while (queueUp.length > 0) {
    const curr = queueUp.shift()!;
    cables.forEach((cab) => {
      if (cab.toNode === curr && !visitedCables.has(cab.id)) {
        visitedCables.add(cab.id);
        if (!visitedNodes.has(cab.fromNode)) {
          visitedNodes.add(cab.fromNode);
          queueUp.push(cab.fromNode);
        }
      }
    });
  }

  return { nodes: visitedNodes, cables: visitedCables };
}
