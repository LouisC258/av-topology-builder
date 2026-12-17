import type { AVProject, AVRoom, BudgetConfig } from '../types/av';

export interface RoomBudgetSummary {
  roomId: string;
  roomCode: string;
  roomName: string;
  nodeCount: number;
  cableCount: number;
  totalCableMeters: number;
  equipmentSubtotal: number;
  cablingCost: number;
  containmentCost: number;
  installLabourCost: number;
  programmingCost: number;
  pmCost: number;
  directSubtotal: number;
  contingencyCost: number;
  warrantyCost: number;
  grandTotal: number;
  totalWatts: number;
  totalBtu: number;
  totalPoeRequired: number;
  totalPoeBudget: number;
  totalSwitchPorts: number;
  usedSwitchPorts: number;
  totalRU: number;
  totalBandwidthGbps: number;
  verifiedCables: number;
  commissionedPct: number;
}

export interface ProjectBudgetRollup {
  rooms: RoomBudgetSummary[];
  totals: Omit<RoomBudgetSummary, 'roomId' | 'roomCode' | 'roomName'>;
}

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  cableRatePerMeter: 32, // HKD / m (supply & pull Cat6A/HDMI/Audio average)
  containmentPct: 6, // Conduit, trunking, brackets, patch cords & sundries
  installLabourPct: 14, // Physical installation & rack dressing
  programmingPct: 8, // Control GUI, DSP tuning, T&C & UAT
  pmPct: 5, // Project management, shop drawings & As-Built docs
  contingencyPct: 10, // University tender contingency reserve
  warrantyPct: 4, // 2nd-year / extended comprehensive maintenance estimate
};

export function calculateRoomBudget(room: AVRoom, cfg: BudgetConfig): RoomBudgetSummary {
  const equipmentSubtotal = room.nodes.reduce((sum, n) => sum + (Number(n.price) || 0), 0);
  const totalCableMeters = room.cables.reduce((sum, c) => sum + (Number(c.length) || 0), 0);
  const cablingCost = Math.round(totalCableMeters * (Number(cfg.cableRatePerMeter) || 0));
  const containmentCost = Math.round(
    (equipmentSubtotal + cablingCost) * ((Number(cfg.containmentPct) || 0) / 100)
  );
  const installLabourCost = Math.round(
    equipmentSubtotal * ((Number(cfg.installLabourPct) || 0) / 100)
  );
  const programmingCost = Math.round(
    equipmentSubtotal * ((Number(cfg.programmingPct) || 0) / 100)
  );
  const pmCost = Math.round(equipmentSubtotal * ((Number(cfg.pmPct) || 0) / 100));

  const directSubtotal =
    equipmentSubtotal +
    cablingCost +
    containmentCost +
    installLabourCost +
    programmingCost +
    pmCost;

  const contingencyCost = Math.round(
    directSubtotal * ((Number(cfg.contingencyPct) || 0) / 100)
  );
  const warrantyCost = Math.round(
    equipmentSubtotal * ((Number(cfg.warrantyPct) || 0) / 100)
  );
  const grandTotal = directSubtotal + contingencyCost + warrantyCost;

  const totalWatts = room.nodes.reduce((s, n) => s + (Number(n.powerWatts) || 0), 0);
  const totalBtu = Math.round(totalWatts * 3.412);
  const totalPoeRequired = room.nodes.reduce((s, n) => s + (Number(n.poeWatts) || 0), 0);
  const switches = room.nodes.filter((n) => n.isSwitch);
  const totalPoeBudget = switches.reduce((s, n) => s + (Number(n.poeBudget) || 370), 0);
  const totalSwitchPorts = switches.reduce((s, n) => s + (Number(n.totalPorts) || 24), 0);

  const switchIds = new Set(switches.map((s) => s.id));
  const usedSwitchPorts = room.cables.filter(
    (c) => switchIds.has(c.fromNode) || switchIds.has(c.toNode)
  ).length;

  const totalRU = room.nodes
    .filter((n) => n.rackId !== 'UNMOUNTED')
    .reduce((s, n) => s + (Number(n.ru) || 0), 0);
  const totalBandwidthGbps = Number(
    room.nodes.reduce((s, n) => s + (Number(n.bwGbps) || 0), 0).toFixed(2)
  );
  const verifiedCables = room.cables.filter((c) => c.verified).length;
  const commissionedPct =
    room.cables.length > 0 ? Math.round((verifiedCables / room.cables.length) * 100) : 0;

  return {
    roomId: room.id,
    roomCode: room.code,
    roomName: room.name,
    nodeCount: room.nodes.length,
    cableCount: room.cables.length,
    totalCableMeters,
    equipmentSubtotal,
    cablingCost,
    containmentCost,
    installLabourCost,
    programmingCost,
    pmCost,
    directSubtotal,
    contingencyCost,
    warrantyCost,
    grandTotal,
    totalWatts,
    totalBtu,
    totalPoeRequired,
    totalPoeBudget,
    totalSwitchPorts,
    usedSwitchPorts,
    totalRU,
    totalBandwidthGbps,
    verifiedCables,
    commissionedPct,
  };
}

export function calculateProjectBudget(project: AVProject): ProjectBudgetRollup {
  const rooms = project.rooms.map((r) => calculateRoomBudget(r, project.budgetConfig));
  const sum = <K extends keyof RoomBudgetSummary>(k: K) =>
    rooms.reduce((acc, r) => acc + (Number(r[k]) || 0), 0);

  const cableCount = sum('cableCount');
  const verifiedCables = sum('verifiedCables');

  return {
    rooms,
    totals: {
      nodeCount: sum('nodeCount'),
      cableCount,
      totalCableMeters: sum('totalCableMeters'),
      equipmentSubtotal: sum('equipmentSubtotal'),
      cablingCost: sum('cablingCost'),
      containmentCost: sum('containmentCost'),
      installLabourCost: sum('installLabourCost'),
      programmingCost: sum('programmingCost'),
      pmCost: sum('pmCost'),
      directSubtotal: sum('directSubtotal'),
      contingencyCost: sum('contingencyCost'),
      warrantyCost: sum('warrantyCost'),
      grandTotal: sum('grandTotal'),
      totalWatts: sum('totalWatts'),
      totalBtu: sum('totalBtu'),
      totalPoeRequired: sum('totalPoeRequired'),
      totalPoeBudget: sum('totalPoeBudget'),
      totalSwitchPorts: sum('totalSwitchPorts'),
      usedSwitchPorts: sum('usedSwitchPorts'),
      totalRU: sum('totalRU'),
      totalBandwidthGbps: Number(sum('totalBandwidthGbps').toFixed(2)),
      verifiedCables,
      commissionedPct: cableCount > 0 ? Math.round((verifiedCables / cableCount) * 100) : 0,
    },
  };
}

export function formatHKD(amount: number): string {
  return `HK$${Math.round(amount).toLocaleString('en-HK')}`;
}
