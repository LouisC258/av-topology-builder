import type { AVNodeInstance, AVRoom, AVZone } from '../types/av';

export const NODE_WIDTH = 248;

export function estimateNodeHeight(n: AVNodeInstance): number {
  const maxPorts = Math.max(n.inputs.length, n.outputs.length, 1);
  return 68 + maxPorts * 24;
}

/**
 * Cleanly lays out nodes inside their assigned zones (or creates 3 clean columns if no zones exist),
 * ensuring zero node overlaps and generous horizontal cable routing corridors between zones.
 */
export function autoLayoutRoom(room: AVRoom): AVRoom {
  if (room.nodes.length === 0) return room;

  const colGap = 180; // Wide CAD busway corridor between columns so parallel wires never stick together
  const padX = 28;
  const padTop = 48;
  const padBottom = 30;
  const rowGap = 28;

  // Assign each node to its closest zone (by original x/y center)
  const zones: AVZone[] =
    room.zones.length > 0
      ? [...room.zones].sort((a, b) => a.x - b.x || a.y - b.y)
      : [
          { id: 'z_src', name: 'Sources & Control Inputs', x: 30, y: 40, width: 320, height: 600, color: '#3b82f6' },
          { id: 'z_core', name: 'Central AV Rack & Core', x: 460, y: 40, width: 320, height: 600, color: '#8b5cf6' },
          { id: 'z_out', name: 'Displays & PA Outputs', x: 890, y: 40, width: 320, height: 600, color: '#10b981' },
        ];

  const buckets = new Map<string, AVNodeInstance[]>();
  zones.forEach((z) => buckets.set(z.id, []));

  room.nodes.forEach((n) => {
    const cx = n.x + NODE_WIDTH / 2;
    const cy = n.y + 60;
    let bestZone = zones[0];
    let bestDist = Infinity;

    for (const z of zones) {
      const inside = cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height;
      if (inside) {
        bestZone = z;
        break;
      }
      const zcx = z.x + z.width / 2;
      const zcy = z.y + z.height / 2;
      const d = Math.hypot(cx - zcx, cy - zcy);
      if (d < bestDist) {
        bestDist = d;
        bestZone = z;
      }
    }
    buckets.get(bestZone.id)!.push(n);
  });

  // Sort nodes inside each zone by original (x-band, y)
  const updatedZones: AVZone[] = [];
  const updatedNodes: AVNodeInstance[] = [];

  let cursorX = 36;
  const startY = 40;

  zones.forEach((z) => {
    const list = (buckets.get(z.id) || []).sort((a, b) => a.y - b.y || a.x - b.x);
    // Use 2 sub-columns if a zone has > 5 nodes so diagram stays landscape-proportioned
    const subCols = list.length >= 6 ? 2 : 1;
    const perCol = Math.ceil(list.length / subCols);
    const subColGap = 80;
    const zoneW = padX * 2 + subCols * NODE_WIDTH + (subCols - 1) * subColGap;

    let maxColBottom = startY + padTop + 140;

    for (let c = 0; c < subCols; c++) {
      const slice = list.slice(c * perCol, (c + 1) * perCol);
      let cursorY = startY + padTop;
      const nx = cursorX + padX + c * (NODE_WIDTH + subColGap);

      slice.forEach((n) => {
        const h = estimateNodeHeight(n);
        updatedNodes.push({
          ...n,
          x: Math.round(nx),
          y: Math.round(cursorY),
        });
        cursorY += h + rowGap;
      });
      maxColBottom = Math.max(maxColBottom, cursorY - rowGap + padBottom);
    }

    updatedZones.push({
      ...z,
      x: Math.round(cursorX),
      y: startY,
      width: Math.round(zoneW),
      height: Math.round(maxColBottom - startY),
    });

    cursorX += zoneW + colGap;
  });

  // Equalize zone heights across the row for clean CAD symmetry
  const maxHeight = Math.max(...updatedZones.map((z) => z.height), 480);
  const symmetricZones = updatedZones.map((z) => ({ ...z, height: maxHeight }));

  return {
    ...room,
    zones: symmetricZones,
    nodes: updatedNodes,
  };
}
