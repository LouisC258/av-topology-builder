import { calculateProjectBudget } from './budget';
import { buildDynamicGenericSpecForNode } from '../data/catalog';
import type {
  AVNodeInstance,
  AVProject,
  AVRoom,
  AVZone,
  CatalogItem,
  ProjectRevision,
  TenderDocMode,
} from '../types/av';

function getDisplayName(
  node: AVNodeInstance,
  catalog: CatalogItem[],
  mode: TenderDocMode
): string {
  if (mode === 'clean_tender') {
    const catMap = new Map(catalog.map((c) => [c.typeId, c]));
    const spec = buildDynamicGenericSpecForNode(node, catMap);
    return spec.genericTitle;
  }
  return node.name;
}

/* ============================================================================
 * 1. REVISION DIFF & VARIATION ORDER ENGINE (Rev 1.0 vs Current)
 * ========================================================================== */
export interface RevisionEquipDiffRow {
  model: string;
  qtyBefore: number;
  qtyAfter: number;
  qtyDelta: number;
  unitPriceHkd: number;
  costDeltaHkd: number;
  status: 'added' | 'removed' | 'changed';
}

export interface RevisionDiffResult {
  baselineRevLabel: string;
  baselineDate: string;
  budgetBefore: number;
  budgetAfter: number;
  budgetDelta: number;
  budgetDeltaPct: number;
  nodesBefore: number;
  nodesAfter: number;
  cablesBefore: number;
  cablesAfter: number;
  cableMetersBefore: number;
  cableMetersAfter: number;
  roomsAdded: string[];
  roomsRemoved: string[];
  equipmentDiff: RevisionEquipDiffRow[];
}

export function computeRevisionDiff(
  baseline: ProjectRevision,
  current: AVProject
): RevisionDiffResult {
  const baseProj: AVProject = {
    version: '6.0',
    metadata: baseline.snapshot.metadata,
    budgetConfig: baseline.snapshot.budgetConfig,
    rooms: baseline.snapshot.rooms,
    activeRoomId: baseline.snapshot.rooms[0]?.id || '',
    updatedAt: baseline.createdAt,
  };
  const baseBudget = calculateProjectBudget(baseProj);
  const currBudget = calculateProjectBudget(current);

  const countMap = (rooms: AVRoom[]) => {
    const m = new Map<string, { qty: number; unitPrice: number }>();
    rooms.forEach((r) =>
      r.nodes.forEach((n) => {
        const cur = m.get(n.name) || { qty: 0, unitPrice: n.price || 0 };
        cur.qty += 1;
        cur.unitPrice = n.price || cur.unitPrice;
        m.set(n.name, cur);
      })
    );
    return m;
  };

  const beforeMap = countMap(baseline.snapshot.rooms);
  const afterMap = countMap(current.rooms);
  const allModels = new Set([...beforeMap.keys(), ...afterMap.keys()]);

  const equipmentDiff: RevisionEquipDiffRow[] = [];
  allModels.forEach((model) => {
    const b = beforeMap.get(model);
    const a = afterMap.get(model);
    const qtyBefore = b?.qty || 0;
    const qtyAfter = a?.qty || 0;
    const qtyDelta = qtyAfter - qtyBefore;
    const unitPriceHkd = a?.unitPrice ?? b?.unitPrice ?? 0;
    const costDeltaHkd = qtyAfter * (a?.unitPrice ?? 0) - qtyBefore * (b?.unitPrice ?? 0);

    if (qtyDelta !== 0 || costDeltaHkd !== 0) {
      equipmentDiff.push({
        model,
        qtyBefore,
        qtyAfter,
        qtyDelta,
        unitPriceHkd,
        costDeltaHkd,
        status: qtyBefore === 0 ? 'added' : qtyAfter === 0 ? 'removed' : 'changed',
      });
    }
  });
  equipmentDiff.sort((x, y) => Math.abs(y.costDeltaHkd) - Math.abs(x.costDeltaHkd));

  const baseRoomCodes = new Set(baseline.snapshot.rooms.map((r) => `${r.code} ${r.name}`));
  const currRoomCodes = new Set(current.rooms.map((r) => `${r.code} ${r.name}`));
  const roomsAdded = [...currRoomCodes].filter((c) => !baseRoomCodes.has(c));
  const roomsRemoved = [...baseRoomCodes].filter((c) => !currRoomCodes.has(c));

  const metersOf = (rooms: AVRoom[]) =>
    rooms.reduce((s, r) => s + r.cables.reduce((cs, c) => cs + (c.length || 0), 0), 0);

  const budgetBefore = baseBudget.totals.grandTotal;
  const budgetAfter = currBudget.totals.grandTotal;
  const budgetDelta = budgetAfter - budgetBefore;
  const budgetDeltaPct = budgetBefore > 0 ? (budgetDelta / budgetBefore) * 100 : 0;

  return {
    baselineRevLabel: baseline.revLabel,
    baselineDate: baseline.createdAt,
    budgetBefore,
    budgetAfter,
    budgetDelta,
    budgetDeltaPct,
    nodesBefore: baseline.snapshot.rooms.reduce((s, r) => s + r.nodes.length, 0),
    nodesAfter: current.rooms.reduce((s, r) => s + r.nodes.length, 0),
    cablesBefore: baseline.snapshot.rooms.reduce((s, r) => s + r.cables.length, 0),
    cablesAfter: current.rooms.reduce((s, r) => s + r.cables.length, 0),
    cableMetersBefore: metersOf(baseline.snapshot.rooms),
    cableMetersAfter: metersOf(current.rooms),
    roomsAdded,
    roomsRemoved,
    equipmentDiff,
  };
}

/* ============================================================================
 * 2. AVoIP MULTICAST & UNIVERSITY ITSC NETWORK REQUEST MATRIX
 * ========================================================================== */
export interface MulticastItscRow {
  roomCode: string;
  tag: string;
  model: string;
  role: 'AVoIP Encoder' | 'AVoIP Decoder' | 'Dante Audio' | 'AV Switch' | 'Control / Mgmt' | 'Endpoint';
  ipAddress: string;
  vlan: string;
  multicastGroup: string;
  bandwidthGbps: number;
  poeWatts: number;
  igmpProfile: string;
  macAddress: string;
}

export function generateMulticastItscMatrix(
  rooms: AVRoom[],
  catalog: CatalogItem[],
  mode: TenderDocMode
): MulticastItscRow[] {
  const rows: MulticastItscRow[] = [];

  rooms.forEach((room, roomIdx) => {
    let videoMcastSeq = 10;
    let danteMcastSeq = 10;

    room.nodes.forEach((n) => {
      const hasNetPort =
        Boolean(n.ip) ||
        n.isSwitch ||
        n.inputs.some((p) => p.type === 'LAN' || p.type === 'DANTE' || p.type === 'FIBER') ||
        n.outputs.some((p) => p.type === 'LAN' || p.type === 'DANTE' || p.type === 'FIBER');
      if (!hasNetPort) return;

      const low = `${n.name} ${n.typeId} ${n.label}`.toLowerCase();
      let role: MulticastItscRow['role'] = 'Endpoint';
      let vlan = n.vlan || 'VLAN 10 (AV_CTRL)';
      let multicastGroup = n.multicastIp || 'Unicast Only';
      let igmpProfile = 'Standard Unicast';
      let bw = n.bwGbps || 0.05;

      if (n.isSwitch) {
        role = 'AV Switch';
        vlan = 'Trunk (VLAN 10, 20, 30)';
        multicastGroup = 'IGMP Querier (224.0.0.1)';
        igmpProfile = 'IGMPv2/v3 Snooping + Fast-Leave + PTPv2';
        bw = 10;
      } else if (
        low.includes('nvx-e') ||
        low.includes('nvx_e') ||
        low.includes('nvx-36') ||
        low.includes('nvx_36') ||
        low.includes('enc') ||
        low.includes('encoder')
      ) {
        role = 'AVoIP Encoder';
        vlan = n.vlan || 'VLAN 30 (AVoIP_VIDEO)';
        if (!n.multicastIp) {
          multicastGroup = `239.0.${roomIdx + 1}.${videoMcastSeq}`;
          videoMcastSeq += 2;
        }
        igmpProfile = 'IGMPv2 Multicast TX (DSCP CS4)';
        bw = Math.max(n.bwGbps || 0, 0.85);
      } else if (
        low.includes('nvx-d') ||
        low.includes('nvx_d') ||
        low.includes('dec') ||
        low.includes('decoder')
      ) {
        role = 'AVoIP Decoder';
        vlan = n.vlan || 'VLAN 30 (AVoIP_VIDEO)';
        multicastGroup = n.multicastIp || `Subscribes 239.0.${roomIdx + 1}.x`;
        igmpProfile = 'IGMPv2 Multicast RX (Fast-Leave)';
        bw = Math.max(n.bwGbps || 0, 0.85);
      } else if (
        n.category === 'audio' ||
        low.includes('dante') ||
        low.includes('mxa') ||
        low.includes('dsp') ||
        low.includes('q-sys')
      ) {
        role = 'Dante Audio';
        vlan = n.vlan || 'VLAN 20 (DANTE_AUDIO)';
        if (!n.multicastIp) {
          multicastGroup = `239.69.${roomIdx + 1}.${danteMcastSeq}`;
          danteMcastSeq += 1;
        }
        igmpProfile = 'Dante PTPv2 Clock + QoS DSCP EF/CS4';
        bw = Math.max(n.bwGbps || 0, 0.1);
      } else if (n.category === 'control') {
        role = 'Control / Mgmt';
        vlan = n.vlan || 'VLAN 10 (AV_CTRL)';
        multicastGroup = n.multicastIp || 'Unicast (HTTPS/CIP/SSH)';
        igmpProfile = 'Control Subnet / SSH / SNMP';
        bw = 0.05;
      }

      rows.push({
        roomCode: room.code,
        tag: n.label,
        model: getDisplayName(n, catalog, mode),
        role,
        ipAddress: n.ip || 'DHCP / TBD',
        vlan,
        multicastGroup,
        bandwidthGbps: Number(bw.toFixed(2)),
        poeWatts: n.poeWatts || 0,
        igmpProfile,
        macAddress: n.macAddress || 'TBD (Site T&C)',
      });
    });
  });

  return rows;
}

/* ============================================================================
 * 3. TOUCH PANEL UI & CONTROL LOGIC FUNCTIONAL MATRIX
 * ========================================================================== */
export interface ControlPageSpec {
  roomCode: string;
  pageName: string;
  uiControls: string;
  controlledDevices: string;
  protocol: string;
  automationRule: string;
}

export function generateControlLogicMatrix(
  rooms: AVRoom[],
  catalog: CatalogItem[],
  mode: TenderDocMode
): ControlPageSpec[] {
  const pages: ControlPageSpec[] = [];

  rooms.forEach((room) => {
    const names = (filterFn: (n: AVRoom['nodes'][number]) => boolean) => {
      const list = room.nodes
        .filter(filterFn)
        .map((n) => `${n.label} (${getDisplayName(n, catalog, mode)})`);
      return list.length > 0 ? list.slice(0, 6).join(', ') : 'Room System Devices';
    };

    const sources = room.nodes.filter((n) => {
      const l = `${n.name} ${n.label} ${n.typeId}`.toLowerCase();
      return (
        l.includes('pc') ||
        l.includes('laptop') ||
        l.includes('byod') ||
        l.includes('wallplate') ||
        l.includes('airmedia') ||
        l.includes('wireless') ||
        l.includes('apple') ||
        l.includes('visualizer') ||
        l.includes('doc')
      );
    });

    const displays = room.nodes.filter((n) => {
      const l = `${n.name} ${n.label} ${n.typeId}`.toLowerCase();
      return (
        l.includes('led') ||
        l.includes('projector') ||
        l.includes('display') ||
        l.includes('tv') ||
        l.includes('monitor')
      );
    });

    const cameras = room.nodes.filter((n) => {
      const l = `${n.name} ${n.label} ${n.typeId}`.toLowerCase();
      return l.includes('cam') || l.includes('ptz');
    });

    const audioNodes = room.nodes.filter((n) => n.category === 'audio');
    const ctrlNodes = room.nodes.filter((n) => n.category === 'control');

    pages.push({
      roomCode: room.code,
      pageName: '01. System Power & Macro Startup',
      uiControls: '1-Touch "System ON", "System OFF" (with 5s confirmation popup), Auto-Standby Timer (2hr idle)',
      controlledDevices: names((n) => displays.includes(n) || ctrlNodes.includes(n)),
      protocol: 'IP (TCP/PJLink) / RS-232 / Relay I/O',
      automationRule:
        'Startup powers on displays/LED processor, lowers motorized screen (if fitted), routes default Room PC, and unmutes program audio to -10dB nominal.',
    });

    pages.push({
      roomCode: room.code,
      pageName: '02. Video Source Routing & Blank/Freeze',
      uiControls: `Direct source buttons (${sources.length || 2} inputs) → Destination routing (${displays.length || 1} display outputs), Image Mute (Blank), Freeze`,
      controlledDevices:
        sources.length > 0
          ? sources.map((s) => s.label).join(', ') +
            ' → ' +
            (displays.map((d) => d.label).join(', ') || 'Main Display')
          : 'All Video Sources & Displays',
      protocol: 'AVoIP API / Matrix IP / CEC / RS-232',
      automationRule:
        'Auto-switching enabled for Lectern USB-C BYOD plug-in with manual override; HDCP & EDID locked to 4K60 4:4:4 where supported.',
    });

    pages.push({
      roomCode: room.code,
      pageName: '03. Audio Mixing, Mic Mute & Voice Lift',
      uiControls: 'Program Volume Fader + Mute, Speech/Mic Gain Fader + Mute, Ceiling/Handheld Mic Status LED Sync, Emergency Mute Override',
      controlledDevices:
        audioNodes.length > 0
          ? audioNodes.map((a) => a.label).join(', ')
          : 'Audio DSP, Microphones & Amplifiers',
      protocol: 'IP DSP Control API (SIS/QRC/UDP) + Dante LED Sync',
      automationRule:
        'Hardware mic mute buttons stay bi-directionally synchronized with Touch Panel status indicators (Green = Live, Red = Muted).',
    });

    if (cameras.length > 0) {
      pages.push({
        roomCode: room.code,
        pageName: '04. PTZ Camera Control & Hybrid Conferencing',
        uiControls: 'Pan / Tilt / Zoom D-Pad, 6× Recalled Camera Presets (Lectern / Whiteboard / Wide / Audience), Auto-Tracking ON/OFF, USB Camera Route to PC/BYOD',
        controlledDevices: cameras.map((c) => c.label).join(', '),
        protocol: 'VISCA-over-IP / UVC USB / IP API',
        automationRule:
          'Recalling "Lectern Preset" disables audience tracking; "Hybrid Teaching Mode" enables AEC reference feed to USB bridge.',
      });
    }

    pages.push({
      roomCode: room.code,
      pageName: cameras.length > 0 ? '05. Room Utilities & Technician Diagnostics' : '04. Room Utilities & Technician Diagnostics',
      uiControls: 'PIN-Protected Admin Page, Device Online/Offline Heartbeat Indicators, Display Lamp/Power Hours, Helpdesk Contact Info',
      controlledDevices: ctrlNodes.length > 0 ? ctrlNodes.map((c) => c.label).join(', ') : 'AV Control Processor & Touch Panel',
      protocol: 'SNMP / ICMP Ping / Campus Helpdesk REST API',
      automationRule:
        'Offline critical hardware (Switch, DSP, Control Processor) triggers warning banner on admin diagnostics page.',
    });
  });

  return pages;
}

/* ============================================================================
 * 4. MEP / E&M BUILDER'S WORK COORDINATION SCHEDULE
 * ========================================================================== */
export interface MepZoneRow {
  roomCode: string;
  roomName: string;
  zoneName: string;
  deviceCount: number;
  sockets13A: number;
  conduits25mm: number;
  dataDrops: number;
  powerWatts: number;
  btuPerHr: number;
  structuralNotes: string;
}

function findZoneForNode(zones: AVZone[], x: number, y: number): AVZone | null {
  for (const z of zones) {
    if (x >= z.x - 10 && x <= z.x + z.width + 10 && y >= z.y - 10 && y <= z.y + z.height + 10) {
      return z;
    }
  }
  return null;
}

export function generateMepCoordinationSchedule(rooms: AVRoom[]): MepZoneRow[] {
  const rows: MepZoneRow[] = [];

  rooms.forEach((room) => {
    const zoneBuckets = new Map<string, { zoneName: string; nodeIds: Set<string>; nodes: AVRoom['nodes'] }>();
    room.zones.forEach((z) => {
      zoneBuckets.set(z.id, { zoneName: z.name, nodeIds: new Set(), nodes: [] });
    });
    const unassigned = { zoneName: 'General / Unassigned Area', nodeIds: new Set<string>(), nodes: [] as AVRoom['nodes'] };

    room.nodes.forEach((n) => {
      const z = findZoneForNode(room.zones, n.x + 120, n.y + 60);
      if (z && zoneBuckets.has(z.id)) {
        const b = zoneBuckets.get(z.id)!;
        b.nodeIds.add(n.id);
        b.nodes.push(n);
      } else {
        unassigned.nodeIds.add(n.id);
        unassigned.nodes.push(n);
      }
    });

    const allBuckets = [...zoneBuckets.values(), ...(unassigned.nodes.length > 0 ? [unassigned] : [])];

    allBuckets.forEach((b) => {
      if (b.nodes.length === 0) return;
      const acPoweredDevices = b.nodes.filter((n) => (n.powerWatts || 0) > 0 && (n.poeWatts || 0) === 0);
      const isRackZone = /rack|equipment|av\s*cabinet/i.test(b.zoneName);
      const powerWatts = b.nodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
      const btuPerHr = Math.round(powerWatts * 3.412);

      // Count external cables crossing into/out of this zone
      const crossingCables = room.cables.filter(
        (c) =>
          (b.nodeIds.has(c.fromNode) && !b.nodeIds.has(c.toNode)) ||
          (!b.nodeIds.has(c.fromNode) && b.nodeIds.has(c.toNode))
      );
      const dataDrops = crossingCables.filter(
        (c) => c.type === 'LAN' || c.type === 'DANTE' || c.type === 'HDBT' || c.type === 'FIBER'
      ).length;

      // 13A twin sockets: rack gets dedicated 2x13A clean spur or 1 per 1500W; other zones 1 twin per 2 AC units (min 1 if AC exists)
      const sockets13A = isRackZone
        ? Math.max(2, Math.ceil(powerWatts / 1500) + 1)
        : acPoweredDevices.length > 0
          ? Math.max(1, Math.ceil(acPoweredDevices.length / 2))
          : 0;

      // 25mm conduits: max ~4 shielded AV cables per 25mm conduit + 1 spare
      const conduits25mm = crossingCables.length > 0 ? Math.max(1, Math.ceil(crossingCables.length / 4)) : 1;

      const notes: string[] = [];
      if (isRackZone) notes.push('Dedicated 13A/20A clean AV power + 24/7 HVAC exhaust');
      if (b.nodes.some((n) => /led\s*wall/i.test(n.name))) {
        notes.push('Reinforced structural wall backing + recessed power/data box behind LED frame');
      }
      if (b.nodes.some((n) => /projector|ceiling|mxa920|pendant/i.test(n.name))) {
        notes.push('Ceiling structural suspension / unistrut support + concealed draw-wire');
      }
      if (b.nodes.some((n) => /lectern|wallplate|floorbox/i.test(`${n.name} ${b.zoneName}`))) {
        notes.push('Floorbox / lectern grommet with separated AC power & ELV AV compartments');
      }
      if (notes.length === 0) notes.push('Standard ELV metal containment separated ≥150mm from HV mains');

      rows.push({
        roomCode: room.code,
        roomName: room.name,
        zoneName: b.zoneName,
        deviceCount: b.nodes.length,
        sockets13A,
        conduits25mm,
        dataDrops,
        powerWatts,
        btuPerHr,
        structuralNotes: notes.join('; '),
      });
    });
  });

  return rows;
}

/* ============================================================================
 * 5. CABLE REELS, CONNECTORS & CONSUMABLES BOM CALCULATOR
 * ========================================================================== */
export interface ConsumableItem {
  category: 'Bulk Cable' | 'Connectors' | 'Patch Cords' | 'Containment & Labels';
  item: string;
  spec: string;
  unit: string;
  qty: number;
  unitPriceHkd: number;
  subtotalHkd: number;
}

export function generateConsumablesBom(rooms: AVRoom[]): {
  items: ConsumableItem[];
  totalHkd: number;
} {
  let cat6aMeters = 0;
  let cat6aRuns = 0;
  let audioMeters = 0;
  let audioRuns = 0;
  let speakerMeters = 0;
  let speakerRuns = 0;
  let hdmiRuns = 0;
  let fiberRuns = 0;
  let usbRuns = 0;
  let totalRuns = 0;

  rooms.forEach((r) => {
    r.cables.forEach((c) => {
      totalRuns += 1;
      const len = c.length || 5;
      if (c.type === 'LAN' || c.type === 'DANTE' || c.type === 'HDBT') {
        cat6aMeters += len;
        cat6aRuns += 1;
      } else if (c.type === 'AUDIO' || c.type === 'RS232' || c.type === 'CONTROL_IO') {
        audioMeters += len;
        audioRuns += 1;
      } else if (c.type === 'SPEAKER') {
        speakerMeters += len;
        speakerRuns += 1;
      } else if (c.type === 'HDMI' || c.type === 'SDI') {
        hdmiRuns += 1;
      } else if (c.type === 'FIBER') {
        fiberRuns += 1;
      } else if (c.type === 'USB') {
        usbRuns += 1;
      }
    });
  });

  const items: ConsumableItem[] = [];
  const push = (
    category: ConsumableItem['category'],
    item: string,
    spec: string,
    unit: string,
    qty: number,
    unitPriceHkd: number
  ) => {
    if (qty <= 0) return;
    items.push({
      category,
      item,
      spec,
      unit,
      qty,
      unitPriceHkd,
      subtotalHkd: qty * unitPriceHkd,
    });
  };

  if (cat6aMeters > 0) {
    const drums = Math.max(1, Math.ceil((cat6aMeters * 1.15) / 305));
    push(
      'Bulk Cable',
      'Cat6A S/FTP LSZH Shielded Cable (305m Drum)',
      `10GbE / HDBaseT / Dante certified (${Math.round(cat6aMeters * 1.15)}m incl. 15% service loop)`,
      'Drum (305m)',
      drums,
      2450
    );
    const rj45Qty = Math.ceil(cat6aRuns * 2 * 1.15);
    push(
      'Connectors',
      'Shielded Cat6A RJ45 Field-Termination Plugs + Strain Boots',
      'Tool-less / pass-through shielded 8P8C (2/run + 15% spare)',
      'Pcs',
      rj45Qty,
      28
    );
    push(
      'Patch Cords',
      'Factory-Certified Cat6A Shielded Patch Cord (1m–2m)',
      'Rack switch-to-patch-panel & endpoint interconnects',
      'Pcs',
      Math.max(2, cat6aRuns),
      45
    );
  }

  if (audioMeters > 0) {
    const reels = Math.max(1, Math.ceil((audioMeters * 1.15) / 100));
    push(
      'Bulk Cable',
      '22AWG Foil-Shielded Balanced Audio / RS-232 Cable (100m Reel)',
      `Belden 9451 / equivalent LSZH (${Math.round(audioMeters * 1.15)}m incl. 15% loop)`,
      'Reel (100m)',
      reels,
      780
    );
    push(
      'Connectors',
      'Neutrik XLR / 3-Pin 3.81mm Euroblock Phoenix Connectors',
      'Balanced audio & RS-232 termination (2/run + spare)',
      'Pcs',
      Math.ceil(audioRuns * 2 * 1.15),
      35
    );
  }

  if (speakerMeters > 0) {
    const spkReels = Math.max(1, Math.ceil((speakerMeters * 1.15) / 100));
    push(
      'Bulk Cable',
      '14AWG 2-Core OFC LSZH Loudspeaker Cable (100m Reel)',
      `Low-impedance / 100V line rated (${Math.round(speakerMeters * 1.15)}m incl. 15% loop)`,
      'Reel (100m)',
      spkReels,
      920
    );
    push(
      'Connectors',
      '2-Pin SpeakON / Euroblock Speaker Terminals',
      'Amplifier & loudspeaker termination',
      'Pcs',
      Math.ceil(speakerRuns * 2 * 1.15),
      42
    );
  }

  if (hdmiRuns > 0) {
    push(
      'Patch Cords',
      'Ultra High Speed 4K60 4:4:4 Certified HDMI 2.0/2.1 Leads',
      'Locking / low-profile commercial patch leads',
      'Pcs',
      hdmiRuns,
      180
    );
  }

  if (fiberRuns > 0) {
    push(
      'Patch Cords',
      'OM4 Multimode Duplex LC-LC Fiber Patch Leads',
      '10G SFP+ AVoIP switch uplink & long-haul video',
      'Pcs',
      fiberRuns,
      260
    );
  }

  if (usbRuns > 0) {
    push(
      'Patch Cords',
      'Shielded USB 3.2 / USB-C Active Commercial Cables',
      'BYOD / Camera UVC / DSP audio bridge leads',
      'Pcs',
      usbRuns,
      220
    );
  }

  if (totalRuns > 0) {
    push(
      'Containment & Labels',
      'Heat-Shrink Cable Marker Tubes & Velcro Cable Management Kit',
      `Laser-printed dual-end ID labels for ${totalRuns} cable runs + rack dressing`,
      'Lot',
      Math.max(1, rooms.length),
      450
    );
  }

  const totalHkd = items.reduce((s, it) => s + it.subtotalHkd, 0);
  return { items, totalHkd };
}

/* ============================================================================
 * 6. BROTHER P-TOUCH / BRADY LABEL PRINTER CSV EXPORTER & ITSC CSV
 * ========================================================================== */
function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function generateCableLabelCsv(rooms: AVRoom[]): string {
  const header = [
    'Cable_ID',
    'Room_Code',
    'Signal_Type',
    'From_Device',
    'From_Port',
    'To_Device',
    'To_Port',
    'Length_m',
    'VLAN',
    'Print_Label_Short',
  ];
  const lines = [header.join(',')];
  rooms.forEach((r) => {
    const nodeMap = new Map(r.nodes.map((n) => [n.id, n]));
    r.cables.forEach((c) => {
      const fn = nodeMap.get(c.fromNode);
      const tn = nodeMap.get(c.toNode);
      const fp = fn?.outputs.find((p) => p.id === c.fromPort)?.name || c.fromPort;
      const tp = tn?.inputs.find((p) => p.id === c.toPort)?.name || c.toPort;
      const shortLbl = `${c.label} | ${fn?.label || '?'} -> ${tn?.label || '?'}`;
      lines.push(
        [
          c.label,
          r.code,
          c.type,
          fn?.label || 'Unknown',
          fp,
          tn?.label || 'Unknown',
          tp,
          c.length,
          c.vlan || 'N/A',
          shortLbl,
        ]
          .map(csvEscape)
          .join(',')
      );
    });
  });
  return '\uFEFF' + lines.join('\r\n');
}

export function generateAssetLabelCsv(rooms: AVRoom[]): string {
  const header = [
    'Asset_Tag',
    'Room_Code',
    'Model_Name',
    'Category',
    'Rack_ID',
    'IP_Address',
    'Serial_No',
    'MAC_Address',
    'T&C_Status',
  ];
  const lines = [header.join(',')];
  rooms.forEach((r) => {
    r.nodes.forEach((n) => {
      lines.push(
        [
          n.label,
          r.code,
          n.name,
          n.category.toUpperCase(),
          n.rackId,
          n.ip || 'N/A',
          n.serialNo || '',
          n.macAddress || '',
          n.commissioned ? 'PASS' : 'PENDING',
        ]
          .map(csvEscape)
          .join(',')
      );
    });
  });
  return '\uFEFF' + lines.join('\r\n');
}

export function generateItscMulticastCsv(rows: MulticastItscRow[]): string {
  const header = [
    'Room',
    'Device_Tag',
    'Model',
    'Network_Role',
    'IP_Address',
    'VLAN',
    'Multicast_Group',
    'Est_Bandwidth_Gbps',
    'PoE_Watts',
    'IGMP_QoS_Profile',
    'MAC_Address',
  ];
  const lines = [header.join(',')];
  rows.forEach((r) => {
    lines.push(
      [
        r.roomCode,
        r.tag,
        r.model,
        r.role,
        r.ipAddress,
        r.vlan,
        r.multicastGroup,
        r.bandwidthGbps,
        r.poeWatts,
        r.igmpProfile,
        r.macAddress,
      ]
        .map(csvEscape)
        .join(',')
    );
  });
  return '\uFEFF' + lines.join('\r\n');
}
