import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  EyeOff,
  Flame,
  Plus,
  Server,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { buildDynamicGenericSpecForNode } from '../../data/catalog';
import { useAVStore } from '../../store/useAVStore';
import { AVDeviceIcon } from '../icons/AVDeviceIcon';

interface RackElevationViewProps {
  onExportRackSvg: () => void;
}

const RACKS = [
  { id: 'RACK_1', short: 'Rack 1', label: 'Rack 1 — Main AV Rack (42U)', maxU: 42 },
  { id: 'RACK_2', short: 'Rack 2', label: 'Rack 2 — Lectern / Sub Rack (22U)', maxU: 22 },
  { id: 'RACK_3', short: 'Rack 3', label: 'Rack 3 — Auxiliary Rack (12U)', maxU: 12 },
];

const QUICK_ACCESSORIES = [
  { typeId: 'acc_pdu', label: '1U PDU' },
  { typeId: 'acc_patch', label: '1U Patch Panel' },
  { typeId: 'acc_brush', label: '1U Brush Panel' },
  { typeId: 'acc_shelf', label: '1U Shelf' },
  { typeId: 'acc_drawer', label: '2U Drawer' },
  { typeId: 'ups_3000va_online', label: '2U Online UPS' },
];

export function RackElevationView({ onExportRackSvg }: RackElevationViewProps) {
  const {
    project,
    catalog,
    uiLang,
    activeRackId,
    rackBrandNeutral,
    setActiveRackId,
    toggleRackBrandNeutral,
    smartSortRack,
    moveRackNode,
    updateNode,
    deleteNode,
    addNodeFromCatalog,
    showToast,
  } = useAVStore();

  const isZh = uiLang === 'zh';
  const [selectedCatalogId, setSelectedCatalogId] = useState('netgear_m4250_10');

  const activeRoom = useMemo(
    () => project.rooms.find((r) => r.id === project.activeRoomId) || project.rooms[0],
    [project.rooms, project.activeRoomId]
  );

  const catalogMap = useMemo(
    () => new Map(catalog.map((c) => [c.typeId, c])),
    [catalog]
  );

  const rackUsageById = useMemo(() => {
    const map: Record<string, number> = { RACK_1: 0, RACK_2: 0, RACK_3: 0 };
    (activeRoom?.nodes || []).forEach((n) => {
      if (n.ru > 0 && n.rackId && n.rackId !== 'UNMOUNTED') {
        map[n.rackId] = (map[n.rackId] || 0) + n.ru;
      }
    });
    return map;
  }, [activeRoom]);

  const rackNodes = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.nodes
      .filter((n) => n.ru > 0 && (n.rackId || 'RACK_1') === activeRackId)
      .sort((a, b) => (a.rackOrder || 0) - (b.rackOrder || 0));
  }, [activeRoom, activeRackId]);

  const otherRackNodes = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.nodes.filter(
      (n) => n.ru > 0 && n.rackId && n.rackId !== 'UNMOUNTED' && n.rackId !== activeRackId
    );
  }, [activeRoom, activeRackId]);

  const unmountedNodes = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.nodes.filter((n) => n.ru === 0 || n.rackId === 'UNMOUNTED');
  }, [activeRoom]);

  const activeRackDef = RACKS.find((r) => r.id === activeRackId) || RACKS[0];
  const usedU = rackNodes.reduce((s, n) => s + (n.ru || 1), 0);
  const rackWatts = rackNodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
  const rackBtu = Math.round(rackWatts * 3.412);
  const rackAmps = (rackWatts / 220).toFixed(1);

  const handleAddToActiveRack = (typeId: string) => {
    addNodeFromCatalog(typeId, undefined, undefined, activeRackId);
    showToast(
      isZh
        ? `已新增設備並安裝至 ${activeRackDef.short}`
        : `Added equipment directly into ${activeRackDef.short}`
    );
  };

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>19-Inch EIA-310 Rack Elevation — {activeRoom?.code} {activeRoom?.name}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isZh
                ? '支援多機櫃（Rack 1 / 2 / 3）直接新增設備、跨機櫃調配、調整 U 數、散熱 BTU/hr 計算及無品牌匯出。'
                : 'Multi-rack organizer (Rack 1/2/3) with direct add, cross-rack transfer, RU sizing, BTU/hr telemetry & brand-neutral SVG export.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={smartSortRack}
              className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-500 border border-indigo-500/40 text-xs font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isZh ? '智能排序 (散熱/重量)' : 'Smart Sort (Thermal/Weight)'}</span>
            </button>
            <button
              onClick={toggleRackBrandNeutral}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition ${
                rackBrandNeutral
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{rackBrandNeutral ? 'Brand-Neutral ON' : 'Brand-Neutral OFF'}</span>
            </button>
            <button
              onClick={onExportRackSvg}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow"
            >
              Export Vector Rack (.SVG)
            </button>
          </div>
        </div>

        {/* Main 2-Col Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 8 cols: Visual 19" Cabinet */}
          <div className="lg:col-span-8 space-y-3">
            {/* Rack Tabs with live RU occupancy badges */}
            <div className="flex flex-wrap items-center gap-2">
              {RACKS.map((r) => {
                const u = rackUsageById[r.id] || 0;
                const active = activeRackId === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => setActiveRackId(r.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-2 transition ${
                      active
                        ? 'bg-blue-600 border-blue-500 text-white shadow'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{r.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                        active
                          ? 'bg-white/20 text-white'
                          : u > 0
                            ? 'bg-cyan-500/20 text-cyan-400'
                            : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {u}U
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Cabinet Telemetry Strip */}
            <div className="grid grid-cols-4 gap-2">
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">Rack Occupancy</div>
                <div className="text-sm font-bold font-mono text-white">
                  {usedU}U / {activeRackDef.maxU}U
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" /> Power Load
                </div>
                <div className="text-sm font-bold font-mono text-amber-500">
                  {rackWatts}W ({rackAmps}A)
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-rose-400" /> Thermal Load
                </div>
                <div className="text-sm font-bold font-mono text-rose-400">
                  {rackBtu.toLocaleString()} BTU/hr
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">Spare Space</div>
                <div className="text-sm font-bold font-mono text-emerald-400">
                  {Math.max(0, activeRackDef.maxU - usedU)}U Free
                </div>
              </div>
            </div>

            {/* 19-Inch Visual Cabinet Frame */}
            <div className="bg-slate-900 border-4 border-slate-700 rounded-2xl p-4 shadow-2xl">
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800 text-[11px] font-mono text-slate-400">
                <span>EIA-310 19&quot; FRONT ELEVATION — {activeRackDef.label}</span>
                <span>{usedU}U POPULATED</span>
              </div>

              {rackNodes.length === 0 ? (
                <div className="py-14 text-center text-slate-500 text-xs border border-dashed border-slate-700 rounded-xl space-y-2">
                  <div className="font-semibold text-slate-400">
                    {isZh
                      ? `${activeRackDef.short} 目前未安裝任何機櫃設備`
                      : `No rackmount units assigned to ${activeRackDef.label}`}
                  </div>
                  <div className="text-[11px]">
                    {isZh
                      ? `喺右邊面板可以直接「新增機櫃配件／設備入 ${activeRackDef.short}」，或者將 Rack 1 / 0U 設備一鍵調入嚟！`
                      : `Use the right panel to add equipment directly into ${activeRackDef.short}, or move devices from other racks / 0U pool.`}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {(() => {
                    let currentU = activeRackDef.maxU;
                    return rackNodes.map((n, idx) => {
                      const topU = currentU;
                      const bottomU = Math.max(1, currentU - n.ru + 1);
                      currentU -= n.ru;
                      const generic = buildDynamicGenericSpecForNode(n, catalogMap).genericTitle;
                      const title = rackBrandNeutral ? generic : n.name;
                      const heightClass =
                        n.ru >= 3 ? 'min-h-[84px]' : n.ru === 2 ? 'min-h-[64px]' : 'min-h-[48px]';

                      return (
                        <div
                          key={n.id}
                          className={`group flex items-stretch rounded-lg border overflow-hidden transition ${heightClass} ${
                            n.isUps
                              ? 'bg-cyan-950/40 border-cyan-500/40'
                              : n.isSwitch
                                ? 'bg-blue-950/40 border-blue-500/40'
                                : n.isRackAcc
                                  ? 'bg-slate-800/60 border-slate-700'
                                  : 'bg-slate-950 border-slate-700/80'
                          }`}
                        >
                          {/* U-Position Rail */}
                          <div className="w-12 bg-slate-900/90 border-r border-slate-800 flex flex-col items-center justify-center text-[10px] font-mono text-slate-400 shrink-0">
                            <span>U{topU}</span>
                            {n.ru > 1 && <span className="text-[9px] text-slate-500">-U{bottomU}</span>}
                          </div>

                          {/* Faceplate Graphic & Controls */}
                          <div className="flex-1 px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AVDeviceIcon
                                typeId={n.typeId}
                                name={n.name}
                                category={n.category}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold font-mono text-white truncate">
                                    {n.label}
                                  </span>
                                  {n.ip && (
                                    <span className="text-[10px] font-mono text-cyan-400 hidden sm:inline">
                                      {n.ip}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {title}
                                </div>
                              </div>
                            </div>

                            {/* Inline Controls: Rack Switcher + RU + Up/Down + Unmount + Delete */}
                            <div className="flex items-center gap-1 shrink-0">
                              {/* Direct Rack Reassignment Dropdown */}
                              <select
                                value={n.rackId}
                                onChange={(e) => {
                                  const targetRack = e.target.value;
                                  updateNode(n.id, {
                                    rackId: targetRack,
                                    ru: targetRack === 'UNMOUNTED' ? 0 : Math.max(1, n.ru),
                                  });
                                }}
                                className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px] font-mono text-cyan-400"
                                title={isZh ? '調配至其他機櫃或拆落 0U' : 'Move to another rack or 0U'}
                              >
                                <option value="RACK_1">R1</option>
                                <option value="RACK_2">R2</option>
                                <option value="RACK_3">R3</option>
                                <option value="UNMOUNTED">0U</option>
                              </select>

                              {/* Inline RU Size Picker */}
                              <select
                                value={n.ru}
                                onChange={(e) =>
                                  updateNode(n.id, { ru: Math.max(1, Number(e.target.value) || 1) })
                                }
                                className="bg-slate-900 border border-slate-700 rounded px-1 py-1 text-[10px] font-mono text-slate-300"
                                title="Change Rack Units (RU)"
                              >
                                {[1, 2, 3, 4, 6].map((u) => (
                                  <option key={u} value={u}>
                                    {u}U
                                  </option>
                                ))}
                              </select>

                              <button
                                onClick={() => moveRackNode(n.id, -1)}
                                disabled={idx === 0}
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => moveRackNode(n.id, 1)}
                                disabled={idx === rackNodes.length - 1}
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => updateNode(n.id, { rackId: 'UNMOUNTED', ru: 0 })}
                                className="px-1.5 py-1 rounded bg-slate-800 hover:bg-amber-500/20 text-[10px] text-slate-300 hover:text-amber-400"
                                title={isZh ? '從機櫃拆出 (變回 0U，保留喺畫布)' : 'Unmount to 0U (keeps on topology)'}
                              >
                                {isZh ? '拆出' : '0U'}
                              </button>
                              <button
                                onClick={() => deleteNode(n.id)}
                                className="p-1 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                                title={isZh ? '徹底刪除設備' : 'Delete equipment'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 cols: Add into Active Rack + Move from Other Racks + 0U Pool */}
          <div className="lg:col-span-4 space-y-4">
            {/* 1. Direct Add into Active Rack */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
                <span>
                  {isZh ? `直接加入設備至 ${activeRackDef.short}` : `Add Directly to ${activeRackDef.short}`}
                </span>
                <span className="text-[10px] font-mono text-cyan-400">{activeRackDef.short}</span>
              </div>

              {/* Pick ANY model from 104-item Catalog */}
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedCatalogId}
                  onChange={(e) => setSelectedCatalogId(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-200"
                >
                  {catalog.map((c) => (
                    <option key={c.typeId} value={c.typeId}>
                      [{c.ru || 1}U] {c.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleAddToActiveRack(selectedCatalogId)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isZh ? '加入' : 'Add'}</span>
                </button>
              </div>

              {/* Quick Accessories directly into activeRackId */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {QUICK_ACCESSORIES.map((acc) => (
                  <button
                    key={acc.typeId}
                    onClick={() => handleAddToActiveRack(acc.typeId)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-[11px] text-slate-200 font-medium text-left flex items-center gap-1.5"
                  >
                    <Plus className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate">{acc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Pull / Move from Other Racks */}
            {otherRackNodes.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-400" />
                  <span>
                    {isZh
                      ? `從其他機櫃調入 ${activeRackDef.short} (${otherRackNodes.length})`
                      : `Move From Other Racks (${otherRackNodes.length})`}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {otherRackNodes.map((n) => (
                    <div
                      key={n.id}
                      className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold text-slate-200 truncate">
                          <span className="text-[10px] text-indigo-400 mr-1.5">
                            [{n.rackId.replace('RACK_', 'R')}]
                          </span>
                          {n.label} ({n.ru}U)
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{n.name}</div>
                      </div>
                      <button
                        onClick={() => updateNode(n.id, { rackId: activeRackId })}
                        className="px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 text-[10px] font-semibold shrink-0"
                      >
                        {isZh ? `調入 ${activeRackDef.short}` : `→ ${activeRackDef.short}`}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. 0U / Field-Mounted Devices */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                {isZh
                  ? `0U / 場地外置設備 (${unmountedNodes.length})`
                  : `0U / Field-Mounted Devices (${unmountedNodes.length})`}
              </div>
              <p className="text-[11px] text-slate-400">
                {isZh
                  ? `點擊「上架 ${activeRackDef.short}」即可將外置設備放落 ${activeRackDef.short} 嘅 1U 層板。`
                  : `Click to mount field equipment onto a 1U shelf inside ${activeRackDef.short}.`}
              </p>
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {unmountedNodes.map((n) => (
                  <div
                    key={n.id}
                    className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-bold text-slate-200 truncate">
                        {n.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{n.name}</div>
                    </div>
                    <button
                      onClick={() => updateNode(n.id, { rackId: activeRackId, ru: 1 })}
                      className="px-2 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-[10px] font-semibold shrink-0"
                    >
                      {isZh ? `上架 ${activeRackDef.short}` : `Mount → ${activeRackDef.short}`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
