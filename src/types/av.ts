export type SignalType =
  | 'HDMI'
  | 'SDI'
  | 'LAN'
  | 'DANTE'
  | 'AUDIO'
  | 'RS232'
  | 'FIBER'
  | 'USB'
  | 'SPEAKER'
  | 'RF'
  | 'HDBT'
  | 'CONTROL_IO';

export type SignalLayer = 'ALL' | 'VIDEO' | 'AUDIO' | 'NET' | 'CTRL';

export type EquipmentCategory = 'video' | 'audio' | 'network' | 'control' | 'power';

export type TenderDocMode = 'pm_draft' | 'clean_tender' | 'as_built';

export type MainView = 'canvas' | 'rack' | 'schedule' | 'budget' | 'docs' | 'cli';

export type DocSubTab =
  | 'pricelist'
  | 'iptable'
  | 'tender'
  | 'compliance'
  | 'userguide'
  | 'itsc'
  | 'control'
  | 'mep'
  | 'revisions';

export interface PortDef {
  name: string;
  type: SignalType;
  unbalanced?: boolean;
}

export interface PortInstance extends PortDef {
  id: string;
}

export interface GenericSpecProfile {
  genericTitle: string;
  funcDesc: string;
  perfSpec: string;
  complianceNotes?: string;
}

export interface CatalogItem {
  typeId: string;
  category: EquipmentCategory;
  name: string;
  brand?: string;
  icon?: string;
  ru: number;
  poeWatts: number;
  powerWatts: number;
  price: number; // HKD
  resCap: string;
  bwGbps: number;
  isSwitch?: boolean;
  totalPorts?: number;
  poeBudget?: number;
  isUps?: boolean;
  upsVa?: number;
  isRackAcc?: boolean;
  inputs: PortDef[];
  outputs: PortDef[];
  genericSpec?: GenericSpecProfile;
}

export interface AVNodeInstance {
  id: string;
  typeId: string;
  category: EquipmentCategory;
  name: string; // Full equipment model name (used in PM Draft & As-Built)
  label: string; // System tag e.g. Lectern-PC, AV-SW-01
  x: number;
  y: number;
  ip: string;
  vlan?: string;
  rackId: string; // 'RACK_1' | 'RACK_2' | 'RACK_3' | 'UNMOUNTED'
  rackOrder: number;
  ru: number;
  poeWatts: number;
  powerWatts: number;
  price: number; // HKD
  resCap: string;
  bwGbps: number;
  isSwitch?: boolean;
  totalPorts?: number;
  poeBudget?: number;
  isUps?: boolean;
  upsVa?: number;
  isRackAcc?: boolean;
  inputs: PortInstance[];
  outputs: PortInstance[];
  notes?: string;
  commissioned?: boolean;
  serialNo?: string;
  macAddress?: string;
  multicastIp?: string;
  hasIpConflict?: boolean;
  customGenericSpec?: Partial<GenericSpecProfile>;
}

export interface AVCableInstance {
  id: string;
  label: string; // Auto-numbered e.g. HDMI-01
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
  type: SignalType;
  length: number; // meters
  vlan: string;
  verified: boolean;
  isCrossZone?: boolean;
  routingType?: string;
  customOffset?: number; // Manual lane nudge in px along perpendicular axis
  notes?: string;
  errors?: string[];
  warnings?: string[];
}

export interface AVZone {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface AVRoom {
  id: string;
  name: string;
  code: string; // e.g. LIB-E-01
  floor: string;
  capacity: number;
  description: string;
  zones: AVZone[];
  nodes: AVNodeInstance[];
  cables: AVCableInstance[];
}

export interface BudgetConfig {
  cableRatePerMeter: number; // HKD per meter
  containmentPct: number; // % of equipment + cabling
  installLabourPct: number; // % of equipment
  programmingPct: number; // % of equipment (Control / DSP / T&C)
  pmPct: number; // % of equipment (Project Management & Drawings)
  contingencyPct: number; // % of subtotal
  warrantyPct: number; // % of equipment (Post-DLP / Extended Maintenance)
}

export interface ProjectMetadata {
  id: string;
  name: string;
  tenderRef: string;
  client: string;
  department: string;
  building: string;
  author: string;
  dwg: string;
  rev: string;
  date: string;
  currency: 'HKD';
  overviewNarrative: string;
}

export interface ProjectRevision {
  revId: string;
  revLabel: string; // e.g. "Rev 1.0 (Initial Budget)"
  note: string;
  createdAt: string;
  grandTotalHkd: number;
  roomCount: number;
  nodeCount: number;
  cableCount: number;
  snapshot: {
    metadata: ProjectMetadata;
    budgetConfig: BudgetConfig;
    rooms: AVRoom[];
  };
}

export interface AVProject {
  version: '6.0';
  metadata: ProjectMetadata;
  budgetConfig: BudgetConfig;
  rooms: AVRoom[];
  activeRoomId: string;
  updatedAt: string;
  revisions?: ProjectRevision[];
}

export interface ValidationWarning {
  id: string;
  roomId: string;
  roomName: string;
  level: 'error' | 'warn';
  title: string;
  desc: string;
  fixType?: 'auto_ip' | 'fix_hdmi_length' | 'insert_di_box';
  targetId?: string;
  selectKind?: 'node' | 'cable' | 'zone';
  selectId?: string;
}

export interface SelectedItem {
  kind: 'node' | 'cable' | 'zone';
  id: string;
}

export interface SavedProjectSlot {
  slotId: string;
  savedAt: string;
  name: string;
  dwg: string;
  roomCount: number;
  nodeCount: number;
  project: AVProject;
}

export interface AISettings {
  apiKey: string;
  model: string;
}
