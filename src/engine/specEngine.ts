import { buildDynamicGenericSpecForNode, type DynamicNodeSpec } from '../data/catalog';
import { getZoneForNode } from './validation';
import type {
  AVNodeInstance,
  AVProject,
  AVRoom,
  CatalogItem,
  TenderDocMode,
} from '../types/av';

export interface GroupedEquipmentRow {
  itemNo: number;
  category: string;
  rawName: string;
  genericTitle: string;
  displayTitle: string;
  pmHint?: string;
  spec: DynamicNodeSpec;
  rooms: string[];
  zones: string[];
  tags: string[];
  qty: number;
  unitPrice: number; // HKD
  subtotal: number; // HKD
  ru: number;
  poeWatts: number;
  powerWatts: number;
  inputSummary: string;
  outputSummary: string;
  sampleNode: AVNodeInstance;
}

export interface IpMatrixRow {
  roomCode: string;
  roomName: string;
  zoneName: string;
  tag: string;
  displayModel: string;
  ip: string;
  vlan: string;
  poeWatts: number;
  hasConflict: boolean;
}

export interface ComplianceMatrixRow {
  clauseRef: string;
  section: string;
  requirement: string;
  mandatory: 'Mandatory' | 'Desirable';
}

export function getScopeRooms(project: AVProject, scope: 'active' | 'all'): AVRoom[] {
  if (scope === 'all') return project.rooms;
  const active = project.rooms.find((r) => r.id === project.activeRoomId);
  return active ? [active] : project.rooms.slice(0, 1);
}

export function buildEquipmentSchedule(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): GroupedEquipmentRow[] {
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const rooms = getScopeRooms(project, scope);

  const grouped = new Map<
    string,
    {
      category: string;
      rawName: string;
      spec: DynamicNodeSpec;
      rooms: Set<string>;
      zones: Set<string>;
      tags: string[];
      qty: number;
      unitPrice: number;
      ru: number;
      poeWatts: number;
      powerWatts: number;
      inputSummary: string;
      outputSummary: string;
      sampleNode: AVNodeInstance;
    }
  >();

  rooms.forEach((room) => {
    room.nodes.forEach((n) => {
      const zone = getZoneForNode(n, room.zones);
      const zName = zone ? zone.name : 'Central AV Rack / General Area';
      const spec = buildDynamicGenericSpecForNode(n, catalogMap);
      const portSig = `${n.inputs.length}I_${n.outputs.length}O`;
      const key = `${n.name}__${portSig}__${spec.genericTitle}`;

      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          category: n.category.toUpperCase(),
          rawName: n.name,
          spec,
          rooms: new Set([`${room.code} (${room.name})`]),
          zones: new Set([zName]),
          tags: [n.label],
          qty: 1,
          unitPrice: Number(n.price) || 0,
          ru: Number(n.ru) || 0,
          poeWatts: Number(n.poeWatts) || 0,
          powerWatts: Number(n.powerWatts) || 0,
          inputSummary: `${n.inputs.length} IN (${n.inputs.map((p) => p.name).join(', ') || 'None'})`,
          outputSummary: `${n.outputs.length} OUT (${n.outputs.map((p) => p.name).join(', ') || 'None'})`,
          sampleNode: n,
        });
      } else {
        existing.qty += 1;
        existing.tags.push(n.label);
        existing.rooms.add(`${room.code} (${room.name})`);
        existing.zones.add(zName);
      }
    });
  });

  const rows: GroupedEquipmentRow[] = [];
  let idx = 1;
  grouped.forEach((g) => {
    let displayTitle = g.spec.genericTitle;
    let pmHint: string | undefined;
    if (mode === 'pm_draft') {
      pmHint = `[⚠️ PM REF ONLY — Remove before Tender Issue: ${g.rawName}]`;
    } else if (mode === 'as_built') {
      displayTitle = `${g.rawName} — ${g.spec.genericTitle}`;
    }

    rows.push({
      itemNo: idx++,
      category: g.category,
      rawName: g.rawName,
      genericTitle: g.spec.genericTitle,
      displayTitle,
      pmHint,
      spec: g.spec,
      rooms: Array.from(g.rooms),
      zones: Array.from(g.zones),
      tags: g.tags,
      qty: g.qty,
      unitPrice: g.unitPrice,
      subtotal: g.qty * g.unitPrice,
      ru: g.ru,
      poeWatts: g.poeWatts,
      powerWatts: g.powerWatts,
      inputSummary: g.inputSummary,
      outputSummary: g.outputSummary,
      sampleNode: g.sampleNode,
    });
  });

  return rows;
}

export function buildIpMatrix(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): IpMatrixRow[] {
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const rooms = getScopeRooms(project, scope);
  const rows: IpMatrixRow[] = [];

  rooms.forEach((room) => {
    room.nodes
      .filter((n) => (n.ip || '').trim() !== '')
      .forEach((n) => {
        const zone = getZoneForNode(n, room.zones);
        const spec = buildDynamicGenericSpecForNode(n, catalogMap);
        const connectedNetCable = room.cables.find(
          (c) =>
            (c.fromNode === n.id || c.toNode === n.id) &&
            c.vlan &&
            c.vlan !== 'N/A'
        );
        const vlan =
          n.vlan ||
          connectedNetCable?.vlan ||
          (n.category === 'audio'
            ? 'VLAN 20 (Dante)'
            : n.category === 'control'
              ? 'VLAN 10 (Ctrl)'
              : 'VLAN 30 (AVoIP)');

        rows.push({
          roomCode: room.code,
          roomName: room.name,
          zoneName: zone ? zone.name : 'Central AV Rack',
          tag: n.label,
          displayModel:
            mode === 'clean_tender'
              ? spec.genericTitle
              : mode === 'pm_draft'
                ? `${spec.genericTitle} [PM REF: ${n.name}]`
                : n.name,
          ip: n.ip.trim(),
          vlan,
          poeWatts: n.poeWatts || 0,
          hasConflict: Boolean(n.hasIpConflict),
        });
      });
  });

  return rows.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
}

export function buildComplianceMatrix(
  equipmentRows: GroupedEquipmentRow[],
  mode: TenderDocMode
): ComplianceMatrixRow[] {
  const rows: ComplianceMatrixRow[] = [
    {
      clauseRef: '1.1',
      section: 'General Requirements',
      requirement:
        'Turnkey supply, delivery, installation, configuration, programming, testing, commissioning, documentation, and user training.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '1.2',
      section: 'General Requirements',
      requirement:
        'All supplied equipment shall be brand new, current production models, 220V/50Hz Hong Kong EMSD compliant with BS1363/IEC power cords.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '1.3',
      section: 'General Requirements',
      requirement:
        'All structured cabling installed in false ceiling plenums and conduits shall be Low-Smoke Zero-Halogen (LSZH) with permanent machine-printed cable labels at both ends.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '1.4',
      section: 'General Requirements',
      requirement:
        'Minimum 12-month comprehensive on-site Defects Liability Period (DLP) including preventive maintenance and 4-hour response SLA during teaching semesters.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '2.1',
      section: 'System Integration',
      requirement:
        'Zero-frame-drop 4K60 4:4:4 end-to-end video distribution with HDCP 2.2/2.3 compliance and automatic EDID management.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '2.2',
      section: 'System Integration',
      requirement:
        'Dedicated AV VLAN segmentation (Control VLAN 10, Dante AoIP VLAN 20 with PTPv2 QoS, AVoIP Multicast VLAN 30 with IGMP Snooping v2/v3 & Fast-Leave).',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '2.3',
      section: 'System Integration',
      requirement:
        'Full ownership and delivery of uncompiled, unlocked source code for all Control System GUI, DSP audio files, and Network Switch configurations upon handover.',
      mandatory: 'Mandatory',
    },
  ];

  equipmentRows.forEach((eq) => {
    const label =
      mode === 'clean_tender'
        ? eq.genericTitle
        : mode === 'pm_draft'
          ? `${eq.genericTitle} ${eq.pmHint || ''}`
          : eq.rawName;
    rows.push({
      clauseRef: `3.${eq.itemNo}`,
      section: `Equipment Item ${eq.itemNo} (Qty: ${eq.qty})`,
      requirement: `${label} — ${eq.spec.perfSpec} Interfaces: ${eq.inputSummary}; ${eq.outputSummary}.`,
      mandatory: 'Mandatory',
    });
  });

  rows.push(
    {
      clauseRef: '4.1',
      section: 'Testing & Handover',
      requirement:
        'Submission of shop drawings, cable schedule, rack elevation, and IP allocation matrix for University approval prior to installation.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '4.2',
      section: 'Testing & Handover',
      requirement:
        'Execution of formal User Acceptance Test (UAT) covering signal verification, speech intelligibility (STI >= 0.65), acoustic echo cancellation, and 48-hour burn-in.',
      mandatory: 'Mandatory',
    },
    {
      clauseRef: '4.3',
      section: 'Training & O&M',
      requirement:
        'Conduct at least 2 sessions of hands-on operator & technical maintenance training with softcopy & hardcopy As-Built drawings and O&M Manual.',
      mandatory: 'Mandatory',
    }
  );

  return rows;
}

export function generateSwitchCli(
  project: AVProject,
  room: AVRoom,
  vendor: 'netgear' | 'cisco' = 'netgear'
): string {
  const switches = room.nodes.filter((n) => n.isSwitch);
  const switchIds = new Set(switches.map((s) => s.id));
  const mainSw = switches[0];
  const hostname = (mainSw?.label || `${room.code}-AV-SW01`).replace(/[^a-zA-Z0-9_-]/g, '-');

  // ONLY include cables actually connected to an AV Switch (never LED Cabinet or point-to-point HDBT!)
  const netCables = room.cables.filter(
    (c) =>
      (c.type === 'LAN' || c.type === 'DANTE' || c.type === 'FIBER' || c.type === 'HDBT') &&
      (switchIds.has(c.fromNode) || switchIds.has(c.toNode))
  );

  const lines: string[] = [
    '! =====================================================================',
    `! AUTO-GENERATED AV SWITCH CLI CONFIGURATION (${vendor === 'netgear' ? 'NETGEAR M4250 / M4350 AV Line' : 'Cisco Catalyst IOS-XE'})`,
    `! Project: ${project.metadata.name} (${project.metadata.dwg})`,
    `! Room: ${room.code} — ${room.name}`,
    `! Switch: ${mainSw ? `${mainSw.label} (${mainSw.name})` : 'No Managed Switch in Room'}`,
    `! Management IP: ${mainSw?.ip || '10.10.10.2/24'} | Rev: ${project.metadata.rev}`,
    `! Mapped Switch Ports: ${netCables.length} active endpoint(s)`,
    '! =====================================================================',
    '',
  ];

  if (!mainSw) {
    lines.push('! NOTE: No Managed AV Switch node detected in this room topology.');
    return lines.join('\n');
  }

  if (vendor === 'netgear') {
    lines.push(
      'enable',
      'configure',
      `hostname "${hostname}"`,
      '!',
      '! --- AV VLANs & IGMP Plus / Multicast Profiles ---',
      'vlan database',
      'vlan 10,20,30,40',
      'vlan name 10 "AV_Control_Mgmt"',
      'vlan name 20 "Dante_Audio_Primary"',
      'vlan name 30 "AVoIP_Video_Multicast"',
      'vlan name 40 "Campus_BYOD_Uplink"',
      'exit',
      'ip igmp snooping',
      'ip igmp snooping vlan 20',
      'ip igmp snooping vlan 30',
      'ip igmp snooping querier vlan 30',
      'ip igmp snooping fast-leave vlan 30',
      '!'
    );
  } else {
    lines.push(
      'enable',
      'configure terminal',
      `hostname ${hostname}`,
      '!',
      'vlan 10',
      ' name AV_Control_Mgmt',
      'vlan 20',
      ' name Dante_Audio_Primary',
      'vlan 30',
      ' name AVoIP_Video_Multicast',
      'vlan 40',
      ' name Campus_BYOD_Uplink',
      'exit',
      'ip igmp snooping',
      'ip igmp snooping vlan 30 immediate-leave',
      'ip igmp snooping vlan 30 querier',
      '!'
    );
  }

  // Allocate strictly unique sequential physical switch ports (never duplicate 1/0/1!)
  const usedCopperPorts = new Set<number>();
  const usedFiberPorts = new Set<number>();

  const allocatePort = (portName: string, isFiber: boolean): string => {
    const used = isFiber ? usedFiberPorts : usedCopperPorts;
    const m = portName.match(/\d+/);
    let candidate = m ? Number(m[0]) : isFiber ? 41 : 1;
    if (isFiber && candidate < 25) candidate = 25;
    while (used.has(candidate)) candidate += 1;
    used.add(candidate);
    if (isFiber) {
      return vendor === 'netgear' ? `1/0/${candidate} ! SFP+ Fiber` : `TenGigabitEthernet1/0/${candidate}`;
    }
    return vendor === 'netgear' ? `1/0/${candidate}` : `GigabitEthernet1/0/${candidate}`;
  };

  netCables.forEach((cab) => {
    const sNode = room.nodes.find((n) => n.id === cab.fromNode);
    const tNode = room.nodes.find((n) => n.id === cab.toNode);
    if (!sNode || !tNode) return;

    const sPort = sNode.outputs.find((p) => p.id === cab.fromPort);
    const tPort = tNode.inputs.find((p) => p.id === cab.toPort);
    const isFiber = cab.type === 'FIBER';

    let iface = '';
    let peer = '';
    if (tNode.isSwitch) {
      iface = allocatePort(tPort?.name || '', isFiber);
      peer = `${sNode.label} [${sPort?.name || 'OUT'}]`;
    } else {
      iface = allocatePort(sPort?.name || '', isFiber);
      peer = `${tNode.label} [${tPort?.name || 'IN'}]`;
    }

    const vlanNum =
      cab.type === 'DANTE' || cab.vlan.includes('20')
        ? 20
        : cab.vlan.includes('10')
          ? 10
          : cab.vlan.includes('40')
            ? 40
            : 30;

    lines.push(
      `interface ${iface}`,
      ` description "[${cab.label}] ${peer}"`,
      ' switchport mode access',
      ` switchport access vlan ${vlanNum}`
    );

    if (vlanNum === 20) {
      lines.push(
        vendor === 'netgear' ? ' qos trust dscp' : ' mls qos trust dscp',
        ' ! Profile: Dante AoIP (DSCP CS7 PTP / EF Audio)'
      );
    } else if (vlanNum === 30) {
      lines.push(
        vendor === 'netgear'
          ? ' ip igmp snooping fast-leave'
          : ' ip igmp snooping fast-leave',
        ' ! Profile: 4K60 AVoIP Multicast Stream'
      );
    }
    lines.push(
      vendor === 'netgear' ? ' spanning-tree portfast' : ' spanning-tree portfast edge',
      ' no shutdown',
      '!'
    );
  });

  lines.push(
    'end',
    vendor === 'netgear' ? 'write memory confirm' : 'write memory'
  );

  return lines.join('\n');
}

export function buildTenderMarkdown(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): string {
  const rows = buildEquipmentSchedule(project, catalog, mode, scope);
  const rooms = getScopeRooms(project, scope);
  const lines: string[] = [
    `# TECHNICAL SPECIFICATION FOR AUDIO-VISUAL SYSTEM`,
    ``,
    `- **Project Title**: ${project.metadata.name}`,
    `- **Tender Reference**: ${project.metadata.tenderRef}`,
    `- **Employer / Client**: ${project.metadata.client}`,
    `- **Department**: ${project.metadata.department}`,
    `- **Building / Venue**: ${project.metadata.building}`,
    `- **Drawing Reference**: ${project.metadata.dwg} (${project.metadata.rev})`,
    `- **Document Mode**: ${
      mode === 'clean_tender'
        ? 'FINAL CLEAN TENDER (100% Brand-Neutral)'
        : mode === 'pm_draft'
          ? 'PM REVIEW DRAFT (Contains Internal Reference Hints)'
          : 'INTERNAL AS-BUILT / BUDGET REFERENCE'
    }`,
    `- **Date**: ${project.metadata.date}`,
    ``,
    `## 1. GENERAL REQUIREMENTS & SCOPE OF WORKS`,
    project.metadata.overviewNarrative,
    ``,
    `### Covered Venues / Rooms`,
    ...rooms.map(
      (r) =>
        `- **${r.code} — ${r.name}** (${r.floor}, Capacity: ${r.capacity} pax): ${r.description}`
    ),
    ``,
    `## 2. SCHEDULE OF EQUIPMENT & MINIMUM TECHNICAL SPECIFICATIONS`,
    ``,
  ];

  rows.forEach((eq) => {
    lines.push(`### 2.${eq.itemNo} ${eq.displayTitle}`);
    if (eq.pmHint) lines.push(`> ${eq.pmHint}`);
    lines.push(
      `- **Quantity**: Not less than **${eq.qty}** unit(s)`,
      `- **Applicable Venue(s)**: ${eq.rooms.join(', ')}`,
      `- **Location / Zone(s)**: ${eq.zones.join(', ')}`,
      `- **System Tag(s)**: ${eq.tags.join(', ')}`,
      `- **Functional Description**: ${eq.spec.funcDesc}`,
      `- **Minimum Technical Performance**: ${eq.spec.perfSpec}`,
      `- **Input Interfaces**: ${eq.spec.inputSpecText}`,
      `- **Output Interfaces**: ${eq.spec.outputSpecText}`,
      `- **Mechanical & Mounting**: ${eq.spec.chassisSpecText}`,
      `- **Power & Thermal**: ${eq.spec.powerSpecText}`,
      ``
    );
  });

  return lines.join('\n');
}

export function buildUserGuideMarkdown(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): string {
  const rooms = getScopeRooms(project, scope);
  const ipRows = buildIpMatrix(project, catalog, mode, scope);
  const lines: string[] = [
    `# SYSTEM OPERATION & MAINTENANCE (O&M) MANUAL`,
    ``,
    `- **Project**: ${project.metadata.name}`,
    `- **Client**: ${project.metadata.client}`,
    `- **Reference**: ${project.metadata.dwg} | ${project.metadata.rev} | ${project.metadata.date}`,
    ``,
    `## 1. Quick-Start Daily Operation Guide`,
    `1. Tap the lectern or wall-mounted **Touch Control Panel** to wake the AV system.`,
    `2. Select **System Power ON** — displays/projectors will automatically power on and warm up within 15 seconds.`,
    `3. Choose your desired input source (**Lectern PC**, **USB-C / HDMI BYOD Laptop**, or **Wireless Presentation**).`,
    `4. Adjust program volume and microphone mute/level directly from the audio bar on the touch panel.`,
    `5. After class/meeting, press **System Shutdown** and confirm to conserve lamp/LED life and energy.`,
    ``,
    `## 2. Venue System Summary`,
    ...rooms.map((r) => {
      const totalWatts = r.nodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
      return `- **${r.code} — ${r.name}**: ${r.nodes.length} equipment units, ${r.cables.length} interconnections, est. power load ${totalWatts}W (${Math.round(totalWatts * 3.412)} BTU/hr).`;
    }),
    ``,
    `## 3. Preventive Maintenance Checklist (Quarterly)`,
    `- Verify AV rack ambient temperature (< 28°C) and clean air intake dust filters.`,
    `- Check UPS battery health and SNMP fault logs.`,
    `- Inspect wireless microphone rechargeable batteries and charging dock network status.`,
    `- Verify Dante Primary clock leader status and Switch IGMP Querier health.`,
    `- Test all lectern HDMI/USB-C user cables for mechanical wear.`,
    ``,
    `## 4. Networked Equipment Directory (${ipRows.length} Managed Endpoints)`,
    `| Room | System Tag | Equipment | IP Address | VLAN |`,
    `| --- | --- | --- | --- | --- |`,
    ...ipRows.map(
      (r) => `| ${r.roomCode} | ${r.tag} | ${r.displayModel} | ${r.ip} | ${r.vlan} |`
    ),
  ];

  return lines.join('\n');
}
