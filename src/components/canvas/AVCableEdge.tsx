import { memo, useState } from 'react';
import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { SIGNAL_TYPES } from '../../data/signals';
import { buildOrthogonalPathWithJumpArcs } from '../../engine/wireRouter';
import type { AVCableInstance } from '../../types/av';

export interface AVCableEdgeData extends Record<string, unknown> {
  cable: AVCableInstance;
  cableIndex: number;
  routedPoints?: Array<[number, number]>;
  routedLabelX?: number;
  routedLabelY?: number;
  jumpCrossings?: Array<{ x: number; y: number }>;
  cadStyle: boolean;
  dimmed: boolean;
  traced: boolean;
  showTag: boolean;
  testMode: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleVerify: (id: string) => void;
  onUpdateLength: (id: string, length: number) => void;
  onNudgeLane: (id: string, deltaPx: number | 'reset') => void;
  onCableContextMenu: (e: React.MouseEvent, id: string) => void;
}

function buildSvgPathFromPts(pts: Array<[number, number]>, radius: number): string {
  if (pts.length < 2) return '';
  const clean: Array<[number, number]> = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) > 0.5) clean.push(pts[i]);
  }
  if (clean.length < 2) return '';
  if (radius <= 0 || clean.length === 2) {
    return clean.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  }
  let d = `M ${clean[0][0].toFixed(1)} ${clean[0][1].toFixed(1)}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const [x0, y0] = clean[i - 1];
    const [x1, y1] = clean[i];
    const [x2, y2] = clean[i + 1];
    const len1 = Math.hypot(x1 - x0, y1 - y0);
    const len2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 0.5) {
      d += ` L ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      continue;
    }
    const sx = x1 - ((x1 - x0) / len1) * r;
    const sy = y1 - ((y1 - y0) / len1) * r;
    const ex = x1 + ((x2 - x1) / len2) * r;
    const ey = y1 + ((y2 - y1) / len2) * r;
    d += ` L ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${x1.toFixed(1)} ${y1.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

export const AVCableEdge = memo((props: EdgeProps) => {
  const { sourceX, sourceY, targetX, targetY, data, selected } = props;

  const [hovered, setHovered] = useState(false);
  const [editingLen, setEditingLen] = useState(false);
  const [draftLen, setDraftLen] = useState('');

  const d = data as unknown as AVCableEdgeData;
  const {
    cable,
    cableIndex = 0,
    routedPoints,
    routedLabelX,
    routedLabelY,
    jumpCrossings = [],
    cadStyle = true,
    dimmed,
    traced,
    showTag,
    testMode,
    isSelected,
    onSelect,
    onToggleVerify,
    onUpdateLength,
    onNudgeLane,
    onCableContextMenu,
  } = d;
  const spec = SIGNAL_TYPES[cable.type] || SIGNAL_TYPES.LAN;

  const hasError = (cable.errors?.length || 0) > 0;
  const hasWarn = (cable.warnings?.length || 0) > 0;

  // Build exact separated orthogonal path anchored to React Flow's live DOM handle coordinates
  let pts: Array<[number, number]>;
  if (routedPoints && routedPoints.length === 4) {
    // Adjacent corridor: preserve exact separated laneX while snapping Y to live handles
    const laneX = routedPoints[1][0];
    pts = [
      [sourceX, sourceY],
      [laneX, sourceY],
      [laneX, targetY],
      [targetX, targetY],
    ];
  } else if (routedPoints && routedPoints.length === 6) {
    // Top/Bottom busway bypass or loopback: preserve separated exitX, busY, entryX
    const exitX = routedPoints[1][0];
    const busY = routedPoints[2][1];
    const entryX = routedPoints[3][0];
    pts = [
      [sourceX, sourceY],
      [exitX, sourceY],
      [exitX, busY],
      [entryX, busY],
      [entryX, targetY],
      [targetX, targetY],
    ];
  } else {
    const laneX = (sourceX + targetX) / 2 + ((cableIndex % 7) - 3) * 14;
    pts = [
      [sourceX, sourceY],
      [laneX, sourceY],
      [laneX, targetY],
      [targetX, targetY],
    ];
  }

  const edgePath = cadStyle
    ? buildOrthogonalPathWithJumpArcs(pts, 2, jumpCrossings, 5)
    : buildSvgPathFromPts(pts, 8);
  const labelX = routedLabelX ?? pts[1][0];
  const labelY = routedLabelY ?? (sourceY + targetY) / 2;
  const isSixPt = pts.length === 6;

  const active = selected || isSelected || traced || hovered || editingLen;
  const strokeColor = hasError
    ? '#ef4444'
    : testMode && cable.verified
      ? '#10b981'
      : selected || isSelected
        ? '#0284c7'
        : spec.color;

  // Crisp directional CAD arrowhead at target port
  const arrowPts = `${targetX - 7},${targetY - 3.5} ${targetX - 1},${targetY} ${targetX - 7},${targetY + 3.5}`;

  const commitLength = () => {
    const val = Math.max(1, Number(draftLen) || cable.length);
    if (val !== cable.length) onUpdateLength(cable.id, val);
    setEditingLen(false);
  };

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ opacity: dimmed ? 0.14 : 1 }}
    >
      {/* Wide transparent click/hover hit area */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          if (testMode) onToggleVerify(cable.id);
          else onSelect(cable.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onCableContextMenu(e, cable.id);
        }}
      />

      {/* Subtle white halo behind line in CAD mode so crossings stay visually clean */}
      {cadStyle && !dimmed && (
        <path
          d={edgePath}
          fill="none"
          stroke="rgba(15,23,42,0.22)"
          strokeWidth={active ? 5 : 3.5}
          pointerEvents="none"
        />
      )}

      {/* Primary orthogonal wire */}
      <path
        d={edgePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={active ? 2.8 : hasError ? 2.4 : 1.75}
        strokeDasharray={spec.dashed ? '5 3' : undefined}
        style={{
          filter: active ? `drop-shadow(0 0 5px ${strokeColor})` : undefined,
        }}
        pointerEvents="none"
      />

      {/* CAD directional arrowhead into target port */}
      <polygon points={arrowPts} fill={strokeColor} pointerEvents="none" />

      {showTag && !dimmed && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              zIndex: active ? 60 : 10,
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onClick={(e) => {
              e.stopPropagation();
              if (editingLen) return;
              if (testMode) onToggleVerify(cable.id);
              else onSelect(cable.id);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setDraftLen(String(cable.length));
              setEditingLen(true);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCableContextMenu(e, cable.id);
            }}
            className={`cursor-pointer px-1.5 py-0.5 text-[9px] font-mono font-bold border shadow-sm transition-transform select-none whitespace-nowrap ${
              cadStyle ? 'rounded-[2px]' : 'rounded'
            } ${active ? 'scale-110' : 'hover:scale-110'} ${
              hasError
                ? 'bg-rose-950/95 border-rose-500 text-rose-200'
                : hasWarn
                  ? 'bg-amber-950/95 border-amber-500 text-amber-200'
                  : selected || isSelected || hovered
                    ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                    : testMode && cable.verified
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950/95 border-slate-700 text-slate-100'
            }`}
            title={`${cable.label} (${spec.label}, ${cable.length}m) — Double-click to edit length`}
          >
            {editingLen ? (
              <span className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <span>{cable.label}</span>
                <input
                  autoFocus
                  type="number"
                  min={1}
                  value={draftLen}
                  onChange={(e) => setDraftLen(e.target.value)}
                  onBlur={commitLength}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitLength();
                    if (e.key === 'Escape') setEditingLen(false);
                  }}
                  className="w-11 px-1 py-0 bg-slate-900 border border-cyan-400 rounded text-[9px] text-white focus:outline-none"
                />
                <span>m</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                {testMode && (cable.verified ? '✓ ' : '○ ')}
                <span style={{ color: strokeColor }}>{cable.label}</span>
                <span className="text-slate-400">{cable.length}m</span>
                {(selected || isSelected) && (
                  <span
                    className="inline-flex items-center gap-0.5 ml-1 pl-1 border-l border-slate-700"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onNudgeLane(cable.id, -16)}
                      className="px-1 rounded bg-slate-800 hover:bg-cyan-600 text-slate-200 hover:text-white leading-tight"
                      title={isSixPt ? 'Shift busway Up (-16px)' : 'Shift lane Left (-16px)'}
                    >
                      {isSixPt ? '▲' : '◀'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNudgeLane(cable.id, 16)}
                      className="px-1 rounded bg-slate-800 hover:bg-cyan-600 text-slate-200 hover:text-white leading-tight"
                      title={isSixPt ? 'Shift busway Down (+16px)' : 'Shift lane Right (+16px)'}
                    >
                      {isSixPt ? '▼' : '▶'}
                    </button>
                    {Boolean(cable.customOffset) && (
                      <button
                        type="button"
                        onClick={() => onNudgeLane(cable.id, 'reset')}
                        className="px-1 rounded bg-slate-800 hover:bg-amber-500 text-amber-300 hover:text-slate-950 leading-tight"
                        title="Reset custom lane offset"
                      >
                        ↺
                      </button>
                    )}
                  </span>
                )}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
});

AVCableEdge.displayName = 'AVCableEdge';
