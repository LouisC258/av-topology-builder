import { DEFAULT_CATALOG } from '../data/catalog';
import { areSignalTypesCompatible } from '../data/signals';
import { createCable, createNodeFromCatalog, genId } from '../data/templates';
import { autoLayoutRoom } from './layout';
import { validateRoom } from './validation';
import type {
  AVCableInstance,
  AVNodeInstance,
  AVRoom,
  CatalogItem,
  SignalType,
} from '../types/av';

export type VenueType =
  | 'active_learning'
  | 'lecture_theatre'
  | 'boardroom'
  | 'seminar_classroom'
  | 'auditorium'
  | 'divisible_room';

export interface SuggestedLineItem {
  id: string;
  typeId: string;
  qty: number;
  note?: string;
}

export interface RoomGeneratorInput {
  code: string;
  name: string;
  floor: string;
  lengthMeters: number;
  widthMeters: number;
  capacity: number;
  venueType: VenueType;
  items: SuggestedLineItem[];
  autoAddGlue: boolean; // Auto-add PoE Switch / AVoIP Enc-Dec / DSP / Control / UPS if missing
}

export interface RoomSizingAdvisory {
  areaSqm: number;
  maxViewingMeters: number;
  minDisplayInches: number;
  recommendedCeilingMics: number;
  recommendedSpeakers: number;
  recommendedArchitecture: 'AVoIP (4K60 1G)' | 'HDBT / Matrix' | 'Compact BYOD Switcher';
  summary: string;
}

export function computeRoomAdvisory(
  lengthMeters: number,
  widthMeters: number,
  capacity: number,
  venueType: VenueType
): RoomSizingAdvisory {
  const L = Math.max(3, Number(lengthMeters) || 10);
  const W = Math.max(3, Number(widthMeters) || 8);
  const pax = Math.max(4, Number(capacity) || 40);
  const areaSqm = Math.round(L * W);
  const maxViewingMeters = Number((L * 0.88).toFixed(1));
  // AVIXA DISCAS Basic Decision Making (~6x image height -> ~10" diagonal per meter viewing distance)
  const minDisplayInches = Math.min(220, Math.max(65, Math.round(maxViewingMeters * 11.5)));
  const recommendedCeilingMics = Math.max(1, Math.min(6, Math.ceil(areaSqm / 48)));
  const recommendedSpeakers = Math.max(2, Math.min(12, Math.ceil(areaSqm / 22) * 2));

  let recommendedArchitecture: RoomSizingAdvisory['recommendedArchitecture'] = 'AVoIP (4K60 1G)';
  if (pax <= 16 && areaSqm <= 36) {
    recommendedArchitecture = 'Compact BYOD Switcher';
  } else if (venueType === 'seminar_classroom' && pax <= 60) {
    recommendedArchitecture = 'HDBT / Matrix';
  }

  const displayHint =
    minDisplayInches >= 130
      ? `165" LED Wall or Dual 4K Laser Projectors`
      : minDisplayInches >= 95
        ? `4K Laser Projector or 98" Commercial Display`
        : `${minDisplayInches >= 80 ? '85"' : '75"'} 4K Commercial Display`;

  return {
    areaSqm,
    maxViewingMeters,
    minDisplayInches,
    recommendedCeilingMics,
    recommendedSpeakers,
    recommendedArchitecture,
    summary: `${areaSqm} m² (${L}m × ${W}m), ${pax} pax → Viewing ${maxViewingMeters}m (recommend ${displayHint}), ${recommendedCeilingMics}x ceiling array mic(s), ${recommendedArchitecture}.`,
  };
}

export function suggestItemsForRoom(
  lengthMeters: number,
  widthMeters: number,
  capacity: number,
  venueType: VenueType
): SuggestedLineItem[] {
  const adv = computeRoomAdvisory(lengthMeters, widthMeters, capacity, venueType);
  const items: SuggestedLineItem[] = [];
  const push = (typeId: string, qty: number, note?: string) => {
    if (qty <= 0) return;
    const existing = items.find((i) => i.typeId === typeId);
    if (existing) existing.qty += qty;
    else items.push({ id: genId('sug'), typeId, qty, note });
  };

  // 1. Primary Presentation Sources
  if (venueType !== 'boardroom') push('room_pc', 1, 'Lectern Workstation');
  push('usbc_wallplate_tx', 1, 'BYOD USB-C / HDMI');
  push('airmedia_am3200', 1, 'Wireless Presentation');

  // 2. Main Display / Projection
  if (venueType === 'auditorium' || adv.minDisplayInches >= 135) {
    push('novastar_vx1000', 1, 'LED Processor');
    push('led_wall_165', 1, 'Main Fine-Pitch LED Wall');
    if (capacity >= 100) push('display_tv', 2, 'Side Repeater 85" TVs');
  } else if (venueType === 'lecture_theatre') {
    push('laser_proj', capacity >= 80 ? 2 : 1, 'Main 4K Laser Projection');
  } else if (venueType === 'active_learning') {
    push('laser_proj', 1, 'Main Front Projection');
    const pods = Math.max(2, Math.min(4, Math.floor(capacity / 24)));
    push('touch_tv_65', pods, 'Student Pod Interactive Displays');
  } else if (venueType === 'divisible_room') {
    push('display_tv', 2, 'Room A & Room B Main 85" Displays');
  } else {
    push('display_tv', capacity >= 24 ? 2 : 1, '4K Commercial Display');
  }

  // 3. Hybrid Cameras & Lecture Capture
  if (capacity >= 16) {
    push('ptz_cam', capacity >= 120 || venueType === 'auditorium' ? 2 : 1, 'Hybrid / Capture PTZ');
  }
  if (venueType === 'lecture_theatre' || venueType === 'active_learning' || venueType === 'auditorium') {
    push('capture_recorder_dual', 1, 'LMS Lecture Capture');
  }

  // 4. Audio Capture (Mics) & Reinforcement
  if (venueType === 'auditorium' || capacity >= 150) {
    push('sennheiser_skm', 2, 'Wireless Handheld Mics');
    push('sennheiser_sk', 2, 'Wireless Lapel Beltpacks');
    push('sennheiser_asa', 1, 'UHF Antenna Splitter');
    push('sennheiser_ewdx_em4', 1, '4-Ch Dante Wireless Receiver');
    push('extron_dmp128', 1, 'Main Audio DSP');
    push('power_amp', 1, 'FOH Power Amplifier');
    push('line_array', 1, 'Main PA Speaker System');
  } else {
    if (capacity <= 12) {
      push('shure_mxa310', 1, 'Table Array Mic');
    } else {
      push('ceiling_mic', Math.min(3, adv.recommendedCeilingMics), 'Beamforming Ceiling Array');
    }
    if (capacity >= 40) {
      push('shure_handheld', 2, 'Presenter Wireless Mics');
      push('shure_ulxd', 1, 'Quad Wireless Receiver');
    }
    push(capacity <= 20 ? 'qsys_core' : 'extron_dmp128', 1, 'Audio DSP w/ AEC & Dante');
    if (capacity <= 80) {
      push('shure_mxn5w', Math.min(4, Math.max(2, Math.ceil(adv.areaSqm / 35))), 'PoE Dante Ceiling Speakers');
    } else {
      push('power_amp', 1, 'Commercial Power Amplifier');
      push('line_array', 1, 'Wall/Ceiling Loudspeaker System');
    }
  }

  // 5. Video Distribution / Switching
  if (adv.recommendedArchitecture === 'AVoIP (4K60 1G)') {
    const encCount = Math.min(4, Math.max(2, venueType === 'active_learning' ? 3 : 2));
    const decCount = Math.min(4, Math.max(2, venueType === 'active_learning' ? 3 : 2));
    push('nvx_363', encCount, '4K60 AVoIP Encoders');
    push('nvx_d30', decCount, '4K60 AVoIP Decoders');
  } else if (adv.recommendedArchitecture === 'HDBT / Matrix') {
    push('extron_dtp84', 1, '8x4 Scaling Presentation Matrix');
  } else {
    push('kramer_swt3', 1, 'USB-C & HDMI Auto Switcher');
  }

  // 6. Control, Network Switch & UPS
  push('crestron_cp4', 1, 'Central Control Processor');
  push('touch_panel', venueType === 'divisible_room' ? 2 : 1, '10.1" PoE Touch Panel');

  if (adv.recommendedArchitecture === 'AVoIP (4K60 1G)' && capacity >= 80) {
    push('netgear_m4250_40', 1, '40-Port PoE+ AV Core Switch');
  } else if (capacity >= 25) {
    push('netgear_m4250_26xf', 1, '24-Port PoE+ AV Switch');
  } else {
    push('netgear_m4250_10', 1, '8-Port PoE+ AV Switch');
  }

  if (capacity >= 30) {
    push('ups_3000va_online', 1, 'Rackmount Online UPS');
  }

  return items;
}

/**
 * Fuzzy parser for user-pasted bilingual item lists (EN / 繁中).
 * Accepts lines like: "2x Shure MXA920", "165 inch LED wall", "2部 75吋電視", "Crestron CP4N x1"
 */
export function parseTextItemList(
  rawText: string,
  catalog: CatalogItem[]
): { matched: SuggestedLineItem[]; unmatchedLines: string[] } {
  const lines = rawText
    .split(/\r?\n|,|;/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const matched: SuggestedLineItem[] = [];
  const unmatchedLines: string[] = [];

  const keywordRules: Array<{ regex: RegExp; typeId: string }> = [
    { regex: /mxa\s*920|tcc\s*2|天花.*咪|ceiling.*mic/i, typeId: 'ceiling_mic' },
    { regex: /mxa\s*710|線性.*咪|linear.*mic/i, typeId: 'shure_mxa710' },
    { regex: /mxa\s*310|桌面.*咪|table.*mic|boundary/i, typeId: 'shure_mxa310' },
    { regex: /mxn5|poe.*speaker|dante.*speaker|網絡.*喇叭|天花喇叭/i, typeId: 'shure_mxn5w' },
    { regex: /ulxd|無線.*接收|quad.*receiver/i, typeId: 'shure_ulxd' },
    { regex: /ew-?dx.*em|senn.*receiver/i, typeId: 'sennheiser_ewdx_em4' },
    { regex: /handheld|手持咪|skm/i, typeId: 'shure_handheld' },
    { regex: /beltpack|腰包|lapel|lavalier/i, typeId: 'shure_beltpack' },
    { regex: /ua844|asa|天線分配|antenna.*split/i, typeId: 'shure_ua844' },
    { regex: /p300|intellimix/i, typeId: 'qsys_core' },
    { regex: /dmp\s*128|dsp|音訊處理/i, typeId: 'extron_dmp128' },
    { regex: /stage\s*box/i, typeId: 'dante_stagebox_16x8' },
    { regex: /di\s*box/i, typeId: 'di_box' },
    { regex: /power\s*amp|功放|amplifier/i, typeId: 'power_amp' },
    { regex: /line\s*array|speaker|喇叭|pa\b/i, typeId: 'line_array' },
    { regex: /vx1000|sending\s*box|led.*proc/i, typeId: 'novastar_vx1000' },
    { regex: /led\s*wall|led\s*顯示|165.*led|video\s*wall/i, typeId: 'led_wall_165' },
    { regex: /projector|投影機|雷射投影/i, typeId: 'laser_proj' },
    { regex: /touch.*tv|touch.*display|interactive.*display|觸控電視|觸控屏顯示/i, typeId: 'touch_tv_65' },
    { regex: /tv|display|顯示屏|電視|monitor/i, typeId: 'display_tv' },
    { regex: /ptz|camera|攝影機|鏡頭/i, typeId: 'ptz_cam' },
    { regex: /capture|recorder|錄播/i, typeId: 'capture_recorder_dual' },
    { regex: /airmedia|am-?3200|無線投屏|wireless.*byod|barco|clickshare/i, typeId: 'airmedia_am3200' },
    { regex: /wallplate|usb-?c.*tx|牆盒/i, typeId: 'usbc_wallplate_tx' },
    { regex: /room\s*pc|駐場電腦|lectern\s*pc|\bpc\b/i, typeId: 'room_pc' },
    { regex: /laptop|手提電腦|byod/i, typeId: 'laptop' },
    { regex: /nvx.*363|nvx.*360|nvx.*350|transceiver/i, typeId: 'nvx_363' },
    { regex: /nvx.*d30|nvx.*dec|avoip.*dec/i, typeId: 'nvx_d30' },
    { regex: /nvx.*e30|nvx.*enc|avoip.*enc|nvx/i, typeId: 'nvx_e30' },
    { regex: /dtp.*84|crosspoint|matrix|矩陣/i, typeId: 'extron_dtp84' },
    { regex: /swt3|vp-?529|sw-?620|switcher|切換器/i, typeId: 'kramer_swt3' },
    { regex: /cp4|ipcp|sl-?280|中控主機|control.*proc/i, typeId: 'crestron_cp4' },
    { regex: /ts-?1070|tsw|tlp|kt-?1010|touch\s*panel|觸控面板|觸控屏/i, typeId: 'touch_panel' },
    { regex: /40g|48.*port|m4250.*40/i, typeId: 'netgear_m4250_40' },
    { regex: /26g|24.*port|m4250.*26/i, typeId: 'netgear_m4250_26xf' },
    { regex: /m4250|m4350|poe.*switch|av.*switch|switch|交換機/i, typeId: 'netgear_m4250_26xf' },
    { regex: /ups|不斷電/i, typeId: 'ups_3000va_online' },
    { regex: /pdu|排插/i, typeId: 'acc_pdu' },
    { regex: /patch\s*panel|配架/i, typeId: 'acc_patch' },
  ];

  const allCatalog = catalog.length > 0 ? catalog : DEFAULT_CATALOG;

  for (const rawLine of lines) {
    // Parse quantity patterns: "2x ...", "2 pcs ...", "x3", "2部 ...", "雙投影"
    let qty = 1;
    let clean = rawLine.replace(/^[-•*\d.)]+\s*/, '').trim();
    const prefixQty = clean.match(/^(\d+)\s*(?:x|×|pcs?|units?|sets?|部|隻|支|套|個|台)\s*/i);
    const suffixQty = clean.match(/\s*(?:x|×)\s*(\d+)$/i);
    if (prefixQty) {
      qty = Math.min(12, Math.max(1, Number(prefixQty[1])));
      clean = clean.slice(prefixQty[0].length).trim();
    } else if (suffixQty) {
      qty = Math.min(12, Math.max(1, Number(suffixQty[1])));
      clean = clean.slice(0, clean.length - suffixQty[0].length).trim();
    } else if (/^雙|dual\b/i.test(clean)) {
      qty = 2;
    }

    // 1. Direct catalog match by typeId or model token
    const lower = clean.toLowerCase();
    let foundTypeId: string | null = null;
    const direct = allCatalog.find(
      (c) =>
        lower.includes(c.typeId.replace(/_/g, ' ')) ||
        lower.includes(c.typeId.replace(/_/g, '-')) ||
        c.name.toLowerCase().includes(lower)
    );
    if (direct) {
      foundTypeId = direct.typeId;
    } else {
      for (const rule of keywordRules) {
        if (rule.regex.test(clean)) {
          foundTypeId = rule.typeId;
          break;
        }
      }
    }

    if (foundTypeId) {
      const existing = matched.find((m) => m.typeId === foundTypeId);
      if (existing) existing.qty = Math.min(12, existing.qty + qty);
      else matched.push({ id: genId('p'), typeId: foundTypeId, qty, note: clean });
    } else {
      unmatchedLines.push(rawLine);
    }
  }

  return { matched, unmatchedLines };
}

/**
 * Deterministically builds a complete, auto-wired, dimension-scaled, zero-overlap AVRoom schematic!
 */
export function generateRoomSchematic(
  input: RoomGeneratorInput,
  catalog: CatalogItem[]
): AVRoom {
  const allCatalog = catalog.length > 0 ? catalog : DEFAULT_CATALOG;
  const L = Math.max(4, Number(input.lengthMeters) || 10);
  const W = Math.max(4, Number(input.widthMeters) || 8);
  const items = input.items.map((x) => ({ ...x }));

  // Helper to check if a device role already exists in items
  const hasAny = (pred: (id: string) => boolean) => items.some((i) => i.qty > 0 && pred(i.typeId));
  const addIfMissing = (typeId: string, qty = 1) => {
    if (!items.some((i) => i.typeId === typeId)) {
      items.push({ id: genId('glue'), typeId, qty });
    }
  };

  // Auto-add essential system glue hardware if user enabled autoAddGlue
  if (input.autoAddGlue) {
    const hasLedWall = hasAny((id) => id.includes('led_wall'));
    const hasLedProc = hasAny((id) => id.includes('novastar') || id.includes('vx1000'));
    if (hasLedWall && !hasLedProc) addIfMissing('novastar_vx1000', 1);

    const hasMics = hasAny(
      (id) =>
        id.includes('mic') ||
        id.includes('mxa') ||
        id.includes('tcc') ||
        id.includes('ulxd') ||
        id.includes('ewdx') ||
        id.includes('handheld') ||
        id.includes('beltpack')
    );
    const hasDsp = hasAny(
      (id) =>
        id.includes('dsp') ||
        id.includes('dmp') ||
        id.includes('p300') ||
        id.includes('qsys') ||
        id.includes('afm')
    );
    if (hasMics && !hasDsp) addIfMissing('extron_dmp128', 1);

    const hasNetDevices = hasAny(
      (id) =>
        id.includes('nvx') ||
        id.includes('nhd') ||
        id.includes('nav') ||
        id.includes('mxa') ||
        id.includes('tcc') ||
        id.includes('mxn5') ||
        id.includes('touch_panel') ||
        id.includes('cp4')
    );
    const hasSwitch = hasAny(
      (id) =>
        id.includes('m4250') ||
        id.includes('m4350') ||
        id.includes('sw_8p') ||
        id.includes('cisco')
    );
    if (hasNetDevices && !hasSwitch) {
      const totalUnits = items.reduce((s, i) => s + i.qty, 0);
      addIfMissing(totalUnits >= 14 ? 'netgear_m4250_40' : 'netgear_m4250_26xf', 1);
    }

    const hasRackUnits = items.reduce((s, i) => {
      const tpl = allCatalog.find((c) => c.typeId === i.typeId);
      return s + (tpl?.ru ? i.qty : 0);
    }, 0);
    const hasUps = hasAny((id) => id.includes('ups'));
    if (hasRackUnits >= 4 && !hasUps) addIfMissing('ups_3000va_online', 1);
  }

  // Instantiate nodes into 3 architectural zones (Left: Sources/Capture, Center: Core Rack, Right: Displays/PA)
  const zSrc = { id: genId('zone'), name: `Sources, Lectern & Capture (${L}m × ${W}m)`, x: 30, y: 40, width: 320, height: 680, color: '#3b82f6' };
  const zRack = { id: genId('zone'), name: 'Central AV Equipment Rack (Rack 1)', x: 460, y: 40, width: 340, height: 680, color: '#8b5cf6' };
  const zOut = { id: genId('zone'), name: 'Front Displays, LED Wall & PA Zone', x: 910, y: 40, width: 340, height: 680, color: '#10b981' };

  const nodes: AVNodeInstance[] = [];
  const prefix = (input.code || 'RM').toUpperCase().replace(/[^A-Z0-9-]/g, '');

  const classifyColumn = (n: AVNodeInstance): 'src' | 'rack' | 'out' => {
    const id = n.typeId.toLowerCase();
    if (
      id.includes('led_wall') ||
      id.includes('novastar') ||
      id.includes('display') ||
      id.includes('tv') ||
      id.includes('proj') ||
      id.includes('speaker') ||
      id.includes('mxn5') ||
      id.includes('line_array') ||
      id.includes('power_amp')
    ) {
      return 'out';
    }
    if (
      n.isSwitch ||
      n.isUps ||
      n.ru > 0 ||
      id.includes('nvx_d') ||
      id.includes('nhd500_rx') ||
      id.includes('dsp') ||
      id.includes('dmp') ||
      id.includes('p300') ||
      id.includes('qsys') ||
      id.includes('dtp84') ||
      id.includes('swt3') ||
      id.includes('vp529') ||
      id.includes('matrix') ||
      id.includes('cp4') ||
      id.includes('rmc4') ||
      id.includes('ulxd') ||
      id.includes('ewdx') ||
      id.includes('capture')
    ) {
      return 'rack';
    }
    return 'src';
  };

  let srcY = 90;
  let rackY = 90;
  let outY = 90;

  items.forEach((entry) => {
    const count = Math.min(8, Math.max(1, Math.round(entry.qty)));
    for (let i = 0; i < count; i++) {
      const tpl = allCatalog.find((c) => c.typeId === entry.typeId) || allCatalog[0];
      const shortTag = tpl.typeId.toUpperCase().replace(/_/g, '-').slice(0, 12);
      const label = count > 1 ? `${prefix}-${shortTag}-${i + 1}` : `${prefix}-${shortTag}`;
      const tempNode = createNodeFromCatalog(allCatalog, entry.typeId, 60, 90, label, '');
      const col = classifyColumn(tempNode);
      if (col === 'src') {
        tempNode.x = zSrc.x + 30;
        tempNode.y = srcY;
        srcY += 160;
      } else if (col === 'rack') {
        tempNode.x = zRack.x + 30;
        tempNode.y = rackY;
        rackY += 160;
      } else {
        tempNode.x = zOut.x + 30;
        tempNode.y = outY;
        outY += 160;
      }
      nodes.push(tempNode);
    }
  });

  // Assign VLAN-segmented IPs automatically
  let swIp = 2;
  let ctrlIp = 10;
  let audIp = 20;
  let vidIp = 50;
  nodes.forEach((n) => {
    const hasNet = [...n.inputs, ...n.outputs].some(
      (p) => p.type === 'LAN' || p.type === 'DANTE' || p.type === 'FIBER'
    );
    if (!hasNet) return;
    if (n.isSwitch) n.ip = `10.10.10.${swIp++}`;
    else if (n.category === 'control' || n.isUps) n.ip = `10.10.10.${ctrlIp++}`;
    else if (n.category === 'audio') n.ip = `10.10.20.${audIp++}`;
    else n.ip = `10.10.30.${vidIp++}`;
  });

  // =========================================================================
  // INTELLIGENT SIGNAL-FLOW AUTO-WIRING ENGINE
  // =========================================================================
  const cables: AVCableInstance[] = [];
  const usedPorts = new Set<string>();

  const wire = (
    from: AVNodeInstance | undefined,
    to: AVNodeInstance | undefined,
    preferredOut: SignalType[],
    preferredIn: SignalType[],
    lengthMeters: number,
    vlan = 'N/A'
  ) => {
    if (!from || !to || from.id === to.id) return false;

    // Pick a strictly signal-compatible (outPort, inPort) pair, preferring unused ports first!
    const tryPickPair = (allowReuse: boolean) => {
      for (const ot of preferredOut) {
        const outPorts = from.outputs.filter(
          (p) => p.type === ot && (allowReuse || !usedPorts.has(`${from.id}::outputs::${p.id}`))
        );
        for (const pOut of outPorts) {
          for (const it of preferredIn) {
            if (!areSignalTypesCompatible(pOut.type, it)) continue;
            const pIn = to.inputs.find(
              (p) => p.type === it && (allowReuse || !usedPorts.has(`${to.id}::inputs::${p.id}`))
            );
            if (pIn) return { pOut, pIn };
          }
        }
      }
      return null;
    };

    const picked = tryPickPair(false) || tryPickPair(true);
    if (!picked) return false;
    const { pOut, pIn } = picked;
    if (
      cables.some(
        (c) =>
          c.fromNode === from.id &&
          c.fromPort === pOut.id &&
          c.toNode === to.id &&
          c.toPort === pIn.id
      )
    ) {
      return false;
    }
    usedPorts.add(`${from.id}::outputs::${pOut.id}`);
    usedPorts.add(`${to.id}::inputs::${pIn.id}`);
    cables.push(
      createCable(from.id, pOut.id, to.id, pIn.id, pOut.type, Math.max(1, Math.round(lengthMeters)), vlan, true)
    );
    return true;
  };

  // Realistic room-dimension-derived cable runs (meters)
  const distLecternToRack = Math.max(3, Math.round(L * 0.45 + 3));
  const distRackToFront = Math.max(5, Math.round(L * 0.85 + 4));
  const distCeilingToRack = Math.max(6, Math.round((L + W) * 0.55 + 4));
  const distRackPatch = 2;

  // Group nodes by functional role
  const switches = nodes.filter((n) => n.isSwitch);
  const coreSw = switches[0];
  const videoMatrices = nodes.filter((n) =>
    /dtp84|matrix|swt3|vp529|sw620|in1808|md4x2|md8x8|mx0808|mx0402|vs88/i.test(n.typeId)
  );
  const avoipEncoders = nodes.filter((n) =>
    /nvx_3|nvx_e|nav_e|nhd500_tx|kds_en/i.test(n.typeId)
  );
  const avoipDecoders = nodes.filter((n) =>
    /nvx_d|nav_sd|nhd500_rx|kds_dec/i.test(n.typeId)
  );
  const videoSources = nodes.filter((n) =>
    /room_pc|laptop|airmedia|usbc_wallplate|ptz_cam/i.test(n.typeId)
  );
  const ledProcs = nodes.filter((n) => /novastar|vx1000/i.test(n.typeId));
  const ledWalls = nodes.filter((n) => /led_wall/i.test(n.typeId));
  const displays = nodes.filter((n) => /display|tv|laser_proj/i.test(n.typeId));
  const captureRecs = nodes.filter((n) => /capture/i.test(n.typeId));

  const dsps = nodes.filter((n) => /dsp|dmp|p300|qsys|afm|aniusb/i.test(n.typeId));
  const mainDsp = dsps[0];
  const danteMics = nodes.filter((n) => /ceiling_mic|mxa920|mxa710|mxa310|tcc/i.test(n.typeId));
  const wlTransmitters = nodes.filter((n) => /handheld|beltpack|skm|_sk$/i.test(n.typeId));
  const antSplitters = nodes.filter((n) => /ua844|asa/i.test(n.typeId));
  const wlReceivers = nodes.filter((n) => /ulxd|ewdx|apt8/i.test(n.typeId));
  const amps = nodes.filter((n) => /power_amp/i.test(n.typeId));
  const danteSpeakers = nodes.filter((n) => /mxn5/i.test(n.typeId));
  const passiveSpeakers = nodes.filter((n) => /line_array/i.test(n.typeId));

  const ctrlProcs = nodes.filter((n) => /cp4|rmc4|ipcp|sl280|nhd_ctl/i.test(n.typeId));
  const mainCtrl = ctrlProcs[0];
  const touchPanels = nodes.filter((n) => /touch_panel|ts1070|tsw|tlp|tp10|kt10/i.test(n.typeId));
  const upsUnits = nodes.filter((n) => n.isUps);

  // 1. Video Sources -> Encoders / Matrix / Switch / Displays
  videoSources.forEach((src, idx) => {
    if (src.typeId === 'ptz_cam' && captureRecs[0]) {
      if (!wire(src, captureRecs[0], ['SDI', 'HDMI'], ['SDI', 'HDMI'], distCeilingToRack, 'Capture Feed')) {
        if (avoipEncoders.length > 0) {
          wire(src, avoipEncoders[idx % avoipEncoders.length], ['HDMI'], ['HDMI'], 3, 'N/A');
        }
      }
    } else if (src.typeId === 'usbc_wallplate_tx') {
      if (coreSw) {
        wire(src, coreSw, ['HDBT'], ['LAN'], distLecternToRack, 'VLAN 30 (AVoIP)');
      } else if (videoMatrices[0]) {
        wire(src, videoMatrices[0], ['HDBT'], ['LAN', 'HDBT'], distLecternToRack, 'HDBaseT');
      }
    } else if (avoipEncoders.length > 0 && coreSw) {
      const enc = avoipEncoders[idx % avoipEncoders.length];
      if (!wire(src, enc, ['HDMI'], ['HDMI'], 3, 'N/A')) {
        wire(src, coreSw, ['HDBT', 'LAN'], ['LAN'], distLecternToRack, 'VLAN 30 (AVoIP)');
      }
    } else if (videoMatrices[0]) {
      wire(src, videoMatrices[0], ['HDMI', 'HDBT'], ['HDMI', 'LAN'], Math.min(12, distLecternToRack), 'N/A');
    } else if (displays[0]) {
      wire(src, displays[0], ['HDMI'], ['HDMI'], Math.min(12, distRackToFront), 'N/A');
    }
  });

  // 2. AVoIP Encoders -> Core Switch -> Decoders -> LED Processors / Displays
  if (coreSw) {
    avoipEncoders.forEach((enc) => {
      wire(enc, coreSw, ['LAN'], ['LAN'], distLecternToRack, 'VLAN 30 (AVoIP)');
    });
    avoipDecoders.forEach((dec) => {
      wire(coreSw, dec, ['LAN'], ['LAN'], distRackToFront, 'VLAN 30 (AVoIP)');
    });
  }

  // Video Sinks (LED Processors + Displays)
  const videoSinks = [...ledProcs, ...displays];
  videoSinks.forEach((sink, idx) => {
    if (avoipDecoders[idx]) {
      wire(avoipDecoders[idx], sink, ['HDMI'], ['HDMI'], 2, 'N/A');
      wire(avoipDecoders[idx], sink, ['RS232'], ['RS232'], 2, 'N/A');
    } else if (videoMatrices[0]) {
      const safeHdmi = Math.min(12, distRackToFront);
      if (!wire(videoMatrices[0], sink, ['LAN', 'HDBT'], ['LAN', 'HDBT'], distRackToFront, 'HDBaseT / DTP')) {
        wire(videoMatrices[0], sink, ['HDMI'], ['HDMI'], safeHdmi, 'N/A');
      }
    }
  });

  // LED Processors -> LED Walls
  ledWalls.forEach((wall, idx) => {
    const proc = ledProcs[idx % Math.max(1, ledProcs.length)];
    if (proc) {
      wire(proc, wall, ['LAN'], ['LAN'], Math.min(30, distRackToFront), 'LED Primary');
    }
  });

  // 3. Audio Chain: Wireless -> Splitter -> Receiver -> Switch/DSP -> Amps/Speakers
  if (wlTransmitters.length > 0 && antSplitters[0]) {
    wlTransmitters.forEach((tx) => {
      wire(tx, antSplitters[0], ['SDI', 'RF', 'AUDIO'], ['SDI', 'RF', 'AUDIO'], distCeilingToRack, 'UHF RF');
    });
    if (wlReceivers[0]) {
      wire(antSplitters[0], wlReceivers[0], ['SDI', 'RF', 'AUDIO'], ['SDI', 'RF', 'AUDIO'], distRackPatch, 'RF Coax');
    }
  }

  wlReceivers.forEach((rx) => {
    if (coreSw) {
      wire(rx, coreSw, ['DANTE', 'LAN'], ['DANTE', 'LAN'], distRackPatch, 'VLAN 20 (Dante)');
    } else if (mainDsp) {
      wire(rx, mainDsp, ['DANTE', 'AUDIO'], ['DANTE', 'AUDIO'], distRackPatch, 'VLAN 20 (Dante)');
    }
  });

  danteMics.forEach((mic) => {
    if (coreSw) wire(mic, coreSw, ['DANTE'], ['DANTE', 'LAN'], distCeilingToRack, 'VLAN 20 (Dante)');
    else if (mainDsp) wire(mic, mainDsp, ['DANTE'], ['DANTE'], distCeilingToRack, 'VLAN 20 (Dante)');
  });

  if (coreSw && mainDsp) {
    wire(coreSw, mainDsp, ['DANTE', 'LAN'], ['DANTE', 'LAN'], distRackPatch, 'VLAN 20 (Dante)');
  }

  danteSpeakers.forEach((spk) => {
    if (coreSw) wire(coreSw, spk, ['DANTE', 'LAN'], ['DANTE', 'LAN'], distCeilingToRack, 'VLAN 20 (Dante)');
    else if (mainDsp) wire(mainDsp, spk, ['DANTE'], ['DANTE'], distCeilingToRack, 'VLAN 20 (Dante)');
  });

  if (mainDsp && amps[0]) {
    wire(mainDsp, amps[0], ['AUDIO'], ['AUDIO'], distRackPatch, 'Balanced XLR');
  }
  passiveSpeakers.forEach((spk, idx) => {
    const amp = amps[idx % Math.max(1, amps.length)];
    if (amp) wire(amp, spk, ['AUDIO', 'SPEAKER'], ['AUDIO', 'SPEAKER'], distRackToFront, 'Speaker Line');
    else if (mainDsp) wire(mainDsp, spk, ['AUDIO'], ['AUDIO'], Math.min(12, distRackToFront), 'Balanced Line');
  });

  // 4. Control & Management Chain
  touchPanels.forEach((tp) => {
    if (coreSw) wire(tp, coreSw, ['LAN'], ['LAN'], distLecternToRack, 'VLAN 10 (Ctrl)');
    else if (mainCtrl) wire(tp, mainCtrl, ['LAN'], ['LAN'], distLecternToRack, 'VLAN 10 (Ctrl)');
  });

  if (mainCtrl && coreSw) {
    wire(mainCtrl, coreSw, ['LAN'], ['LAN'], distRackPatch, 'VLAN 10 (Ctrl)');
  }
  if (mainCtrl && videoMatrices[0]) {
    wire(mainCtrl, videoMatrices[0], ['LAN', 'RS232'], ['LAN', 'RS232'], distRackPatch, 'VLAN 10 (Ctrl)');
  }
  if (coreSw) {
    upsUnits.forEach((u) => wire(coreSw, u, ['LAN'], ['LAN'], distRackPatch, 'VLAN 10 (Mgmt)'));
    captureRecs.forEach((rec) => wire(coreSw, rec, ['LAN'], ['LAN'], distRackPatch, 'VLAN 10 (Mgmt)'));
  }

  const adv = computeRoomAdvisory(L, W, input.capacity, input.venueType);
  const rawRoom: AVRoom = {
    id: genId('room'),
    code: input.code.trim() || 'RM-AUTO',
    name: input.name.trim() || `Auto-Generated ${L}m×${W}m AV Room`,
    floor: input.floor.trim() || 'G/F',
    capacity: Math.max(1, Number(input.capacity) || 40),
    description: `${adv.summary} Auto-generated schematic with ${nodes.length} devices and ${cables.length} interconnections.`,
    zones: [zSrc, zRack, zOut],
    nodes,
    cables,
  };

  const laidOut = autoLayoutRoom(rawRoom);
  const validated = validateRoom(laidOut);
  return { ...laidOut, nodes: validated.nodes, cables: validated.cables };
}
