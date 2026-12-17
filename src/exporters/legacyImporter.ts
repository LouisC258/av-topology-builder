import { normalizeLegacySignalType } from '../data/signals';
import { DEFAULT_BUDGET_CONFIG } from '../engine/budget';
import { genId } from '../data/templates';
import type { AVNodeInstance, AVProject, AVRoom, EquipmentCategory } from '../types/av';

function normCat(c?: string, isUps?: boolean): EquipmentCategory {
  if (isUps) return 'power';
  const low = (c || 'video').toLowerCase();
  if (low === 'video' || low === 'audio' || low === 'network' || low === 'control' || low === 'power') {
    return low;
  }
  return 'video';
}

export function parseProjectJson(rawText: string): { project: AVProject; sourceVersion: '6.0' | 'legacy_v5' } {
  const data = JSON.parse(rawText);

  // Native v6.0 Multi-Room Project
  if (data && data.version === '6.0' && Array.isArray(data.rooms) && data.rooms.length > 0) {
    return { project: data as AVProject, sourceVersion: '6.0' };
  }

  // Legacy v4 / v5 Single-HTML Export JSON ({ project, zones, nodes, cables, cableRatePerMeter })
  if (data && Array.isArray(data.nodes) && Array.isArray(data.cables)) {
    const legacyProj = data.project || {};
    const nodes: AVNodeInstance[] = data.nodes.map((n: Record<string, unknown>, idx: number) => ({
      id: String(n.id || genId('node')),
      typeId: String(n.typeId || 'custom'),
      category: normCat(n.category as string, Boolean(n.isUps)),
      name: String(n.name || 'Imported AV Device'),
      label: String(n.label || `AV-${idx + 1}`),
      x: Number(n.x || 100 + idx * 40),
      y: Number(n.y || 100),
      ip: String(n.ip || ''),
      rackId: String(n.rackId || (Number(n.ru || 0) > 0 ? 'RACK_1' : 'UNMOUNTED')),
      rackOrder: Number(n.rackOrder || (idx + 1) * 10),
      ru: Number(n.ru || 0),
      poeWatts: Number(n.poeWatts || 0),
      powerWatts: Number(n.powerWatts || 0),
      price: Number(n.price || 0),
      resCap: String(n.resCap || 'N/A'),
      bwGbps: Number(n.bwGbps || 0),
      isSwitch: Boolean(n.isSwitch),
      totalPorts: n.totalPorts ? Number(n.totalPorts) : undefined,
      poeBudget: n.poeBudget ? Number(n.poeBudget) : undefined,
      isUps: Boolean(n.isUps),
      upsVa: n.upsVa ? Number(n.upsVa) : undefined,
      isRackAcc: Boolean(n.isRackAcc),
      inputs: Array.isArray(n.inputs)
        ? n.inputs.map((p: Record<string, unknown>, pi: number) => ({
            id: String(p.id || `in_${pi}`),
            name: String(p.name || `In ${pi + 1}`),
            type: normalizeLegacySignalType(String(p.type || 'LAN')),
            unbalanced: Boolean(p.unbalanced),
          }))
        : [],
      outputs: Array.isArray(n.outputs)
        ? n.outputs.map((p: Record<string, unknown>, pi: number) => ({
            id: String(p.id || `out_${pi}`),
            name: String(p.name || `Out ${pi + 1}`),
            type: normalizeLegacySignalType(String(p.type || 'LAN')),
            unbalanced: Boolean(p.unbalanced),
          }))
        : [],
    }));

    const cables = data.cables.map((c: Record<string, unknown>) => ({
      id: String(c.id || genId('cab')),
      label: String(c.label || ''),
      fromNode: String(c.fromNode || ''),
      fromPort: String(c.fromPort || 'out_0'),
      toNode: String(c.toNode || ''),
      toPort: String(c.toPort || 'in_0'),
      type: normalizeLegacySignalType(String(c.type || 'LAN')),
      length: Number(c.length || 5),
      vlan: String(c.vlan || 'N/A'),
      verified: Boolean(c.verified),
    }));

    const zones = Array.isArray(data.zones)
      ? data.zones.map((z: Record<string, unknown>) => ({
          id: String(z.id || genId('zone')),
          name: String(z.name || 'Zone'),
          x: Number(z.x || 40),
          y: Number(z.y || 40),
          width: Number(z.width || 320),
          height: Number(z.height || 580),
          color: String(z.color || '#3b82f6'),
        }))
      : [];

    const room: AVRoom = {
      id: genId('room'),
      code: String(legacyProj.dwg || 'RM-01').slice(0, 12),
      name: String(legacyProj.name || 'Imported Legacy v5.0 Room'),
      floor: 'Imported Floor',
      capacity: 60,
      description: 'Migrated from AV Topology Builder v5.0 legacy JSON.',
      zones,
      nodes,
      cables,
    };

    const project: AVProject = {
      version: '6.0',
      metadata: {
        id: genId('proj'),
        name: String(legacyProj.name || 'Imported v5.0 AV Project'),
        tenderRef: 'UNI-AV-IMPORTED',
        client: String(legacyProj.client || 'University Campus Facilities Office'),
        department: 'Estates & IT Services',
        building: 'Campus Building',
        author: String(legacyProj.author || 'Senior AV Engineer'),
        dwg: String(legacyProj.dwg || 'AV-IMP-001'),
        rev: String(legacyProj.rev || 'Rev 1.0'),
        date: String(legacyProj.date || new Date().toISOString().slice(0, 10)),
        currency: 'HKD',
        overviewNarrative:
          'Migrated from AV Topology Builder v5.0 project file. Turnkey supply, installation, programming, testing, commissioning, and maintenance of integrated Audio-Visual systems.',
      },
      budgetConfig: {
        ...DEFAULT_BUDGET_CONFIG,
        cableRatePerMeter: Number(data.cableRatePerMeter) || DEFAULT_BUDGET_CONFIG.cableRatePerMeter,
      },
      rooms: [room],
      activeRoomId: room.id,
      updatedAt: new Date().toISOString(),
    };

    return { project, sourceVersion: 'legacy_v5' };
  }

  throw new Error('Unrecognized JSON structure. Expected v6.0 .avproj.json or legacy v5.0 export JSON.');
}
