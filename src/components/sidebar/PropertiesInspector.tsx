import { useMemo } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Copy,
  Gauge,
  Plus,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import { SIGNAL_TYPE_LIST } from '../../data/signals';
import { buildDynamicGenericSpecForNode } from '../../data/catalog';
import { calculateRoomBudget, formatHKD } from '../../engine/budget';
import { getUiText } from '../../i18n/ui';
import { useAVStore } from '../../store/useAVStore';
import type { EquipmentCategory, SignalType } from '../../types/av';

export function PropertiesInspector() {
  const {
    project,
    catalog,
    warnings,
    selectedItem,
    uiLang,
    rightSidebarWidth,
    setRightSidebarWidth,
    toggleRightSidebar,
    focusItem,
    updateNode,
    cloneNode,
    deleteNode,
    addPortToNode,
    updateNodePort,
    removeNodePort,
    saveNodeToCatalog,
    setTracedNode,
    updateCable,
    deleteCable,
    updateZone,
    deleteZone,
    updateRoom,
    applyValidationFix,
  } = useAVStore();

  const t = getUiText(uiLang);
  const isZh = uiLang === 'zh';

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = rightSidebarWidth;
    const onMove = (ev: MouseEvent) => setRightSidebarWidth(startW - (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const activeRoom = useMemo(
    () => project.rooms.find((r) => r.id === project.activeRoomId) || project.rooms[0],
    [project.rooms, project.activeRoomId]
  );

  const catalogMap = useMemo(
    () => new Map(catalog.map((c) => [c.typeId, c])),
    [catalog]
  );

  const roomStats = useMemo(
    () => (activeRoom ? calculateRoomBudget(activeRoom, project.budgetConfig) : null),
    [activeRoom, project.budgetConfig]
  );

  const roomWarnings = useMemo(
    () =>
      warnings.filter(
        (w) => w.roomId === activeRoom?.id || w.roomName === 'Project-Wide'
      ),
    [warnings, activeRoom?.id]
  );

  const selectedNode =
    selectedItem?.kind === 'node'
      ? activeRoom?.nodes.find((n) => n.id === selectedItem.id)
      : undefined;
  const selectedCable =
    selectedItem?.kind === 'cable'
      ? activeRoom?.cables.find((c) => c.id === selectedItem.id)
      : undefined;
  const selectedZone =
    selectedItem?.kind === 'zone'
      ? activeRoom?.zones.find((z) => z.id === selectedItem.id)
      : undefined;

  const autoSpecPreview = useMemo(
    () => (selectedNode ? buildDynamicGenericSpecForNode(selectedNode, catalogMap) : null),
    [selectedNode, catalogMap]
  );

  const poePct =
    roomStats && roomStats.totalPoeBudget > 0
      ? Math.min(100, Math.round((roomStats.totalPoeRequired / roomStats.totalPoeBudget) * 100))
      : 0;

  const portPct =
    roomStats && roomStats.totalSwitchPorts > 0
      ? Math.min(100, Math.round((roomStats.usedSwitchPorts / roomStats.totalSwitchPorts) * 100))
      : 0;

  return (
    <aside
      style={{ width: rightSidebarWidth }}
      className="relative bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-20"
    >
      {/* Drag-to-resize left edge */}
      <div
        onMouseDown={startResize}
        className="absolute top-0 left-0 w-1.5 h-full cursor-col-resize hover:bg-cyan-500/40 transition z-30"
        title="Drag to resize inspector width"
      />
      {/* TOP HALF: Properties Inspector */}
      <div className="h-[56%] border-b border-slate-800 flex flex-col overflow-hidden">
        <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 truncate">
            <Sliders className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">{t.inspectorTitle}</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
              {selectedNode
                ? 'NODE'
                : selectedCable
                  ? 'CABLE'
                  : selectedZone
                    ? 'ZONE'
                    : 'ROOM'}
            </span>
            <button
              onClick={toggleRightSidebar}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title={`${t.hideInspector} (])`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 text-xs space-y-3">
          {/* NODE INSPECTOR */}
          {selectedNode && (
            <>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => cloneNode(selectedNode.id)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center justify-center gap-1"
                >
                  <Copy className="w-3 h-3" /> {isZh ? '複製' : 'Clone'}
                </button>
                <button
                  onClick={() => setTracedNode(selectedNode.id)}
                  className="flex-1 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-medium flex items-center justify-center gap-1"
                >
                  <Activity className="w-3 h-3" /> {isZh ? '追蹤' : 'Trace'}
                </button>
                <button
                  onClick={() => saveNodeToCatalog(selectedNode.id)}
                  className="p-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30"
                  title="Save edited device to Company Catalog"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => deleteNode(selectedNode.id)}
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                  title="Delete node"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '系統代號 (System Tag)' : 'System Tag / Label'}
                  </label>
                  <input
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) => updateNode(selectedNode.id, { label: e.target.value }, false)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Brand & Model Name (PM Draft / As-Built)
                  </label>
                  <input
                    type="text"
                    value={selectedNode.name}
                    onChange={(e) => updateNode(selectedNode.id, { name: e.target.value }, false)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                    <select
                      value={selectedNode.category}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          category: e.target.value as EquipmentCategory,
                        })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                    >
                      <option value="video">Video</option>
                      <option value="audio">Audio</option>
                      <option value="network">Network</option>
                      <option value="control">Control</option>
                      <option value="power">Power / UPS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isZh ? 'IP 地址' : 'IP Address'}
                    </label>
                    <input
                      type="text"
                      value={selectedNode.ip}
                      placeholder="10.10.30.x"
                      onChange={(e) => updateNode(selectedNode.id, { ip: e.target.value }, false)}
                      className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isZh ? '機身序號 (S/N)' : 'Serial No. (S/N)'}
                    </label>
                    <input
                      type="text"
                      value={selectedNode.serialNo || ''}
                      placeholder="S/N..."
                      onChange={(e) => updateNode(selectedNode.id, { serialNo: e.target.value }, false)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isZh ? 'MAC 地址' : 'MAC Address'}
                    </label>
                    <input
                      type="text"
                      value={selectedNode.macAddress || ''}
                      placeholder="AA:BB:CC:..."
                      onChange={(e) => updateNode(selectedNode.id, { macAddress: e.target.value }, false)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isZh ? '單價 (HKD)' : 'Unit Price (HKD)'}
                    </label>
                    <input
                      type="number"
                      value={selectedNode.price}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { price: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Power (W)</label>
                    <input
                      type="number"
                      value={selectedNode.powerWatts}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { powerWatts: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">PoE Draw (W)</label>
                    <input
                      type="number"
                      value={selectedNode.poeWatts}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { poeWatts: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-amber-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Rack Assignment</label>
                    <select
                      value={selectedNode.rackId}
                      onChange={(e) => {
                        const targetRack = e.target.value;
                        updateNode(selectedNode.id, {
                          rackId: targetRack,
                          ru:
                            targetRack === 'UNMOUNTED'
                              ? 0
                              : selectedNode.ru === 0
                                ? 1
                                : selectedNode.ru,
                        });
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                    >
                      <option value="RACK_1">Rack 1 (Main)</option>
                      <option value="RACK_2">Rack 2 (Lectern/Sub)</option>
                      <option value="RACK_3">Rack 3 (Aux)</option>
                      <option value="UNMOUNTED">0U / Wall / Ceiling</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Rack Height (RU)</label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={selectedNode.ru}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { ru: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-slate-100"
                    />
                  </div>
                </div>

                {selectedNode.isSwitch && (
                  <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-blue-950/30 border border-blue-500/30">
                    <div>
                      <label className="block text-[10px] text-blue-300 mb-1">Total Switch Ports</label>
                      <input
                        type="number"
                        value={selectedNode.totalPorts || 24}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { totalPorts: Number(e.target.value) || 24 })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-blue-300 mb-1">PoE Budget (W)</label>
                      <input
                        type="number"
                        value={selectedNode.poeBudget || 370}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { poeBudget: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}

                {/* Brand-Neutral Tender Spec Override */}
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-400">
                    Brand-Neutral Tender Title (Auto / Override)
                  </div>
                  <input
                    type="text"
                    value={selectedNode.customGenericSpec?.genericTitle ?? ''}
                    placeholder={autoSpecPreview?.genericTitle}
                    onChange={(e) =>
                      updateNode(
                        selectedNode.id,
                        {
                          customGenericSpec: {
                            ...selectedNode.customGenericSpec,
                            genericTitle: e.target.value || undefined,
                          },
                        },
                        false
                      )
                    }
                    className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded px-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                {/* Dynamic Ports Editor */}
                <div className="space-y-2 pt-1">
                  {(['inputs', 'outputs'] as const).map((dir) => (
                    <div key={dir} className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {dir === 'inputs' ? 'Input Ports' : 'Output Ports'} ({selectedNode[dir].length})
                        </span>
                        <button
                          onClick={() => addPortToNode(selectedNode.id, dir)}
                          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 font-semibold"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      </div>
                      <div className="space-y-1">
                        {selectedNode[dir].map((p) => (
                          <div key={p.id} className="flex items-center gap-1">
                            <input
                              type="text"
                              value={p.name}
                              onChange={(e) =>
                                updateNodePort(selectedNode.id, dir, p.id, {
                                  name: e.target.value,
                                })
                              }
                              className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 text-[10px] text-slate-200"
                            />
                            <select
                              value={p.type}
                              onChange={(e) =>
                                updateNodePort(selectedNode.id, dir, p.id, {
                                  type: e.target.value as SignalType,
                                })
                              }
                              className="bg-slate-900 border border-slate-800 rounded px-1 py-0.5 text-[10px] font-mono text-slate-300"
                            >
                              {SIGNAL_TYPE_LIST.map((st) => (
                                <option key={st.type} value={st.type}>
                                  {st.shortLabel}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => removeNodePort(selectedNode.id, dir, p.id)}
                              className="p-0.5 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* CABLE INSPECTOR */}
          {selectedCable && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-cyan-300 text-sm">
                  {selectedCable.label}
                </span>
                <button
                  onClick={() => deleteCable(selectedCable.id)}
                  className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete Cable
                </button>
              </div>
              <div className="text-[11px] text-slate-400 bg-slate-950 p-2 rounded-lg border border-slate-800">
                Routing: <span className="text-slate-200">{selectedCable.routingType}</span>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Signal Type</label>
                <select
                  value={selectedCable.type}
                  onChange={(e) =>
                    updateCable(selectedCable.id, { type: e.target.value as SignalType })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  {SIGNAL_TYPE_LIST.map((st) => (
                    <option key={st.type} value={st.type}>
                      {st.label} ({st.prefix})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Cable Length (m)</label>
                  <input
                    type="number"
                    min={1}
                    value={selectedCable.length}
                    onChange={(e) =>
                      updateCable(selectedCable.id, { length: Number(e.target.value) || 1 })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">VLAN / Note</label>
                  <input
                    type="text"
                    value={selectedCable.vlan}
                    onChange={(e) => updateCable(selectedCable.id, { vlan: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedCable.verified}
                  onChange={(e) =>
                    updateCable(selectedCable.id, { verified: e.target.checked })
                  }
                  className="rounded accent-emerald-500"
                />
                <span className="text-xs text-emerald-300 font-medium">
                  Commissioning Tested & Verified (T&C)
                </span>
              </label>
            </div>
          )}

          {/* ZONE INSPECTOR */}
          {selectedZone && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">
                  {isZh ? '分區框 (Location Zone)' : 'Location Zone'}
                </span>
                <button
                  onClick={() => deleteZone(selectedZone.id)}
                  className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> {isZh ? '刪除區域' : 'Delete Zone'}
                </button>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '區域名稱 (亦可於畫布雙擊標題改名)' : 'Zone Name (or double-click title on canvas)'}
                </label>
                <input
                  type="text"
                  value={selectedZone.name}
                  onChange={(e) => updateZone(selectedZone.id, { name: e.target.value }, false)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Width (px)</label>
                  <input
                    type="number"
                    min={240}
                    step={20}
                    value={selectedZone.width}
                    onChange={(e) =>
                      updateZone(selectedZone.id, { width: Math.max(240, Number(e.target.value) || 320) }, true)
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Height (px)</label>
                  <input
                    type="number"
                    min={180}
                    step={20}
                    value={selectedZone.height}
                    onChange={(e) =>
                      updateZone(selectedZone.id, { height: Math.max(180, Number(e.target.value) || 500) }, true)
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { label: '1 Col (320)', w: 320 },
                  { label: '2 Col (620)', w: 620 },
                  { label: 'Wide (900)', w: 900 },
                ].map((preset) => (
                  <button
                    key={preset.w}
                    onClick={() => updateZone(selectedZone.id, { width: preset.w }, true)}
                    className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-slate-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    updateZone(selectedZone.id, { height: selectedZone.height + 200 }, true)
                  }
                  className="flex-1 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold"
                >
                  +200px 拉長
                </button>
                <button
                  onClick={() =>
                    updateZone(selectedZone.id, { width: selectedZone.width + 200 }, true)
                  }
                  className="flex-1 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold"
                >
                  +200px 拉闊
                </button>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Zone Accent Color</label>
                <div className="flex items-center gap-2">
                  {['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#0ea5e9', '#ec4899'].map((col) => (
                    <button
                      key={col}
                      onClick={() => updateZone(selectedZone.id, { color: col }, true)}
                      className={`w-6 h-6 rounded-full border-2 ${
                        selectedZone.color === col ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* DEFAULT: ACTIVE ROOM INSPECTOR */}
          {!selectedNode && !selectedCable && !selectedZone && activeRoom && (
            <div className="space-y-2.5">
              <div className="text-[11px] text-slate-400">
                {isZh
                  ? '點選畫布上任何設備、連線或分區框即可編輯屬性，或直接修改下方目前房間資料。'
                  : 'Select any equipment node, cable, or zone on canvas to edit properties, or edit active room metadata below.'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '房號' : 'Room Code'}
                  </label>
                  <input
                    type="text"
                    value={activeRoom.code}
                    onChange={(e) => updateRoom(activeRoom.id, { code: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-cyan-300"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '房間名稱' : 'Room Name'}
                  </label>
                  <input
                    type="text"
                    value={activeRoom.name}
                    onChange={(e) => updateRoom(activeRoom.id, { name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Floor / Wing</label>
                  <input
                    type="text"
                    value={activeRoom.floor}
                    onChange={(e) => updateRoom(activeRoom.id, { floor: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Capacity (Pax)</label>
                  <input
                    type="number"
                    value={activeRoom.capacity}
                    onChange={(e) =>
                      updateRoom(activeRoom.id, { capacity: Number(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Room Functional Brief</label>
                <textarea
                  rows={3}
                  value={activeRoom.description}
                  onChange={(e) => updateRoom(activeRoom.id, { description: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM HALF: Live Engineering Telemetry & Auto-Fix Warnings */}
      <div className="h-[44%] flex flex-col overflow-hidden bg-slate-900/70">
        <div className="px-3.5 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.liveStatsTitle}</span>
          </span>
          <span className="text-[10px] font-mono text-emerald-400">
            T&C: {roomStats?.commissionedPct || 0}%
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {roomStats && (
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400 flex justify-between">
                  <span>{t.poeBudget}</span>
                  <Zap className="w-3 h-3 text-amber-400" />
                </div>
                <div className="text-xs font-bold font-mono mt-0.5 text-white">
                  {roomStats.totalPoeRequired}W / {roomStats.totalPoeBudget || 0}W
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      poePct > 95 ? 'bg-rose-500' : poePct > 80 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${poePct}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">{t.switchPorts}</div>
                <div className="text-xs font-bold font-mono mt-0.5 text-white">
                  {roomStats.usedSwitchPorts} / {roomStats.totalSwitchPorts || 0}
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${portPct}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">{t.rackThermal}</div>
                <div className="text-xs font-bold font-mono mt-0.5 text-cyan-300">
                  {roomStats.totalRU}U | {roomStats.totalWatts}W
                </div>
                <div className="text-[9px] text-slate-400 font-mono">
                  {roomStats.totalBtu.toLocaleString()} BTU/hr
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">{t.roomBudget}</div>
                <div className="text-xs font-bold font-mono mt-0.5 text-emerald-400 truncate">
                  {formatHKD(roomStats.grandTotal)}
                </div>
                <div className="text-[9px] text-slate-400 font-mono">
                  {roomStats.cableCount} cables ({roomStats.totalCableMeters}m)
                </div>
              </div>
            </div>
          )}

          {/* Warnings Feed */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400 mb-1.5">
              <span>{t.smartRulesTitle}</span>
              <span className={roomWarnings.length > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {roomWarnings.length} {t.alertsCount}
              </span>
            </div>
            {roomWarnings.length === 0 ? (
              <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-[11px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.allPassed}</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {roomWarnings.map((w) => (
                  <div
                    key={w.id}
                    onClick={() => {
                      if (w.selectKind && w.selectId) {
                        focusItem(w.selectKind, w.selectId);
                      }
                    }}
                    className={`p-2 rounded-lg border text-[11px] cursor-pointer transition ${
                      w.level === 'error'
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-200 hover:bg-rose-950/60'
                        : 'bg-amber-950/40 border-amber-500/40 text-amber-200 hover:bg-amber-950/60'
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      {w.level === 'error' ? (
                        <AlertOctagon className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold leading-snug">{w.title}</div>
                        <div className="text-[10px] opacity-85 mt-0.5 leading-snug">{w.desc}</div>
                        {w.fixType && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              applyValidationFix(w);
                            }}
                            className="mt-1.5 px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold"
                          >
                            {w.fixType === 'insert_di_box'
                              ? '⚡ 1-Click Insert DI Box'
                              : w.fixType === 'fix_hdmi_length'
                                ? 'Fix HDMI → 12m'
                                : '1-Click Auto-Assign IPs'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
