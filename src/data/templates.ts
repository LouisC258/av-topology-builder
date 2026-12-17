import { DEFAULT_CATALOG } from './catalog';
import { DEFAULT_BUDGET_CONFIG } from '../engine/budget';
import { autoLayoutRoom } from '../engine/layout';
import { validateRoom } from '../engine/validation';
import type {
  AVCableInstance,
  AVNodeInstance,
  AVProject,
  AVRoom,
  CatalogItem,
  SignalType,
} from '../types/av';

let uidCounter = 1;
export function genId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createNodeFromCatalog(
  catalog: CatalogItem[],
  typeId: string,
  x: number,
  y: number,
  customLabel?: string,
  ip = '',
  nameOverride?: string
): AVNodeInstance {
  const tpl =
    catalog.find((c) => c.typeId === typeId) ||
    DEFAULT_CATALOG.find((c) => c.typeId === typeId) ||
    DEFAULT_CATALOG[0];

  const id = genId('node');
  return {
    id,
    typeId: tpl.typeId,
    category: tpl.category,
    name: nameOverride || tpl.name,
    label: customLabel || tpl.name.split(' ')[0],
    x,
    y,
    ip,
    rackId: tpl.ru > 0 ? 'RACK_1' : 'UNMOUNTED',
    rackOrder: 100,
    ru: tpl.ru,
    poeWatts: tpl.poeWatts,
    powerWatts: tpl.powerWatts,
    price: tpl.price,
    resCap: tpl.resCap,
    bwGbps: tpl.bwGbps,
    isSwitch: tpl.isSwitch,
    totalPorts: tpl.totalPorts,
    poeBudget: tpl.poeBudget,
    isUps: tpl.isUps,
    upsVa: tpl.upsVa,
    isRackAcc: tpl.isRackAcc,
    inputs: tpl.inputs.map((p, i) => ({ ...p, id: `in_${i}` })),
    outputs: tpl.outputs.map((p, i) => ({ ...p, id: `out_${i}` })),
    commissioned: false,
  };
}

export function createCable(
  fromNode: string,
  fromPort: string,
  toNode: string,
  toPort: string,
  type: SignalType,
  length = 5,
  vlan = 'N/A',
  verified = false
): AVCableInstance {
  return {
    id: genId('cab'),
    label: '',
    fromNode,
    fromPort,
    toNode,
    toPort,
    type,
    length,
    vlan,
    verified,
  };
}

export interface TemplateInfo {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  build: (catalog: CatalogItem[]) => AVProject;
}

function finalizeRoom(room: AVRoom): AVRoom {
  const laidOut = autoLayoutRoom(room);
  const v = validateRoom(laidOut);
  return { ...laidOut, nodes: v.nodes, cables: v.cables };
}

function buildLibratoriumMultiRoom(catalog: CatalogItem[]): AVProject {
  // Room 1: Libratorium-E Main Collaborative Learning Space
  const r1Pc = createNodeFromCatalog(catalog, 'room_pc', 60, 90, 'LIB-Lectern-PC', '10.10.30.50');
  const r1Wp = createNodeFromCatalog(catalog, 'usbc_wallplate_tx', 60, 250, 'LIB-Lectern-USBC', '10.10.30.51');
  const r1Am = createNodeFromCatalog(catalog, 'airmedia_am3200', 60, 405, 'LIB-Wireless-BYOD', '10.10.10.55');
  const r1Tp = createNodeFromCatalog(catalog, 'touch_panel', 60, 560, 'LIB-Lectern-TP10', '10.10.10.15');

  const r1Sw = createNodeFromCatalog(catalog, 'netgear_m4250_40', 410, 80, 'LIB-AV-SW01', '10.10.10.2');
  const r1Cp4 = createNodeFromCatalog(catalog, 'crestron_cp4', 410, 275, 'LIB-CTRL-CP4N', '10.10.10.10');
  const r1Dsp = createNodeFromCatalog(catalog, 'extron_dmp128', 410, 435, 'LIB-AUDIO-DSP01', '10.10.20.20');
  const r1Ups = createNodeFromCatalog(catalog, 'ups_3000va_online', 410, 600, 'LIB-RACK-UPS01', '10.10.10.90');

  const r1Enc = createNodeFromCatalog(catalog, 'nvx_363', 775, 80, 'LIB-NVX-ENC01', '10.10.30.11');
  const r1DecL = createNodeFromCatalog(catalog, 'nvx_d30', 775, 250, 'LIB-NVX-DEC-L', '10.10.30.31');
  const r1DecR = createNodeFromCatalog(catalog, 'nvx_d30', 775, 400, 'LIB-NVX-DEC-R', '10.10.30.32');
  const r1Mxa = createNodeFromCatalog(catalog, 'ceiling_mic', 775, 555, 'LIB-CEIL-MIC01', '10.10.20.21');

  const r1Nova = createNodeFromCatalog(catalog, 'novastar_vx1000', 1125, 90, 'LIB-LED-PROC01', '10.10.10.41');
  const r1Led = createNodeFromCatalog(catalog, 'led_wall_165', 1125, 255, 'LIB-MAIN-LED165', '');
  const r1Tv = createNodeFromCatalog(
    catalog,
    'display_tv',
    1125,
    420,
    'LIB-SIDE-TV85',
    '10.10.10.35',
    'Commercial Display / TV [85" 4K UHD Side Repeater Display]'
  );
  const r1Spk = createNodeFromCatalog(catalog, 'shure_mxn5w', 1125, 595, 'LIB-DANTE-SPK-GRP', '10.10.20.28');

  const room1 = finalizeRoom({
    id: 'room_lib_main',
    code: 'LIB-E-01',
    name: 'Libratorium-E Main Active Learning Hall',
    floor: 'G/F East Wing',
    capacity: 120,
    description:
      'Primary flexible learning hall with 165" direct-view LED wall, 85" repeater display, 4K60 AV-over-IP routing, beamforming ceiling microphone array, and PoE Dante voice lift.',
    zones: [
      { id: 'z_lib_lec', name: 'Lectern & Presenter Zone', x: 30, y: 40, width: 320, height: 690, color: '#3b82f6' },
      { id: 'z_lib_rack', name: 'Central 42U AV Equipment Rack (Rack 1)', x: 380, y: 40, width: 330, height: 690, color: '#8b5cf6' },
      { id: 'z_lib_av', name: 'AVoIP Endpoints & Ceiling Capture', x: 745, y: 40, width: 320, height: 690, color: '#f59e0b' },
      { id: 'z_lib_disp', name: 'Front LED Wall, Repeater & PA Zone', x: 1095, y: 40, width: 335, height: 690, color: '#10b981' },
    ],
    nodes: [r1Pc, r1Wp, r1Am, r1Tp, r1Sw, r1Cp4, r1Dsp, r1Ups, r1Enc, r1DecL, r1DecR, r1Mxa, r1Nova, r1Led, r1Tv, r1Spk],
    cables: [
      createCable(r1Pc.id, 'out_0', r1Enc.id, 'in_0', 'HDMI', 3, 'N/A', true),
      createCable(r1Wp.id, 'out_0', r1Sw.id, 'in_0', 'HDBT', 18, 'VLAN 30 (AVoIP)', true),
      createCable(r1Am.id, 'out_0', r1Nova.id, 'in_1', 'HDMI', 5, 'N/A', true),
      createCable(r1Tp.id, 'out_0', r1Sw.id, 'in_2', 'LAN', 18, 'VLAN 10 (Ctrl)', true),
      createCable(r1Cp4.id, 'out_3', r1Sw.id, 'in_0', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(r1Sw.id, 'out_0', r1Ups.id, 'in_0', 'LAN', 2, 'VLAN 10 (Mgmt)', true),
      createCable(r1Enc.id, 'out_0', r1Sw.id, 'in_0', 'LAN', 16, 'VLAN 30 (AVoIP)', true),
      createCable(r1Mxa.id, 'out_0', r1Sw.id, 'in_1', 'DANTE', 20, 'VLAN 20 (Dante)', true),
      createCable(r1Sw.id, 'out_0', r1DecL.id, 'in_0', 'LAN', 22, 'VLAN 30 (AVoIP)', true),
      createCable(r1Sw.id, 'out_1', r1DecR.id, 'in_0', 'LAN', 25, 'VLAN 30 (AVoIP)', true),
      createCable(r1Sw.id, 'out_2', r1Dsp.id, 'in_2', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(r1Dsp.id, 'out_2', r1Spk.id, 'in_0', 'DANTE', 24, 'VLAN 20 (Dante)', true),
      createCable(r1DecL.id, 'out_0', r1Nova.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(r1Nova.id, 'out_0', r1Led.id, 'in_0', 'LAN', 12, 'LED Primary', true),
      createCable(r1DecR.id, 'out_0', r1Tv.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(r1DecR.id, 'out_2', r1Tv.id, 'in_2', 'RS232', 2, 'N/A', true),
    ],
  });

  // Room 2: Libratorium-E Collaboration Pod & Lecture Capture Suite
  const r2Byod = createNodeFromCatalog(catalog, 'laptop', 60, 95, 'POD-BYOD-Laptop', '');
  const r2Mic = createNodeFromCatalog(catalog, 'shure_mxa310', 60, 260, 'POD-Table-Mic', '10.10.20.61');
  const r2Cam = createNodeFromCatalog(catalog, 'ptz_cam', 60, 420, 'POD-PTZ-Cam', '10.10.30.65');

  const r2Sw = createNodeFromCatalog(catalog, 'netgear_m4250_10', 430, 95, 'POD-AV-SW02', '10.10.10.3');
  const r2Rec = createNodeFromCatalog(catalog, 'capture_recorder_dual', 430, 275, 'POD-Capture-Rec', '10.10.10.60');
  const r2Swt = createNodeFromCatalog(catalog, 'kramer_swt3', 430, 465, 'POD-Auto-Switcher', '10.10.10.62');

  const r2Tv = createNodeFromCatalog(
    catalog,
    'touch_tv_65',
    820,
    130,
    'POD-Touch-75',
    '10.10.10.66',
    'Interactive Touch Display [75" 4K Collaboration Display]'
  );
  const r2Spk = createNodeFromCatalog(catalog, 'shure_mxn5w', 820, 355, 'POD-Dante-Spk', '10.10.20.68');

  const room2 = finalizeRoom({
    id: 'room_lib_pod',
    code: 'LIB-E-02',
    name: 'Libratorium-E Breakout Pod & Capture Studio',
    floor: 'G/F East Wing',
    capacity: 24,
    description:
      'Breakout collaboration zone equipped with 75" interactive touch display, USB-C auto-switching, PTZ capture camera, dual-channel LMS lecture recorder, and PoE Dante audio.',
    zones: [
      { id: 'z_pod_in', name: 'Collaboration Table & Capture Sources', x: 30, y: 45, width: 330, height: 550, color: '#0ea5e9' },
      { id: 'z_pod_rack', name: 'Local Credenza 12U Sub-Rack', x: 395, y: 45, width: 350, height: 550, color: '#8b5cf6' },
      { id: 'z_pod_out', name: 'Interactive Wall Display & Audio', x: 785, y: 45, width: 340, height: 550, color: '#10b981' },
    ],
    nodes: [r2Byod, r2Mic, r2Cam, r2Sw, r2Rec, r2Swt, r2Tv, r2Spk],
    cables: [
      createCable(r2Byod.id, 'out_0', r2Swt.id, 'in_0', 'HDMI', 2, 'USB-C / HDMI', true),
      createCable(r2Cam.id, 'out_1', r2Rec.id, 'in_1', 'SDI', 10, 'N/A', true),
      createCable(r2Mic.id, 'out_0', r2Sw.id, 'in_1', 'DANTE', 8, 'VLAN 20 (Dante)', true),
      createCable(r2Sw.id, 'out_1', r2Spk.id, 'in_0', 'DANTE', 12, 'VLAN 20 (Dante)', true),
      createCable(r2Swt.id, 'out_0', r2Tv.id, 'in_0', 'HDMI', 4, 'N/A', true),
      createCable(r2Swt.id, 'out_1', r2Rec.id, 'in_2', 'AUDIO', 2, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'Libratorium-E Active Learning & Hybrid Teaching AV Upgrade',
      tenderRef: 'UNI-EST-AV-2026-018',
      client: 'University Campus Facilities & IT Services Office',
      department: 'Centre for Learning Enhancement & Facilities Management',
      building: 'Academic Complex — East Wing (Libratorium-E)',
      author: 'Senior AV Systems Engineer',
      dwg: 'AV-LIB-E-001',
      rev: 'Rev 1.0 (Tender)',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'This tender covers the supply, delivery, installation, system integration, programming, testing, commissioning, documentation, user training, and 12-month Defects Liability Period (DLP) maintenance of a converged 4K60 AV-over-IP and Dante networked audio system across Libratorium-E.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room1, room2],
    activeRoomId: room1.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildTblNvx(catalog: CatalogItem[]): AVProject {
  const nRoomPc = createNodeFromCatalog(catalog, 'room_pc', 55, 85, 'Teacher-Room-PC', '192.168.1.50');
  const nEncT = createNodeFromCatalog(catalog, 'nvx_363', 55, 225, 'Crestron-NVX-363-T', '192.168.1.11');
  const nTpT = createNodeFromCatalog(catalog, 'touch_panel', 55, 385, 'Crestron-TS-1070', '192.168.1.12');

  const nCoreSw = createNodeFromCatalog(catalog, 'cisco_c9300', 375, 75, 'Netgear-M4250-40G8XF', '192.168.1.2');
  const nCp4 = createNodeFromCatalog(catalog, 'crestron_cp4', 375, 315, 'Crestron-CP4N', '192.168.1.10');
  const nP300 = createNodeFromCatalog(catalog, 'qsys_core', 375, 445, 'Shure-IntelliMix-P300', '192.168.1.20');

  const nPodTv1 = createNodeFromCatalog(catalog, 'touch_tv_65', 55, 580, 'Pod1-Interactive-TV', '', 'Commercial Display / TV [65" 4K Interactive Pod Display]');
  const nPodNvx1 = createNodeFromCatalog(catalog, 'nvx_360', 55, 735, 'Pod1-NVX-360', '192.168.1.61');
  const nPodTv2 = createNodeFromCatalog(catalog, 'touch_tv_65', 360, 580, 'Pod2-Interactive-TV', '', 'Commercial Display / TV [65" 4K Interactive Pod Display]');
  const nPodNvx2 = createNodeFromCatalog(catalog, 'nvx_360', 360, 735, 'Pod2-NVX-360', '192.168.1.62');
  const nPodNvx3 = createNodeFromCatalog(catalog, 'nvx_360', 695, 740, 'Pod3-NVX-360', '192.168.1.63');

  const nDecL = createNodeFromCatalog(catalog, 'nvx_d30', 720, 85, 'Crestron-NVX-D30-L', '192.168.1.31');
  const nNovaL = createNodeFromCatalog(catalog, 'novastar_vx1000', 720, 225, 'Novastar-VX1000-L', '192.168.1.41');
  const nLedL = createNodeFromCatalog(catalog, 'led_wall_165', 1005, 140, 'Left-165-LED-Wall', '');

  const nDecR = createNodeFromCatalog(catalog, 'nvx_d30', 720, 380, 'Crestron-NVX-D30-R', '192.168.1.32');
  const nNovaR = createNodeFromCatalog(catalog, 'novastar_vx1000', 720, 520, 'Novastar-VX1000-R', '192.168.1.42');
  const nLedR = createNodeFromCatalog(catalog, 'led_wall_165', 1005, 435, 'Right-165-LED-Wall', '');
  const nSpk = createNodeFromCatalog(catalog, 'line_array', 1005, 720, 'Ceiling-Speakers', '');

  const room = finalizeRoom({
    id: 'room_tbl_01',
    code: 'TBL-01',
    name: 'TBL Active Learning Classroom',
    floor: '2/F Academic Block',
    capacity: 90,
    description: 'Team-Based Learning classroom with dual 165" LED walls, 3 student pods, and 4K60 AV-over-IP switching.',
    zones: [
      { id: 'z_lectern', name: 'Teacher Lectern', x: 30, y: 40, width: 290, height: 470, color: '#3b82f6' },
      { id: 'z_rack', name: 'Central 42U AV Rack 1', x: 345, y: 40, width: 320, height: 470, color: '#8b5cf6' },
      { id: 'z_pods', name: 'Student Pods 1-3', x: 30, y: 535, width: 635, height: 390, color: '#f59e0b' },
      { id: 'z_front', name: 'Front Dual LED Wall & PA Zone', x: 695, y: 40, width: 580, height: 885, color: '#10b981' },
    ],
    nodes: [
      nRoomPc, nEncT, nTpT, nCoreSw, nCp4, nP300,
      nPodTv1, nPodNvx1, nPodTv2, nPodNvx2, nPodNvx3,
      nDecL, nNovaL, nLedL, nDecR, nNovaR, nLedR, nSpk,
    ],
    cables: [
      createCable(nRoomPc.id, 'out_0', nEncT.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nEncT.id, 'out_0', nCoreSw.id, 'in_0', 'LAN', 15, 'VLAN 30 (AVoIP)', true),
      createCable(nPodNvx1.id, 'out_0', nCoreSw.id, 'in_1', 'LAN', 22, 'VLAN 30 (AVoIP)', true),
      createCable(nPodNvx2.id, 'out_0', nCoreSw.id, 'in_2', 'LAN', 25, 'VLAN 30 (AVoIP)', true),
      createCable(nPodNvx3.id, 'out_0', nCoreSw.id, 'in_3', 'LAN', 28, 'VLAN 30 (AVoIP)', true),
      createCable(nTpT.id, 'out_0', nCoreSw.id, 'in_4', 'LAN', 15, 'VLAN 10 (Ctrl)', true),
      createCable(nCp4.id, 'out_3', nCoreSw.id, 'in_5', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nCoreSw.id, 'out_0', nDecL.id, 'in_0', 'LAN', 30, 'VLAN 30 (AVoIP)', true),
      createCable(nCoreSw.id, 'out_1', nDecR.id, 'in_0', 'LAN', 32, 'VLAN 30 (AVoIP)', true),
      createCable(nCoreSw.id, 'out_2', nP300.id, 'in_0', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nPodNvx1.id, 'out_2', nPodTv1.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nPodNvx2.id, 'out_2', nPodTv2.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nDecL.id, 'out_0', nNovaL.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nNovaL.id, 'out_0', nLedL.id, 'in_0', 'LAN', 10, 'LED Cabinet', true),
      createCable(nDecR.id, 'out_0', nNovaR.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nNovaR.id, 'out_0', nLedR.id, 'in_0', 'LAN', 10, 'LED Cabinet', true),
      createCable(nP300.id, 'out_0', nSpk.id, 'in_0', 'AUDIO', 25, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'University NVX Active Learning Classroom (TBL)',
      tenderRef: 'UNI-AV-TBL-2026-001',
      client: 'University Campus Facilities Office',
      department: 'Teaching & Learning Technologies',
      building: 'Learning Commons',
      author: 'Senior AV Engineer',
      dwg: 'AV-TBL-001',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Supply and installation of a 4K60 AV-over-IP Team-Based Learning classroom system supporting bi-directional sharing between instructor lectern, student pods, and dual LED video walls.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildClassroomDual(catalog: CatalogItem[]): AVProject {
  const nPc = createNodeFromCatalog(catalog, 'room_pc', 70, 95, 'Lectern-PC', '192.168.1.50');
  const nLaptop = createNodeFromCatalog(catalog, 'laptop', 70, 240, 'Guest-Laptop', '');
  const nAirMedia = createNodeFromCatalog(catalog, 'airmedia_am3200', 70, 390, 'Crestron-AM3200', '192.168.1.55');
  const nTp = createNodeFromCatalog(catalog, 'touch_panel', 70, 540, 'Crestron-TS1070', '192.168.1.15');

  const nMatrix = createNodeFromCatalog(catalog, 'extron_dtp84', 445, 95, 'Extron-DTP-84', '192.168.1.10');
  const nCp4 = createNodeFromCatalog(catalog, 'crestron_cp4', 445, 300, 'Crestron-CP4N', '192.168.1.11');
  const nMic = createNodeFromCatalog(catalog, 'shure_ulxd', 445, 455, 'Shure-ULXD4Q', '192.168.1.21');
  const nDsp = createNodeFromCatalog(catalog, 'extron_dmp128', 445, 600, 'Extron-DMP128-Plus', '192.168.1.20');

  const nProjL = createNodeFromCatalog(catalog, 'laser_proj', 875, 95, 'Left-4K-Projector', '192.168.1.31');
  const nProjR = createNodeFromCatalog(catalog, 'laser_proj', 875, 275, 'Right-4K-Projector', '192.168.1.32');
  const nAmp = createNodeFromCatalog(catalog, 'power_amp', 875, 455, 'Classroom-Amp', '');
  const nSpk = createNodeFromCatalog(catalog, 'line_array', 875, 600, 'Wall-Speakers-LR', '');

  const room = finalizeRoom({
    id: 'room_cls_02',
    code: 'CLS-002',
    name: 'Standard Dual-Projection Lecture Room',
    floor: '3/F Teaching Block',
    capacity: 150,
    description: 'Standard university dual-projector lecture theatre with 8x4 DTP matrix, wireless UHF microphones, and DSP speech reinforcement.',
    zones: [
      { id: 'z_lectern', name: 'Lectern Surface', x: 40, y: 50, width: 320, height: 680, color: '#3b82f6' },
      { id: 'z_rack', name: 'Lectern 22U Rack 1', x: 400, y: 50, width: 390, height: 680, color: '#8b5cf6' },
      { id: 'z_front', name: 'Front Wall Dual Projection & PA', x: 830, y: 50, width: 380, height: 680, color: '#10b981' },
    ],
    nodes: [nPc, nLaptop, nAirMedia, nTp, nMatrix, nCp4, nMic, nDsp, nProjL, nProjR, nAmp, nSpk],
    cables: [
      createCable(nPc.id, 'out_0', nMatrix.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nPc.id, 'out_2', nDsp.id, 'in_0', 'AUDIO', 20, 'N/A', false),
      createCable(nLaptop.id, 'out_0', nMatrix.id, 'in_1', 'HDMI', 2, 'N/A', true),
      createCable(nAirMedia.id, 'out_0', nMatrix.id, 'in_2', 'HDMI', 2, 'N/A', true),
      createCable(nTp.id, 'out_0', nCp4.id, 'in_0', 'LAN', 5, 'VLAN 10 (Ctrl)', true),
      createCable(nCp4.id, 'out_3', nMatrix.id, 'in_5', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nMatrix.id, 'out_2', nProjL.id, 'in_0', 'HDMI', 12, 'N/A', true),
      createCable(nMatrix.id, 'out_0', nProjR.id, 'in_2', 'LAN', 18, 'DTP Video', true),
      createCable(nCp4.id, 'out_0', nProjL.id, 'in_3', 'RS232', 15, 'N/A', true),
      createCable(nCp4.id, 'out_1', nProjR.id, 'in_3', 'RS232', 18, 'N/A', true),
      createCable(nMic.id, 'out_0', nDsp.id, 'in_2', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nDsp.id, 'out_0', nAmp.id, 'in_0', 'AUDIO', 3, 'N/A', true),
      createCable(nAmp.id, 'out_0', nSpk.id, 'in_0', 'AUDIO', 15, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'University Standard Dual-Projection Lecture Room AV System',
      tenderRef: 'UNI-AV-CLS-2026-002',
      client: 'University Estates Office',
      department: 'Academic AV Services',
      building: 'Main Teaching Building',
      author: 'Senior AV Engineer',
      dwg: 'AV-CLS-002',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Standard dual-projection university lecture room AV integration including matrix switching, wireless microphone subsystem, digital audio DSP, and automated touch control.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildHybridMeeting(catalog: CatalogItem[]): AVProject {
  const nLap = createNodeFromCatalog(catalog, 'laptop', 70, 95, 'Table-BYOD-Laptop', '');
  const nAm = createNodeFromCatalog(catalog, 'airmedia_am3200', 70, 235, 'Crestron-AM3200', '192.168.1.18');
  const nMxa920 = createNodeFromCatalog(catalog, 'ceiling_mic', 70, 385, 'Shure-MXA920-Mic', '192.168.1.22');
  const nTp = createNodeFromCatalog(catalog, 'kramer_kt1010', 70, 520, 'Kramer-KT1010-TP', '192.168.1.15');

  const nVp529 = createNodeFromCatalog(catalog, 'kramer_vp529', 460, 95, 'Kramer-VP529-Sw', '192.168.1.10');
  const nSw10 = createNodeFromCatalog(catalog, 'sw_8p_poe', 460, 280, 'Netgear-M4250-10G2F', '192.168.1.2');
  const nP300 = createNodeFromCatalog(catalog, 'qsys_core', 460, 480, 'Shure-IntelliMix-P300', '192.168.1.20');

  const nProj = createNodeFromCatalog(catalog, 'laser_proj', 870, 95, 'Main-Laser-Proj', '192.168.1.31');
  const nTvSide = createNodeFromCatalog(catalog, 'display_tv', 870, 285, 'Side-Commercial-TV', '192.168.1.32', 'Commercial Display / TV [75" 4K Side Display]');
  const nSpkPoE = createNodeFromCatalog(catalog, 'shure_mxn5w', 870, 495, 'Shure-MXN5W-Spk', '192.168.1.25');

  const room = finalizeRoom({
    id: 'room_mtg_03',
    code: 'MTG-003',
    name: 'Executive Hybrid Boardroom',
    floor: '12/F Administration Wing',
    capacity: 24,
    description: 'Executive boardroom featuring ceiling beamforming microphone array, PoE Dante speakers, wireless presentation, and dual display output.',
    zones: [
      { id: 'z_table', name: 'Boardroom Table & Ceiling', x: 40, y: 50, width: 340, height: 640, color: '#0ea5e9' },
      { id: 'z_credenza', name: 'Credenza Rack 2', x: 420, y: 50, width: 370, height: 640, color: '#8b5cf6' },
      { id: 'z_wall', name: 'Front Display & Audio Wall', x: 830, y: 50, width: 360, height: 640, color: '#10b981' },
    ],
    nodes: [nLap, nAm, nMxa920, nTp, nVp529, nSw10, nP300, nProj, nTvSide, nSpkPoE],
    cables: [
      createCable(nLap.id, 'out_0', nVp529.id, 'in_0', 'HDMI', 18, 'N/A', false),
      createCable(nAm.id, 'out_0', nVp529.id, 'in_1', 'HDMI', 2, 'N/A', true),
      createCable(nMxa920.id, 'out_0', nSw10.id, 'in_0', 'DANTE', 15, 'VLAN 20 (Dante)', true),
      createCable(nTp.id, 'out_0', nSw10.id, 'in_1', 'LAN', 10, 'VLAN 10 (Ctrl)', true),
      createCable(nSw10.id, 'out_0', nP300.id, 'in_0', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nSw10.id, 'out_1', nSpkPoE.id, 'in_0', 'DANTE', 18, 'VLAN 20 (Dante)', true),
      createCable(nVp529.id, 'out_0', nProj.id, 'in_0', 'HDMI', 12, 'N/A', true),
      createCable(nVp529.id, 'out_1', nTvSide.id, 'in_3', 'LAN', 10, 'HDBaseT', true),
      createCable(nVp529.id, 'out_2', nP300.id, 'in_3', 'AUDIO', 2, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'Executive Hybrid Boardroom AV System',
      tenderRef: 'UNI-AV-MTG-2026-003',
      client: 'University Senate / Administration',
      department: 'Executive Facilities',
      building: 'Administration Building',
      author: 'Senior AV Engineer',
      dwg: 'AV-MTG-003',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Turnkey hybrid conferencing boardroom AV solution with beamforming ceiling microphone capture, AEC DSP, PoE loudspeakers, and dual-screen presentation.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildAuditoriumPro(catalog: CatalogItem[]): AVProject {
  const nCam1 = createNodeFromCatalog(catalog, 'ptz_cam', 55, 85, 'Stage-PTZ-Cam-L', '192.168.1.41');
  const nCam2 = createNodeFromCatalog(catalog, 'ptz_cam', 55, 235, 'Stage-PTZ-Cam-R', '192.168.1.42');
  const nEwdxTx1 = createNodeFromCatalog(catalog, 'sennheiser_skm', 55, 390, 'Senn-EW-DX-Handheld', '');
  const nEwdxTx2 = createNodeFromCatalog(catalog, 'sennheiser_sk', 55, 510, 'Senn-EW-DX-Beltpack', '');
  const nAsa = createNodeFromCatalog(catalog, 'sennheiser_asa', 55, 635, 'Senn-EW-D-ASA-Splitter', '');

  const nSw26 = createNodeFromCatalog(catalog, 'netgear_m4250_26xf', 430, 85, 'Netgear-M4250-26G4XF', '192.168.1.2');
  const nEwdxRx = createNodeFromCatalog(catalog, 'sennheiser_ewdx_em4', 430, 295, 'Senn-EWDX-EM4-Dante', '192.168.1.21');
  const nDsp = createNodeFromCatalog(catalog, 'crestron_dsp1283', 430, 465, 'Crestron-Avia-DSP1283', '192.168.1.20');
  const nCp4 = createNodeFromCatalog(catalog, 'crestron_cp4', 430, 635, 'Crestron-CP4N-Master', '192.168.1.10');

  const nNova = createNodeFromCatalog(catalog, 'novastar_vx1000', 875, 85, 'Novastar-VX1000-Main', '192.168.1.45');
  const nLed = createNodeFromCatalog(catalog, 'led_wall_165', 875, 250, 'Main-Stage-LED-Wall', '');
  const nAmp = createNodeFromCatalog(catalog, 'power_amp', 875, 420, 'FOH-Power-Amp-1200W', '');
  const nPa = createNodeFromCatalog(catalog, 'line_array', 875, 600, 'Main-LineArray-PA', '');

  const room = finalizeRoom({
    id: 'room_aud_04',
    code: 'AUD-004',
    name: 'Grand Auditorium & Multi-Cam Broadcast Hall',
    floor: '1/F Auditorium Wing',
    capacity: 450,
    description: 'Grand university auditorium with dual PTZ cameras, digital UHF wireless microphone RF distribution, fine-pitch LED wall, and line-array FOH PA.',
    zones: [
      { id: 'z_stage', name: 'Stage & PTZ Cameras', x: 30, y: 40, width: 320, height: 760, color: '#f59e0b' },
      { id: 'z_control', name: 'Control Room 42U Rack 1', x: 385, y: 40, width: 410, height: 760, color: '#8b5cf6' },
      { id: 'z_pa', name: 'FOH LED Wall & Line-Array PA', x: 830, y: 40, width: 410, height: 760, color: '#10b981' },
    ],
    nodes: [nCam1, nCam2, nEwdxTx1, nEwdxTx2, nAsa, nSw26, nEwdxRx, nDsp, nCp4, nNova, nLed, nAmp, nPa],
    cables: [
      createCable(nEwdxTx1.id, 'out_0', nAsa.id, 'in_0', 'SDI', 15, 'UHF RF', true),
      createCable(nEwdxTx2.id, 'out_0', nAsa.id, 'in_1', 'SDI', 15, 'UHF RF', true),
      createCable(nAsa.id, 'out_0', nEwdxRx.id, 'in_0', 'SDI', 2, 'RF Coax A', true),
      createCable(nAsa.id, 'out_1', nEwdxRx.id, 'in_1', 'SDI', 2, 'RF Coax B', true),
      createCable(nCam1.id, 'out_0', nNova.id, 'in_0', 'HDMI', 12, 'N/A', true),
      createCable(nCam2.id, 'out_0', nNova.id, 'in_1', 'HDMI', 12, 'N/A', true),
      createCable(nEwdxRx.id, 'out_0', nSw26.id, 'in_0', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nSw26.id, 'out_0', nDsp.id, 'in_2', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nCp4.id, 'out_3', nSw26.id, 'in_1', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nNova.id, 'out_0', nLed.id, 'in_0', 'LAN', 15, 'LED Primary', true),
      createCable(nNova.id, 'out_1', nLed.id, 'in_1', 'LAN', 15, 'LED Backup', true),
      createCable(nDsp.id, 'out_0', nAmp.id, 'in_0', 'AUDIO', 3, 'N/A', true),
      createCable(nAmp.id, 'out_0', nPa.id, 'in_0', 'AUDIO', 25, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'Grand Auditorium Multi-Camera & Wireless PA System',
      tenderRef: 'UNI-AV-AUD-2026-004',
      client: 'University Estates & Cultural Venues',
      department: 'Campus Venues Management',
      building: 'Grand Auditorium',
      author: 'Senior AV Engineer',
      dwg: 'AV-AUD-004',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Auditorium AV renovation encompassing fine-pitch indoor LED video wall, dual 4K PTZ cameras, multi-channel digital UHF wireless microphones, and line-array sound reinforcement.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildDivisibleRoom(catalog: CatalogItem[]): AVProject {
  const nLapA = createNodeFromCatalog(catalog, 'laptop', 60, 100, 'RoomA-Laptop', '');
  const nTxA = createNodeFromCatalog(catalog, 'wyrestorm_nhd500_tx', 60, 235, 'WyreStorm-NHD500-TX-A', '192.168.1.11');
  const nTccA = createNodeFromCatalog(catalog, 'sennheiser_tccm', 60, 390, 'RoomA-Senn-TCCM', '192.168.1.21');
  const nTpA = createNodeFromCatalog(catalog, 'wyrestorm_syn_tp10', 60, 540, 'RoomA-SYN-TP10', '192.168.1.15');

  const nSw26 = createNodeFromCatalog(catalog, 'netgear_m4250', 460, 95, 'Netgear-M4250-26G4F', '192.168.1.2');
  const nNhdCtl = createNodeFromCatalog(catalog, 'wyrestorm_nhd_ctl', 460, 315, 'WyreStorm-NHD-CTL-PRO', '192.168.1.10');
  const nDmp128 = createNodeFromCatalog(catalog, 'extron_dmp128', 460, 465, 'Extron-DMP128-Plus', '192.168.1.20');

  const nRxB = createNodeFromCatalog(catalog, 'wyrestorm_nhd500_rx', 875, 100, 'WyreStorm-NHD500-RX-B', '192.168.1.32');
  const nTvB = createNodeFromCatalog(catalog, 'display_tv', 875, 265, 'RoomB-Main-Display', '192.168.1.35', 'Commercial Display / TV [85" 4K Commercial Display]');
  const nSpkAB = createNodeFromCatalog(catalog, 'shure_mxn5w', 875, 470, 'PoE-Dante-Speakers-AB', '192.168.1.28');

  const room = finalizeRoom({
    id: 'room_div_05',
    code: 'DIV-005',
    name: 'Divisible Training Room (Room A + Room B)',
    floor: '4/F Multi-Purpose Block',
    capacity: 80,
    description: '2-in-1 operable partition training suite supporting combined and standalone A/B room modes over AVoIP and Dante.',
    zones: [
      { id: 'z_room_a', name: 'Room A (Left Hall)', x: 30, y: 50, width: 350, height: 660, color: '#3b82f6' },
      { id: 'z_rack_ab', name: 'Shared 22U AV Rack', x: 415, y: 50, width: 390, height: 660, color: '#8b5cf6' },
      { id: 'z_room_b', name: 'Room B (Right Hall)', x: 840, y: 50, width: 350, height: 660, color: '#10b981' },
    ],
    nodes: [nLapA, nTxA, nTccA, nTpA, nSw26, nNhdCtl, nDmp128, nRxB, nTvB, nSpkAB],
    cables: [
      createCable(nLapA.id, 'out_0', nTxA.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nTxA.id, 'out_0', nSw26.id, 'in_0', 'LAN', 18, 'VLAN 30 (AVoIP)', true),
      createCable(nTccA.id, 'out_0', nSw26.id, 'in_1', 'DANTE', 20, 'VLAN 20 (Dante)', true),
      createCable(nTpA.id, 'out_0', nSw26.id, 'in_2', 'LAN', 15, 'VLAN 10 (Ctrl)', true),
      createCable(nNhdCtl.id, 'out_0', nSw26.id, 'in_3', 'LAN', 2, 'VLAN 30 (AVoIP)', true),
      createCable(nSw26.id, 'out_0', nRxB.id, 'in_0', 'LAN', 22, 'VLAN 30 (AVoIP)', true),
      createCable(nSw26.id, 'out_1', nDmp128.id, 'in_2', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nDmp128.id, 'out_2', nSpkAB.id, 'in_0', 'DANTE', 20, 'VLAN 20 (Dante)', true),
      createCable(nRxB.id, 'out_0', nTvB.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nRxB.id, 'out_2', nTvB.id, 'in_2', 'RS232', 2, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'Divisible Multi-Purpose Training Suite (Room A/B)',
      tenderRef: 'UNI-AV-DIV-2026-005',
      client: 'University Training & Staff Development',
      department: 'Campus Facilities',
      building: 'Multi-Purpose Block',
      author: 'Senior AV Engineer',
      dwg: 'AV-DIV-005',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Divisible room AV-over-IP and Dante audio architecture supporting automatic room combine/divide routing.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildHuddleByod(catalog: CatalogItem[]): AVProject {
  const nByod = createNodeFromCatalog(catalog, 'laptop', 95, 110, 'USB-C-BYOD-Laptop', '');
  const nMxa310 = createNodeFromCatalog(catalog, 'shure_mxa310', 95, 265, 'Shure-MXA310-TableMic', '192.168.1.21');
  const nTsw770 = createNodeFromCatalog(catalog, 'crestron_tsw770', 95, 410, 'Crestron-TSW770', '192.168.1.15');

  const nSw620 = createNodeFromCatalog(catalog, 'wyrestorm_sw620', 515, 110, 'WyreStorm-SW620-TX', '192.168.1.10');
  const nRmc4 = createNodeFromCatalog(catalog, 'crestron_rmc4', 515, 300, 'Crestron-RMC4-Ctrl', '192.168.1.11');
  const nAniusb = createNodeFromCatalog(catalog, 'shure_aniusb', 515, 430, 'Shure-ANIUSB-Matrix', '192.168.1.20');

  const nCam = createNodeFromCatalog(catalog, 'ptz_cam', 945, 110, '4K-USB-Soundbar-Cam', '192.168.1.40');
  const nTv65 = createNodeFromCatalog(catalog, 'display_tv', 945, 290, 'Huddle-Main-TV', '192.168.1.31', 'Commercial Display / TV [65" 4K Huddle Display]');

  const room = finalizeRoom({
    id: 'room_hud_06',
    code: 'HUD-006',
    name: '6-8 Pax BYOD Huddle Room',
    floor: '5/F Innovation Hub',
    capacity: 8,
    description: 'Compact BYOD huddle room with USB-C auto-switching, Dante table array microphone, USB audio interface, and 65" 4K display.',
    zones: [
      { id: 'z_huddle_table', name: 'Huddle Table', x: 60, y: 60, width: 350, height: 520, color: '#0ea5e9' },
      { id: 'z_huddle_wall', name: 'Behind-TV Equipment Mount', x: 470, y: 60, width: 390, height: 520, color: '#10b981' },
      { id: 'z_huddle_disp', name: 'Front Display & Camera', x: 910, y: 60, width: 320, height: 520, color: '#8b5cf6' },
    ],
    nodes: [nByod, nMxa310, nTsw770, nSw620, nRmc4, nAniusb, nCam, nTv65],
    cables: [
      createCable(nByod.id, 'out_0', nSw620.id, 'in_0', 'HDMI', 2, 'USB-C Alt Mode', true),
      createCable(nMxa310.id, 'out_0', nAniusb.id, 'in_0', 'DANTE', 5, 'VLAN 20 (Dante)', true),
      createCable(nTsw770.id, 'out_0', nRmc4.id, 'in_0', 'LAN', 8, 'VLAN 10 (Ctrl)', true),
      createCable(nSw620.id, 'out_0', nTv65.id, 'in_0', 'HDMI', 3, 'N/A', true),
      createCable(nRmc4.id, 'out_0', nTv65.id, 'in_2', 'RS232', 3, 'N/A', true),
      createCable(nRmc4.id, 'out_1', nCam.id, 'in_1', 'RS232', 3, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'BYOD Agile Huddle Room AV Package',
      tenderRef: 'UNI-AV-HUD-2026-006',
      client: 'University Innovation Hub',
      department: 'Campus IT & AV',
      building: 'Innovation Wing',
      author: 'Senior AV Engineer',
      dwg: 'AV-HUD-006',
      rev: 'Rev 1.0',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Compact plug-and-play USB-C BYOD huddle room AV package with single-cable laptop presentation and Teams/Zoom conferencing integration.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

export function buildEmptyProject(): AVProject {
  const room: AVRoom = {
    id: genId('room'),
    code: 'RM-01',
    name: 'Room 1 — Main AV Space',
    floor: 'G/F',
    capacity: 40,
    description: 'New blank AV topology sheet.',
    zones: [
      { id: genId('zone'), name: 'Sources & Lectern', x: 40, y: 40, width: 320, height: 580, color: '#3b82f6' },
      { id: genId('zone'), name: 'Central AV Rack (Rack 1)', x: 400, y: 40, width: 350, height: 580, color: '#8b5cf6' },
      { id: genId('zone'), name: 'Displays & Loudspeakers', x: 790, y: 40, width: 350, height: 580, color: '#10b981' },
    ],
    nodes: [],
    cables: [],
  };

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'New University AV Tender Project',
      tenderRef: 'UNI-AV-2026-NEW',
      client: 'University Campus Facilities Office',
      department: 'Estates & IT Services',
      building: 'Main Campus',
      author: 'Senior AV Engineer',
      dwg: 'AV-NEW-001',
      rev: 'Rev 0.1 (Draft)',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Supply, delivery, installation, testing, commissioning, and maintenance of integrated Audio-Visual and Control systems.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildNormalClassroom40(catalog: CatalogItem[]): AVProject {
  // Normal 40-Seat University Teaching Classroom (~8m x 7m = 56 sqm)
  const nPc = createNodeFromCatalog(catalog, 'room_pc', 60, 80, 'CLS40-Lectern-PC', '10.10.30.50');
  const nUsbc = createNodeFromCatalog(catalog, 'usbc_wallplate_tx', 60, 220, 'CLS40-USBC-BYOD', '10.10.30.51');
  const nAm = createNodeFromCatalog(catalog, 'airmedia_am3200', 60, 360, 'CLS40-AirMedia', '10.10.10.55');
  const nTp = createNodeFromCatalog(catalog, 'touch_panel', 60, 500, 'CLS40-TouchPanel', '10.10.10.15');
  const nMic = createNodeFromCatalog(catalog, 'ceiling_mic', 60, 620, 'CLS40-CeilMic-01', '10.10.20.21');

  const nSw = createNodeFromCatalog(catalog, 'netgear_m4250_16xf', 440, 80, 'CLS40-AV-SW01', '10.10.10.2');
  const nSwt = createNodeFromCatalog(catalog, 'kramer_vp529', 440, 230, 'CLS40-Switcher', '10.10.10.11');
  const nCtrl = createNodeFromCatalog(catalog, 'crestron_cp4', 440, 390, 'CLS40-Ctrl-CP4N', '10.10.10.10');
  const nDsp = createNodeFromCatalog(catalog, 'qsys_core', 440, 540, 'CLS40-Audio-DSP', '10.10.20.20');
  const nUps = createNodeFromCatalog(catalog, 'ups_3000va_online', 440, 690, 'CLS40-Rack-UPS', '10.10.10.90');

  const nProj = createNodeFromCatalog(catalog, 'laser_proj', 850, 80, 'CLS40-Main-Proj', '10.10.10.31');
  const nCam = createNodeFromCatalog(catalog, 'ptz_cam', 850, 240, 'CLS40-PTZ-Cam', '10.10.30.41');
  const nSpkL = createNodeFromCatalog(catalog, 'shure_mxn5w', 850, 410, 'CLS40-Spk-Left', '10.10.20.25');
  const nSpkR = createNodeFromCatalog(catalog, 'shure_mxn5w', 850, 540, 'CLS40-Spk-Right', '10.10.20.26');

  const room = finalizeRoom({
    id: 'room_cls_40',
    code: 'CLS-040',
    name: 'Normal 40-Seat Teaching Classroom',
    floor: '2/F Academic Block',
    capacity: 40,
    description:
      'Standard 40-seat university teaching classroom (8m × 7m) featuring 4K60 auto-switching (Lectern PC, USB-C 60W PD BYOD, Wireless), 4K laser projection, beamforming ceiling microphone, PTZ hybrid camera, PoE Dante ceiling loudspeakers, and central touch control.',
    zones: [
      { id: 'z_c40_lec', name: 'Teacher Lectern & Ceiling Capture (8m × 7m)', x: 30, y: 40, width: 320, height: 760, color: '#3b82f6' },
      { id: 'z_c40_rack', name: 'Lectern 18U AV Rack (Rack 1)', x: 400, y: 40, width: 340, height: 760, color: '#8b5cf6' },
      { id: 'z_c40_front', name: 'Front Wall Projection, Camera & Dante PA', x: 790, y: 40, width: 340, height: 760, color: '#10b981' },
    ],
    nodes: [nPc, nUsbc, nAm, nTp, nMic, nSw, nSwt, nCtrl, nDsp, nUps, nProj, nCam, nSpkL, nSpkR],
    cables: [
      createCable(nPc.id, 'out_0', nSwt.id, 'in_0', 'HDMI', 2, 'N/A', true),
      createCable(nAm.id, 'out_0', nSwt.id, 'in_1', 'HDMI', 2, 'N/A', true),
      createCable(nUsbc.id, 'out_0', nSwt.id, 'in_3', 'HDBT', 3, 'HDBaseT', true),
      createCable(nCam.id, 'out_0', nSwt.id, 'in_2', 'HDMI', 10, 'N/A', true),
      createCable(nSwt.id, 'out_0', nProj.id, 'in_0', 'HDMI', 12, 'N/A', true),
      createCable(nSwt.id, 'out_2', nDsp.id, 'in_3', 'AUDIO', 2, 'Balanced Line', true),
      createCable(nCtrl.id, 'out_0', nProj.id, 'in_3', 'RS232', 12, 'N/A', true),
      createCable(nCtrl.id, 'out_1', nCam.id, 'in_1', 'RS232', 10, 'N/A', true),
      createCable(nTp.id, 'out_0', nSw.id, 'in_0', 'LAN', 4, 'VLAN 10 (Ctrl)', true),
      createCable(nCtrl.id, 'out_3', nSw.id, 'in_0', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nSw.id, 'out_0', nUps.id, 'in_0', 'LAN', 2, 'VLAN 10 (Mgmt)', true),
      createCable(nMic.id, 'out_0', nSw.id, 'in_1', 'DANTE', 10, 'VLAN 20 (Dante)', true),
      createCable(nSw.id, 'out_1', nDsp.id, 'in_0', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nDsp.id, 'out_2', nSpkL.id, 'in_0', 'DANTE', 10, 'VLAN 20 (Dante)', true),
      createCable(nSw.id, 'out_1', nSpkR.id, 'in_0', 'DANTE', 12, 'VLAN 20 (Dante)', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'University Standard 40-Seat Classroom AV System',
      tenderRef: 'UNI-AV-CLS40-2026-007',
      client: 'University Campus Facilities & IT Services Office',
      department: 'Teaching & Learning Technologies',
      building: 'Academic Block — Standard Classroom',
      author: 'Senior AV Engineer',
      dwg: 'AV-CLS40-001',
      rev: 'Rev 1.0 (Tender)',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Turnkey supply, installation, programming, testing, and commissioning of an institutional Audio-Visual and hybrid teaching system for a standard 40-seat university classroom.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

function buildLectureHall100(catalog: CatalogItem[]): AVProject {
  // 100-Seat University Tiered Lecture Hall (~14m x 10m = 140 sqm)
  const nPc = createNodeFromCatalog(catalog, 'room_pc', 55, 80, 'LH100-Lectern-PC', '10.10.30.50');
  const nUsbc = createNodeFromCatalog(catalog, 'usbc_wallplate_tx', 55, 220, 'LH100-USBC-BYOD', '10.10.30.51');
  const nAm = createNodeFromCatalog(catalog, 'airmedia_am3200', 55, 360, 'LH100-AirMedia', '10.10.10.55');
  const nTp = createNodeFromCatalog(catalog, 'touch_panel', 55, 500, 'LH100-Lectern-TP10', '10.10.10.15');
  const nCam = createNodeFromCatalog(catalog, 'ptz_cam', 55, 620, 'LH100-Stage-PTZ', '10.10.30.41');
  const nMicHh = createNodeFromCatalog(catalog, 'shure_handheld', 55, 760, 'LH100-Mic-Handheld', '');
  const nMicBp = createNodeFromCatalog(catalog, 'shure_beltpack', 55, 880, 'LH100-Mic-Lapel', '');

  const nSw = createNodeFromCatalog(catalog, 'netgear_m4250_26xf', 440, 80, 'LH100-AV-SW01', '10.10.10.2');
  const nMatrix = createNodeFromCatalog(catalog, 'extron_dtp84', 440, 240, 'LH100-DTP-Matrix', '10.10.10.11');
  const nCtrl = createNodeFromCatalog(catalog, 'crestron_cp4', 440, 420, 'LH100-Ctrl-CP4N', '10.10.10.10');
  const nDsp = createNodeFromCatalog(catalog, 'extron_dmp128', 440, 570, 'LH100-Audio-DSP', '10.10.20.20');
  const nAnt = createNodeFromCatalog(catalog, 'shure_ua844', 440, 730, 'LH100-UHF-Splitter', '');
  const nWlRx = createNodeFromCatalog(catalog, 'shure_ulxd', 440, 860, 'LH100-ULXD4Q-Rx', '10.10.20.21');
  const nRec = createNodeFromCatalog(catalog, 'capture_recorder_dual', 440, 1000, 'LH100-LMS-Capture', '10.10.10.60');
  const nUps = createNodeFromCatalog(catalog, 'ups_3000va_online', 440, 1140, 'LH100-Rack-UPS', '10.10.10.90');

  const nProjL = createNodeFromCatalog(catalog, 'laser_proj', 880, 80, 'LH100-Proj-Left', '10.10.10.31');
  const nProjR = createNodeFromCatalog(catalog, 'laser_proj', 880, 240, 'LH100-Proj-Right', '10.10.10.32');
  const nConfTv = createNodeFromCatalog(
    catalog,
    'display_tv',
    880,
    400,
    'LH100-Confidence-65',
    '10.10.10.33',
    'Commercial Display / TV [65" 4K Stage Confidence Display]'
  );
  const nAmp = createNodeFromCatalog(catalog, 'power_amp', 880, 560, 'LH100-FOH-Amp', '');
  const nPa = createNodeFromCatalog(catalog, 'line_array', 880, 720, 'LH100-Main-PA-LR', '');

  const room = finalizeRoom({
    id: 'room_lh_100',
    code: 'LH-100',
    name: '100-Seat University Lecture Hall',
    floor: '1/F Lecture Theatre Complex',
    capacity: 100,
    description:
      '100-seat tiered university lecture hall (14m × 10m) with dual 4K laser projection, 65" presenter confidence display, 8x4 DTP matrix switching, dual-channel LMS lecture capture, 4-channel digital UHF wireless microphone system with active RF antenna distribution, 12x8 AEC DSP, FOH PA amplification, and 3000VA online UPS.',
    zones: [
      { id: 'z_lh_stage', name: 'Lectern, Stage & Wireless Mics (14m × 10m)', x: 30, y: 40, width: 340, height: 1200, color: '#3b82f6' },
      { id: 'z_lh_rack', name: 'AV Control Booth 42U Rack (Rack 1)', x: 405, y: 40, width: 380, height: 1200, color: '#8b5cf6' },
      { id: 'z_lh_front', name: 'Dual Projection, Confidence TV & FOH PA', x: 830, y: 40, width: 360, height: 1200, color: '#10b981' },
    ],
    nodes: [
      nPc, nUsbc, nAm, nTp, nCam, nMicHh, nMicBp,
      nSw, nMatrix, nCtrl, nDsp, nAnt, nWlRx, nRec, nUps,
      nProjL, nProjR, nConfTv, nAmp, nPa,
    ],
    cables: [
      createCable(nPc.id, 'out_0', nMatrix.id, 'in_0', 'HDMI', 3, 'N/A', true),
      createCable(nAm.id, 'out_0', nMatrix.id, 'in_1', 'HDMI', 2, 'N/A', true),
      createCable(nUsbc.id, 'out_0', nMatrix.id, 'in_3', 'HDBT', 12, 'HDBaseT', true),
      createCable(nCam.id, 'out_1', nRec.id, 'in_1', 'SDI', 15, 'Capture Cam', true),
      createCable(nMatrix.id, 'out_2', nRec.id, 'in_0', 'HDMI', 2, 'Capture Slides', true),
      createCable(nMatrix.id, 'out_0', nProjL.id, 'in_2', 'LAN', 22, 'DTP Video L', true),
      createCable(nMatrix.id, 'out_1', nProjR.id, 'in_2', 'LAN', 24, 'DTP Video R', true),
      createCable(nMatrix.id, 'out_3', nConfTv.id, 'in_0', 'HDMI', 10, 'Confidence', true),
      createCable(nMatrix.id, 'out_4', nDsp.id, 'in_0', 'AUDIO', 2, 'Program Audio', true),
      createCable(nMicHh.id, 'out_0', nAnt.id, 'in_0', 'SDI', 15, 'UHF RF', true),
      createCable(nMicBp.id, 'out_0', nAnt.id, 'in_1', 'SDI', 15, 'UHF RF', true),
      createCable(nAnt.id, 'out_0', nWlRx.id, 'in_0', 'SDI', 2, 'RF Coax A', true),
      createCable(nAnt.id, 'out_1', nWlRx.id, 'in_1', 'SDI', 2, 'RF Coax B', true),
      createCable(nWlRx.id, 'out_0', nSw.id, 'in_0', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nSw.id, 'out_0', nDsp.id, 'in_2', 'DANTE', 2, 'VLAN 20 (Dante)', true),
      createCable(nDsp.id, 'out_0', nAmp.id, 'in_0', 'AUDIO', 2, 'Balanced XLR', true),
      createCable(nDsp.id, 'out_1', nRec.id, 'in_2', 'AUDIO', 2, 'Capture Audio', true),
      createCable(nAmp.id, 'out_0', nPa.id, 'in_0', 'AUDIO', 18, 'Speaker Line', true),
      createCable(nTp.id, 'out_0', nSw.id, 'in_1', 'LAN', 12, 'VLAN 10 (Ctrl)', true),
      createCable(nCtrl.id, 'out_3', nSw.id, 'in_2', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nSw.id, 'out_1', nMatrix.id, 'in_5', 'LAN', 2, 'VLAN 10 (Ctrl)', true),
      createCable(nSw.id, 'out_2', nRec.id, 'in_3', 'LAN', 2, 'VLAN 10 (LMS)', true),
      createCable(nSw.id, 'out_3', nUps.id, 'in_0', 'LAN', 2, 'VLAN 10 (Mgmt)', true),
      createCable(nCtrl.id, 'out_0', nProjL.id, 'in_3', 'RS232', 22, 'N/A', true),
      createCable(nCtrl.id, 'out_1', nProjR.id, 'in_3', 'RS232', 24, 'N/A', true),
      createCable(nCtrl.id, 'out_2', nConfTv.id, 'in_2', 'RS232', 10, 'N/A', true),
    ],
  });

  return {
    version: '6.0',
    metadata: {
      id: genId('proj'),
      name: 'University 100-Seat Lecture Hall AV Upgrade',
      tenderRef: 'UNI-AV-LH100-2026-008',
      client: 'University Campus Facilities & IT Services Office',
      department: 'Estates Office & Academic AV Services',
      building: 'Lecture Theatre Complex — Hall 100',
      author: 'Senior AV Engineer',
      dwg: 'AV-LH100-001',
      rev: 'Rev 1.0 (Tender)',
      date: new Date().toISOString().slice(0, 10),
      currency: 'HKD',
      overviewNarrative:
        'Turnkey supply, delivery, installation, acoustic tuning, control programming, testing, commissioning, and 12-month DLP maintenance of an integrated Audio-Visual and lecture capture system for a 100-seat university lecture hall.',
    },
    budgetConfig: { ...DEFAULT_BUDGET_CONFIG },
    rooms: [room],
    activeRoomId: room.id,
    updatedAt: new Date().toISOString(),
  };
}

export const PROJECT_TEMPLATES: TemplateInfo[] = [
  {
    id: 'libratorium_multi',
    name: '0. Libratorium-E Multi-Room Complex',
    subtitle: '2 Rooms (Main Hall + Breakout Capture Pod) — Master Rollup Demo',
    badge: 'MULTI-ROOM',
    build: buildLibratoriumMultiRoom,
  },
  {
    id: 'normal_classroom_40',
    name: '1. 標準 40 人課室 (Normal 40-Seat Classroom)',
    subtitle: '4K Laser Proj + USB-C/AirMedia + MXA920 + PTZ Cam + PoE Dante Spk + UPS',
    badge: '40 PAX',
    build: buildNormalClassroom40,
  },
  {
    id: 'lecture_hall_100',
    name: '2. 100 人大學演講廳 (100-Seat Lecture Hall)',
    subtitle: 'Dual 4K Proj + 65" Confidence TV + DTP84 + ULXD4Q + LMS Capture + PA + UPS',
    badge: '100 PAX',
    build: buildLectureHall100,
  },
  {
    id: 'tbl_nvx',
    name: '3. NVX 互動分組教室 (TBL Active Learning)',
    subtitle: 'Netgear M4250-40G + NVX-363/360/D30 + Dual 165" LED Wall',
    badge: 'AVoIP',
    build: buildTblNvx,
  },
  {
    id: 'classroom_dual',
    name: '4. 大學標準雙投影課室 (Dual-Proj Lecture)',
    subtitle: 'Extron DTP84 + CP4N + Shure ULXD4Q + DMP128 Plus',
    badge: 'LECTURE',
    build: buildClassroomDual,
  },
  {
    id: 'hybrid_meeting',
    name: '5. 混合式高管會議室 (Executive Boardroom)',
    subtitle: 'Kramer VP-529 + M4250 + Shure MXA920 & P300 + PoE Spk',
    badge: 'HYBRID',
    build: buildHybridMeeting,
  },
  {
    id: 'auditorium_pro',
    name: '6. 大型禮堂及演講廳 (Grand Auditorium)',
    subtitle: 'Dual PTZ Cam + Sennheiser EW-DX + Novastar LED Wall + PA',
    badge: 'AUDITORIUM',
    build: buildAuditoriumPro,
  },
  {
    id: 'divisible_room',
    name: '7. 二合一活動屏風培訓室 (Divisible Room A/B)',
    subtitle: 'WyreStorm NHD-500 + Sennheiser TCCM + Extron DMP128',
    badge: 'DIVISIBLE',
    build: buildDivisibleRoom,
  },
  {
    id: 'huddle_byod',
    name: '8. BYOD 無線投屏細會議室 (Huddle Room)',
    subtitle: 'USB-C Switcher + Shure MXA310 & ANIUSB + 65" Display',
    badge: 'BYOD',
    build: buildHuddleByod,
  },
  {
    id: 'empty',
    name: 'Blank Canvas (3-Zone Starter)',
    subtitle: 'Start a fresh room from scratch',
    badge: 'BLANK',
    build: () => buildEmptyProject(),
  },
];
