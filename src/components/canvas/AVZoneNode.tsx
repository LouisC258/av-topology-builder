import { memo, useState } from 'react';
import { NodeResizer, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import {
  ArrowDownToLine,
  ArrowRightToLine,
  Maximize2,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { AVZone } from '../../types/av';

export interface AVZoneNodeData extends Record<string, unknown> {
  zone: AVZone;
  cadStyle?: boolean;
  isZh?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onOpenInspector: (id: string) => void;
  onRenameZone: (id: string, name: string) => void;
  onResize: (id: string, x: number, y: number, width: number, height: number, recordHistory: boolean) => void;
  onAutoFitZone: (id: string) => void;
  onColorZone: (id: string, color: string) => void;
  onDeleteZone: (id: string) => void;
  onZoneContextMenu: (e: React.MouseEvent, id: string) => void;
}

const QUICK_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];

export const AVZoneNode = memo(({ data, selected }: NodeProps) => {
  const d = data as unknown as AVZoneNodeData;
  const {
    zone,
    cadStyle = true,
    isZh = true,
    isSelected,
    onSelect,
    onOpenInspector,
    onRenameZone,
    onResize,
    onAutoFitZone,
    onColorZone,
    onDeleteZone,
    onZoneContextMenu,
  } = d;
  const active = Boolean(selected || isSelected);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  const commitName = () => {
    const clean = draftName.trim();
    if (clean && clean !== zone.name) {
      onRenameZone(zone.id, clean);
    }
    setEditingName(false);
  };

  return (
    <>
      {/* Floating Quick-Action Bar for Selected Zone */}
      <NodeToolbar isVisible={active} position={Position.Top} offset={8}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl px-1.5 py-1 shadow-xl text-[11px]"
        >
          <button
            onClick={() => onAutoFitZone(zone.id)}
            className="px-2 py-1 rounded-lg hover:bg-cyan-600/20 text-cyan-400 font-semibold flex items-center gap-1 whitespace-nowrap"
            title={isZh ? '自動包緊區內設備' : 'Auto-Fit Zone'}
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
          <button
            onClick={() => onResize(zone.id, zone.x, zone.y, zone.width + 200, zone.height, true)}
            className="px-1.5 py-1 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center gap-0.5 whitespace-nowrap"
            title={isZh ? '拉闊 +200px' : 'Expand Width +200px'}
          >
            <ArrowRightToLine className="w-3 h-3" />
            <span>{isZh ? '+闊' : '+W'}</span>
          </button>
          <button
            onClick={() => onResize(zone.id, zone.x, zone.y, zone.width, zone.height + 200, true)}
            className="px-1.5 py-1 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center gap-0.5 whitespace-nowrap"
            title={isZh ? '拉長 +200px' : 'Expand Height +200px'}
          >
            <ArrowDownToLine className="w-3 h-3" />
            <span>{isZh ? '+長' : '+H'}</span>
          </button>
          <div className="flex items-center gap-1 px-1 border-x border-slate-700">
            {QUICK_COLORS.map((col) => (
              <button
                key={col}
                onClick={() => onColorZone(zone.id, col)}
                className={`w-3.5 h-3.5 rounded-full border ${
                  zone.color === col ? 'border-white scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: col }}
              />
            ))}
          </div>
          <button
            onClick={() => onOpenInspector(zone.id)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
            title={isZh ? '編輯屬性' : 'Edit Zone'}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDeleteZone(zone.id)}
            className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400"
            title={isZh ? '刪除區域' : 'Delete Zone'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </NodeToolbar>

      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelect(zone.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onOpenInspector(zone.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onZoneContextMenu(e, zone.id);
        }}
        className={`w-full h-full transition-colors relative group ${
          cadStyle ? 'rounded-[3px] border-2 border-solid' : 'rounded-2xl border-2 border-dashed'
        }`}
        style={{
          borderColor: active ? '#0284c7' : cadStyle ? `${zone.color}aa` : `${zone.color}66`,
          backgroundColor: cadStyle ? `${zone.color}08` : `${zone.color}0d`,
        }}
      >
        <NodeResizer
          color="#0284c7"
          isVisible={active}
          minWidth={240}
          minHeight={180}
          handleStyle={{
            width: 12,
            height: 12,
            borderRadius: 3,
            border: '2px solid #ffffff',
            backgroundColor: '#0284c7',
          }}
          lineStyle={{
            borderWidth: 1.5,
          }}
          onResize={(_e, params) => {
            onResize(zone.id, params.x, params.y, params.width, params.height, false);
          }}
          onResizeEnd={(_e, params) => {
            onResize(zone.id, params.x, params.y, params.width, params.height, true);
          }}
        />

        {/* Zone Header */}
        <div
          className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b ${
            cadStyle ? 'rounded-t-[1px] border-solid' : 'rounded-t-xl border-dashed'
          }`}
          style={{
            backgroundColor: cadStyle ? `${zone.color}24` : `${zone.color}1f`,
            borderColor: `${zone.color}66`,
          }}
        >
          {editingName ? (
            <input
              autoFocus
              type="text"
              value={draftName}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') setEditingName(false);
              }}
              className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-400 text-[11px] font-extrabold tracking-wider uppercase font-mono text-white focus:outline-none nodrag"
            />
          ) : (
            <span
              onDoubleClick={(e) => {
                e.stopPropagation();
                setDraftName(zone.name);
                setEditingName(true);
              }}
              className="text-[11px] font-extrabold tracking-wider uppercase truncate font-mono cursor-text hover:underline decoration-dotted"
              style={{ color: zone.color }}
              title={isZh ? '雙擊直接改區域名稱' : 'Double-click to rename zone inline'}
            >
              {zone.name}
            </span>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              onAutoFitZone(zone.id);
            }}
            className="opacity-70 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/70 hover:bg-cyan-500/20 text-[9px] font-mono font-bold flex items-center gap-1 border transition shrink-0"
            style={{ borderColor: `${zone.color}66`, color: zone.color }}
            title="Auto-expand / fit zone box around devices inside"
          >
            <Maximize2 className="w-2.5 h-2.5" />
            <span>Fit</span>
          </button>
        </div>

        {/* Bottom-Right Resize Hint Indicator */}
        <div
          className="pointer-events-none absolute bottom-1 right-1 text-[9px] font-mono opacity-40 group-hover:opacity-90 select-none"
          style={{ color: zone.color }}
        >
          {zone.width}×{zone.height} ⤡
        </div>
      </div>
    </>
  );
});

AVZoneNode.displayName = 'AVZoneNode';
