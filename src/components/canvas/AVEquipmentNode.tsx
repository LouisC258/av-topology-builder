import { memo, useState } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import {
  Activity,
  AlertTriangle,
  Copy,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { areSignalTypesCompatible, SIGNAL_TYPES } from '../../data/signals';
import { AVDeviceIcon } from '../icons/AVDeviceIcon';
import type { AVNodeInstance, EquipmentCategory, SignalType } from '../../types/av';

export interface AVEquipmentNodeData extends Record<string, unknown> {
  node: AVNodeInstance;
  cadStyle?: boolean;
  isZh?: boolean;
  dimmed: boolean;
  traced: boolean;
  isSelected: boolean;
  traceMode: boolean;
  connectingSignal: SignalType | null;
  connectingFromNodeId: string | null;
  connectingFromPortId: string | null;
  onSelect: (id: string) => void;
  onOpenInspector: (id: string) => void;
  onRenameNode: (id: string, label: string) => void;
  onClone: (id: string) => void;
  onDelete: (id: string) => void;
  onTrace: (id: string) => void;
  onPortClick: (
    nodeId: string,
    portId: string,
    dir: 'inputs' | 'outputs',
    signalType: SignalType
  ) => void;
  onNodeContextMenu: (e: React.MouseEvent, nodeId: string) => void;
}

const CAT_STYLES: Record<
  EquipmentCategory,
  { border: string; headerBg: string; iconColor: string }
> = {
  video: {
    border: 'border-pink-500/45',
    headerBg: 'bg-pink-500/15',
    iconColor: 'text-pink-400',
  },
  audio: {
    border: 'border-emerald-500/45',
    headerBg: 'bg-emerald-500/15',
    iconColor: 'text-emerald-400',
  },
  network: {
    border: 'border-blue-500/45',
    headerBg: 'bg-blue-500/15',
    iconColor: 'text-blue-400',
  },
  control: {
    border: 'border-amber-500/45',
    headerBg: 'bg-amber-500/15',
    iconColor: 'text-amber-400',
  },
  power: {
    border: 'border-cyan-500/45',
    headerBg: 'bg-cyan-500/15',
    iconColor: 'text-cyan-400',
  },
};

export const AVEquipmentNode = memo(({ data, selected }: NodeProps) => {
  const d = data as unknown as AVEquipmentNodeData;
  const {
    node,
    cadStyle = true,
    isZh = true,
    dimmed,
    traced,
    traceMode,
    connectingSignal,
    connectingFromNodeId,
    connectingFromPortId,
    onSelect,
    onOpenInspector,
    onRenameNode,
    onClone,
    onDelete,
    onTrace,
    onPortClick,
    onNodeContextMenu,
  } = d;
  const style = CAT_STYLES[node.category] || CAT_STYLES.video;
  const maxPorts = Math.max(node.inputs.length, node.outputs.length, 1);
  const isWiringOtherNode = Boolean(connectingSignal && connectingFromNodeId !== node.id);
  const isActive = Boolean(selected || d.isSelected);
  const [editingLabel, setEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState('');

  const commitLabel = () => {
    const clean = draftLabel.trim();
    if (clean && clean !== node.label) {
      onRenameNode(node.id, clean);
    }
    setEditingLabel(false);
  };

  return (
    <>
      {/* Miro / Figma-Style Floating Action Bar when Left-Clicked */}
      <NodeToolbar isVisible={isActive} position={Position.Top} offset={8}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-0.5 bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl px-1.5 py-1 shadow-xl text-[11px]"
        >
          <button
            onClick={() => onOpenInspector(node.id)}
            className="px-2 py-1 rounded-lg hover:bg-cyan-600/20 text-cyan-400 font-semibold flex items-center gap-1 whitespace-nowrap"
            title={isZh ? '編輯屬性 (IP / 價錢 / 型號)' : 'Edit Properties'}
          >
            <Pencil className="w-3 h-3" />
            <span>{isZh ? '編輯' : 'Edit'}</span>
          </button>
          <button
            onClick={() => onClone(node.id)}
            className="px-1.5 py-1 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center gap-1 whitespace-nowrap"
            title={isZh ? '複製設備' : 'Clone'}
          >
            <Copy className="w-3 h-3" />
            <span>{isZh ? '複製' : 'Clone'}</span>
          </button>
          <button
            onClick={() => onTrace(node.id)}
            className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-400"
            title={isZh ? '訊號追蹤' : 'Trace Signal'}
          >
            <Activity className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={(e) => onNodeContextMenu(e, node.id)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
            title={isZh ? '更多操作（同右鍵選單）' : 'More Actions'}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 bg-slate-700 mx-0.5" />
          <button
            onClick={() => onDelete(node.id)}
            className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400"
            title={isZh ? '刪除設備' : 'Delete'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </NodeToolbar>

      <div
        onClick={(e) => {
          e.stopPropagation();
          if (traceMode) onTrace(node.id);
          onSelect(node.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onOpenInspector(node.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onNodeContextMenu(e, node.id);
        }}
      className={`w-[248px] bg-slate-900/95 backdrop-blur transition-all ${
        cadStyle ? 'rounded-[3px] border-[1.5px] shadow-md' : 'rounded-xl border shadow-xl'
      } ${
        node.hasIpConflict
          ? 'border-rose-500 ring-2 ring-rose-500/40'
          : selected || d.isSelected
            ? 'border-cyan-400 ring-2 ring-cyan-400/35'
            : traced
              ? 'border-amber-400 ring-2 ring-amber-400/40'
              : style.border
      } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
    >
      {/* Header */}
      <div
        className={`px-2.5 py-1.5 border-b border-slate-800/80 flex items-center justify-between gap-1.5 ${
          cadStyle ? 'rounded-t-[2px]' : 'rounded-t-xl'
        } ${style.headerBg}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <AVDeviceIcon
            typeId={node.typeId}
            name={node.name}
            category={node.category}
            size="sm"
          />
          {editingLabel ? (
            <input
              autoFocus
              type="text"
              value={draftLabel}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitLabel}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitLabel();
                if (e.key === 'Escape') setEditingLabel(false);
              }}
              className="w-full min-w-0 px-1 py-0.5 rounded bg-slate-950 border border-cyan-400 text-[11px] font-bold font-mono text-white focus:outline-none nodrag"
            />
          ) : (
            <span
              onDoubleClick={(e) => {
                e.stopPropagation();
                setDraftLabel(node.label);
                setEditingLabel(true);
              }}
              className="text-[11px] font-bold text-white truncate font-mono cursor-text hover:underline decoration-dotted"
              title={isZh ? '雙擊直接改設備 Tag 名' : 'Double-click to rename tag inline'}
            >
              {node.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {node.hasIpConflict && (
            <span title="IP Conflict" className="text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
          )}
          {node.ru > 0 && (
            <span className="px-1 py-0.5 rounded bg-slate-950/80 text-[9px] font-mono text-slate-300 border border-slate-700/70">
              {node.ru}U
            </span>
          )}
          {node.poeWatts > 0 && (
            <span className="px-1 py-0.5 rounded bg-amber-500/20 text-[9px] font-mono text-amber-300 border border-amber-500/30">
              {node.poeWatts}W
            </span>
          )}
        </div>
      </div>

      {/* Model Name & IP sub-bar */}
      <div className="px-2.5 py-1 border-b border-slate-800/70 bg-slate-950/60 flex items-center justify-between gap-1">
        <span className="text-[10px] text-slate-400 truncate" title={node.name}>
          {node.name}
        </span>
        {node.ip && (
          <span
            className={`text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
              node.hasIpConflict
                ? 'bg-rose-500 text-white font-bold'
                : 'bg-slate-800 text-cyan-300'
            }`}
          >
            {node.ip}
          </span>
        )}
      </div>

      {/* Ports Grid */}
      <div className="py-1.5 px-1 space-y-1">
        {Array.from({ length: maxPorts }).map((_, idx) => {
          const inp = node.inputs[idx];
          const out = node.outputs[idx];
          const inSpec = inp ? SIGNAL_TYPES[inp.type] || SIGNAL_TYPES.LAN : null;
          const outSpec = out ? SIGNAL_TYPES[out.type] || SIGNAL_TYPES.LAN : null;

          const inCompatible =
            inp && isWiringOtherNode && connectingSignal
              ? areSignalTypesCompatible(connectingSignal, inp.type)
              : null;
          const isActiveSource =
            out && connectingFromNodeId === node.id && connectingFromPortId === out.id;

          return (
            <div key={idx} className="relative flex items-center justify-between min-h-[20px] gap-2">
              {/* Left Input Port */}
              <div
                onClick={(e) => {
                  if (!inp) return;
                  if (isWiringOtherNode) {
                    e.stopPropagation();
                    onPortClick(node.id, inp.id, 'inputs', inp.type);
                  }
                }}
                className={`relative flex items-center min-w-0 flex-1 pl-2 rounded transition ${
                  inCompatible === true
                    ? 'cursor-pointer bg-emerald-500/15 ring-1 ring-emerald-400/50'
                    : inCompatible === false
                      ? 'opacity-30'
                      : ''
                }`}
              >
                {inp && inSpec && (
                  <>
                    <Handle
                      type="target"
                      position={Position.Left}
                      id={inp.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPortClick(node.id, inp.id, 'inputs', inp.type);
                      }}
                      className={
                        inCompatible === true
                          ? 'port-compatible-glow'
                          : inCompatible === false
                            ? 'port-incompatible-dim'
                            : ''
                      }
                      style={{
                        backgroundColor: inSpec.color,
                        left: -7,
                      }}
                    />
                    <span
                      className="text-[9px] font-mono px-1 rounded mr-1 shrink-0"
                      style={{
                        backgroundColor: `${inSpec.color}22`,
                        color: inSpec.color,
                      }}
                    >
                      {inSpec.shortLabel}
                    </span>
                    <span className="text-[10px] text-slate-300 truncate" title={inp.name}>
                      {inp.name}
                    </span>
                  </>
                )}
              </div>

              {/* Right Output Port */}
              <div
                onClick={(e) => {
                  if (!out) return;
                  e.stopPropagation();
                  onPortClick(node.id, out.id, 'outputs', out.type);
                }}
                className={`relative flex items-center justify-end min-w-0 flex-1 pr-2 rounded cursor-pointer transition ${
                  isActiveSource
                    ? 'bg-cyan-500/20 ring-1 ring-cyan-400'
                    : 'hover:bg-slate-800/60'
                }`}
                title={out ? `Drag or click "${out.name}" to wire` : undefined}
              >
                {out && outSpec && (
                  <>
                    <span className="text-[10px] text-slate-300 truncate text-right" title={out.name}>
                      {out.name}
                    </span>
                    <span
                      className="text-[9px] font-mono px-1 rounded ml-1 shrink-0"
                      style={{
                        backgroundColor: `${outSpec.color}22`,
                        color: outSpec.color,
                      }}
                    >
                      {outSpec.shortLabel}
                    </span>
                    <Handle
                      type="source"
                      position={Position.Right}
                      id={out.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPortClick(node.id, out.id, 'outputs', out.type);
                      }}
                      className={isActiveSource ? 'port-compatible-glow' : ''}
                      style={{
                        backgroundColor: outSpec.color,
                        right: -7,
                      }}
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </>
  );
});

AVEquipmentNode.displayName = 'AVEquipmentNode';
