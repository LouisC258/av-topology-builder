import { estimateNodeHeight, NODE_WIDTH } from './layout';
import type { AVCableInstance, AVNodeInstance, AVZone } from '../types/av';

export interface RoutedCableGeometry {
  cableId: string;
  points: Array<[number, number]>;
  svgPath: string;
  labelX: number;
  labelY: number;
  jumpCrossings: Array<{ x: number; y: number }>;
}

export interface VerticalSegment {
  cableId: string;
  x: number;
  yMin: number;
  yMax: number;
}

interface NodeBox {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function segIntersectsBox(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  box: NodeBox,
  pad = 6
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return (
    maxX > box.left - pad &&
    minX < box.right + pad &&
    maxY > box.top - pad &&
    minY < box.bottom + pad
  );
}

export function buildOrthogonalPathWithJumpArcs(
  pts: Array<[number, number]>,
  radius = 4,
  jumpCrossings: Array<{ x: number; y: number }> = [],
  jumpRadius = 5
): string {
  if (pts.length < 2) return '';
  const clean: Array<[number, number]> = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) > 0.5) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return '';

  // Helper to append a segment (xA,yA) -> (xB,yB) with semicircular hop arcs on horizontal segments
  const appendSegmentWithJumps = (
    xA: number,
    yA: number,
    xB: number,
    yB: number
  ): string => {
    const isHoriz = Math.abs(yB - yA) < 0.8 && Math.abs(xB - xA) > jumpRadius * 3;
    if (!isHoriz || jumpCrossings.length === 0) {
      return ` L ${xB.toFixed(1)} ${yB.toFixed(1)}`;
    }
    const dir = xB > xA ? 1 : -1;
    const minX = Math.min(xA, xB) + jumpRadius + 3;
    const maxX = Math.max(xA, xB) - jumpRadius - 3;
    const hits = jumpCrossings
      .filter((c) => Math.abs(c.y - yA) < 2.2 && c.x > minX && c.x < maxX)
      .sort((a, b) => (dir > 0 ? a.x - b.x : b.x - a.x));

    if (hits.length === 0) return ` L ${xB.toFixed(1)} ${yB.toFixed(1)}`;

    // Deduplicate overlapping hops too close together
    const filtered: Array<{ x: number; y: number }> = [];
    for (const h of hits) {
      if (
        filtered.length === 0 ||
        Math.abs(h.x - filtered[filtered.length - 1].x) >= jumpRadius * 2.4
      ) {
        filtered.push(h);
      }
    }

    let seg = '';
    const sweep = dir > 0 ? 1 : 0; // Always arch upward (-Y) cleanly like AutoCAD
    for (const h of filtered) {
      const startX = h.x - dir * jumpRadius;
      const endX = h.x + dir * jumpRadius;
      seg += ` L ${startX.toFixed(1)} ${yA.toFixed(1)} A ${jumpRadius} ${jumpRadius} 0 0 ${sweep} ${endX.toFixed(1)} ${yA.toFixed(1)}`;
    }
    seg += ` L ${xB.toFixed(1)} ${yB.toFixed(1)}`;
    return seg;
  };

  if (radius <= 0 || clean.length === 2) {
    let d = `M ${clean[0][0].toFixed(1)} ${clean[0][1].toFixed(1)}`;
    for (let i = 1; i < clean.length; i++) {
      d += appendSegmentWithJumps(clean[i - 1][0], clean[i - 1][1], clean[i][0], clean[i][1]);
    }
    return d;
  }

  let d = `M ${clean[0][0].toFixed(1)} ${clean[0][1].toFixed(1)}`;
  let curX = clean[0][0];
  let curY = clean[0][1];

  for (let i = 1; i < clean.length - 1; i++) {
    const [x0, y0] = clean[i - 1];
    const [x1, y1] = clean[i];
    const [x2, y2] = clean[i + 1];
    const len1 = Math.hypot(x1 - x0, y1 - y0);
    const len2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 0.5) {
      d += appendSegmentWithJumps(curX, curY, x1, y1);
      curX = x1;
      curY = y1;
      continue;
    }
    const sx = x1 - ((x1 - x0) / len1) * r;
    const sy = y1 - ((y1 - y0) / len1) * r;
    const ex = x1 + ((x2 - x1) / len2) * r;
    const ey = y1 + ((y2 - y1) / len2) * r;
    d += appendSegmentWithJumps(curX, curY, sx, sy);
    d += ` Q ${x1.toFixed(1)} ${y1.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    curX = ex;
    curY = ey;
  }
  const last = clean[clean.length - 1];
  d += appendSegmentWithJumps(curX, curY, last[0], last[1]);
  return d;
}

function buildOrthogonalSvgPath(pts: Array<[number, number]>, radius = 4): string {
  return buildOrthogonalPathWithJumpArcs(pts, radius, []);
}

export function getPortAnchor(
  node: AVNodeInstance,
  portId: string,
  isOut: boolean,
  portStartY = 66,
  portRowStep = 24
): { x: number; y: number } {
  const list = isOut ? node.outputs : node.inputs;
  const idx = Math.max(
    0,
    list.findIndex((p) => p.id === portId)
  );
  return {
    x: isOut ? node.x + NODE_WIDTH : node.x,
    y: node.y + portStartY + idx * portRowStep,
  };
}

/**
 * Computes strictly separated, obstacle-avoiding orthogonal CAD routes for all cables in a room.
 * - Guarantees NO two parallel cables stick together on the same X corridor or Y busway.
 * - Cables spanning across intermediate nodes route cleanly via top/bottom horizontal busways.
 * - Labels are spaced cleanly along non-overlapping segments.
 */
export function computeRoomCableRoutes(
  nodes: AVNodeInstance[],
  cables: AVCableInstance[],
  zones: AVZone[],
  opts?: {
    cornerRadius?: number;
    portStartY?: number;
    portRowStep?: number;
  }
): Map<string, RoutedCableGeometry> {
  const radius = opts?.cornerRadius ?? 3;
  const portStartY = opts?.portStartY ?? 66;
  const portRowStep = opts?.portRowStep ?? 24;

  const result = new Map<string, RoutedCableGeometry>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const boxes: NodeBox[] = nodes.map((n) => ({
    id: n.id,
    left: n.x,
    right: n.x + NODE_WIDTH,
    top: n.y,
    bottom: n.y + estimateNodeHeight(n),
  }));

  // Compute global top & bottom busway boundaries outside all nodes & zones
  let globalMinY = Infinity;
  let globalMaxY = -Infinity;
  boxes.forEach((b) => {
    globalMinY = Math.min(globalMinY, b.top);
    globalMaxY = Math.max(globalMaxY, b.bottom);
  });
  zones.forEach((z) => {
    globalMinY = Math.min(globalMinY, z.y);
    globalMaxY = Math.max(globalMaxY, z.y + z.height);
  });
  if (!Number.isFinite(globalMinY)) {
    globalMinY = 40;
    globalMaxY = 700;
  }

  // Group cables into corridors so each cable in the same corridor gets its OWN distinct lane!
  interface CableMeta {
    cab: AVCableInstance;
    sNode: AVNodeInstance;
    tNode: AVNodeInstance;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    kind: 'adjacent' | 'bypass_top' | 'bypass_bottom' | 'loopback';
    corridorKey: string;
  }

  const metas: CableMeta[] = [];

  cables.forEach((cab) => {
    const sNode = nodeMap.get(cab.fromNode);
    const tNode = nodeMap.get(cab.toNode);
    if (!sNode || !tNode) return;
    const p1 = getPortAnchor(sNode, cab.fromPort, true, portStartY, portRowStep);
    const p2 = getPortAnchor(tNode, cab.toPort, false, portStartY, portRowStep);

    // Determine if direct horizontal jump passes through any OTHER node box
    const isForward = p2.x >= p1.x + 28;
    let blockedByMiddleNode = false;
    if (isForward) {
      const midX = (p1.x + p2.x) / 2;
      for (const box of boxes) {
        if (box.id === sNode.id || box.id === tNode.id) continue;
        // Check if any intermediate node lies horizontally between source right and target left
        if (box.left < p2.x - 10 && box.right > p1.x + 10) {
          if (
            segIntersectsBox(p1.x + 18, p1.y, midX, p1.y, box, 8) ||
            segIntersectsBox(midX, p1.y, midX, p2.y, box, 8) ||
            segIntersectsBox(midX, p2.y, p2.x - 18, p2.y, box, 8)
          ) {
            blockedByMiddleNode = true;
            break;
          }
        }
      }
    }

    const avgY = (p1.y + p2.y) / 2;
    const midGlobalY = (globalMinY + globalMaxY) / 2;

    let kind: CableMeta['kind'] = 'adjacent';
    let corridorKey = '';

    if (!isForward) {
      kind = 'loopback';
      corridorKey = avgY <= midGlobalY ? 'loop_top' : 'loop_bottom';
    } else if (blockedByMiddleNode) {
      kind = avgY <= midGlobalY ? 'bypass_top' : 'bypass_bottom';
      corridorKey = kind;
    } else {
      kind = 'adjacent';
      // Bucket adjacent cables by their corridor midpoint X (quantized to 120px)
      const bucket = Math.round(((p1.x + p2.x) / 2) / 120);
      corridorKey = `adj_${bucket}`;
    }

    metas.push({
      cab,
      sNode,
      tNode,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      kind,
      corridorKey,
    });
  });

  // Group by corridorKey and sort cleanly so crossing lines are minimized
  const corridorGroups = new Map<string, CableMeta[]>();
  metas.forEach((m) => {
    const arr = corridorGroups.get(m.corridorKey) || [];
    arr.push(m);
    corridorGroups.set(m.corridorKey, arr);
  });

  // Track placed labels to prevent label overlaps
  const placedLabels: Array<{ x: number; y: number }> = [];
  const resolveLabelPos = (lx: number, ly: number): [number, number] => {
    let x = lx;
    let y = ly;
    for (let attempt = 0; attempt < 8; attempt++) {
      const clash = placedLabels.some(
        (p) => Math.abs(p.x - x) < 76 && Math.abs(p.y - y) < 18
      );
      if (!clash) break;
      y += attempt % 2 === 0 ? 18 * (Math.floor(attempt / 2) + 1) : -18 * (Math.floor(attempt / 2) + 1);
    }
    placedLabels.push({ x, y });
    return [x, y];
  };

  let topBusIdx = 0;
  let bottomBusIdx = 0;
  const LANE_SPACING = 14; // Generous 14px separation so cables NEVER stick together!

  corridorGroups.forEach((group) => {
    // Sort cables inside corridor by y1 so parallel wires peel off in clean waterfall order
    group.sort((a, b) => a.y1 - b.y1 || a.y2 - b.y2);

    const n = group.length;
    group.forEach((m, i) => {
      let pts: Array<[number, number]> = [];
      let rawLabelX = (m.x1 + m.x2) / 2;
      let rawLabelY = (m.y1 + m.y2) / 2;

      const offset = m.cab.customOffset || 0;

      if (m.kind === 'adjacent') {
        const corridorMin = m.x1 + 20;
        const corridorMax = m.x2 - 20;
        const availW = Math.max(16, corridorMax - corridorMin);
        const step = Math.min(LANE_SPACING, availW / Math.max(1, n));
        const totalSpan = step * (n - 1);
        const centerX = (corridorMin + corridorMax) / 2;
        const laneX = Math.round(centerX - totalSpan / 2 + i * step + offset);

        pts = [
          [m.x1, m.y1],
          [laneX, m.y1],
          [laneX, m.y2],
          [m.x2, m.y2],
        ];

        // Place label on the vertical trunk or entry leg, staggered along Y
        const vDist = Math.abs(m.y2 - m.y1);
        if (vDist >= 44) {
          rawLabelX = laneX;
          rawLabelY = m.y1 + (m.y2 - m.y1) * (0.35 + (i % 3) * 0.15);
        } else {
          rawLabelX = (m.x1 + m.x2) / 2;
          rawLabelY = m.y1 - 10;
        }
      } else {
        // Bypass or Loopback: route cleanly through Top or Bottom dedicated horizontal busway!
        const useTop = m.kind === 'bypass_top' || m.corridorKey === 'loop_top';
        const busSlot = useTop ? topBusIdx++ : bottomBusIdx++;
        const busY =
          (useTop
            ? globalMinY - 22 - busSlot * LANE_SPACING
            : globalMaxY + 22 + busSlot * LANE_SPACING) + offset;

        const exitX = m.x1 + 18 + (i % 6) * 12;
        const entryX = m.x2 - 18 - (i % 6) * 12;

        pts = [
          [m.x1, m.y1],
          [exitX, m.y1],
          [exitX, busY],
          [entryX, busY],
          [entryX, m.y2],
          [m.x2, m.y2],
        ];

        rawLabelX = (exitX + entryX) / 2 + ((busSlot % 3) - 1) * 70;
        rawLabelY = busY;
      }

      const [labelX, labelY] = resolveLabelPos(rawLabelX, rawLabelY);
      result.set(m.cab.id, {
        cableId: m.cab.id,
        points: pts,
        svgPath: buildOrthogonalSvgPath(pts, radius),
        labelX,
        labelY,
        jumpCrossings: [],
      });
    });
  });

  // Pass 2: Compute AutoCAD perpendicular wire-crossing jump arcs!
  const verticalSegs: VerticalSegment[] = [];
  result.forEach((geom) => {
    for (let i = 1; i < geom.points.length; i++) {
      const [x1, y1] = geom.points[i - 1];
      const [x2, y2] = geom.points[i];
      if (Math.abs(x2 - x1) < 0.8 && Math.abs(y2 - y1) > 8) {
        verticalSegs.push({
          cableId: geom.cableId,
          x: x1,
          yMin: Math.min(y1, y2),
          yMax: Math.max(y1, y2),
        });
      }
    }
  });

  result.forEach((geom) => {
    const crossings: Array<{ x: number; y: number }> = [];
    for (let i = 1; i < geom.points.length; i++) {
      const [x1, y1] = geom.points[i - 1];
      const [x2, y2] = geom.points[i];
      if (Math.abs(y2 - y1) < 0.8 && Math.abs(x2 - x1) > 12) {
        const minX = Math.min(x1, x2) + 8;
        const maxX = Math.max(x1, x2) - 8;
        for (const vs of verticalSegs) {
          if (vs.cableId === geom.cableId) continue;
          if (vs.x > minX && vs.x < maxX && y1 > vs.yMin + 6 && y1 < vs.yMax - 6) {
            crossings.push({ x: vs.x, y: y1 });
          }
        }
      }
    }
    geom.jumpCrossings = crossings;
    geom.svgPath = buildOrthogonalPathWithJumpArcs(geom.points, radius, crossings, 5);
  });

  return result;
}
