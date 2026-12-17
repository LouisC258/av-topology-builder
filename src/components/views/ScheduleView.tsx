import { useMemo } from 'react';
import {
  Cable,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Download,
  Layers,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  Table2,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { SIGNAL_TYPES } from '../../data/signals';
import { formatHKD } from '../../engine/budget';
import {
  generateAssetLabelCsv,
  generateCableLabelCsv,
  generateConsumablesBom,
} from '../../engine/engineeringExtras';
import { buildEquipmentSchedule, getScopeRooms } from '../../engine/specEngine';
import { useAVStore } from '../../store/useAVStore';

interface ScheduleViewProps {
  onExportXlsx: () => void;
}

export function ScheduleView({ onExportXlsx }: ScheduleViewProps) {
  const {
    project,
    catalog,
    tenderDocMode,
    docScope,
    uiLang,
    setDocScope,
    updateGroupPrice,
    adjustGroupQty,
    updateCable,
    updateNode,
    showToast,
  } = useAVStore();
  const isZh = uiLang === 'zh';

  const equipmentRows = useMemo(
    () => buildEquipmentSchedule(project, catalog, tenderDocMode, docScope),
    [project, catalog, tenderDocMode, docScope]
  );

  const scopeRooms = useMemo(
    () => getScopeRooms(project, docScope),
    [project, docScope]
  );

  const allCables = useMemo(() => {
    return scopeRooms.flatMap((room) =>
      room.cables.map((cab) => {
        const sNode = room.nodes.find((n) => n.id === cab.fromNode);
        const tNode = room.nodes.find((n) => n.id === cab.toNode);
        const sPort = sNode?.outputs.find((p) => p.id === cab.fromPort);
        const tPort = tNode?.inputs.find((p) => p.id === cab.toPort);
        return {
          roomId: room.id,
          roomCode: room.code,
          cab,
          fromText: `${sNode?.label || '?'} [${sPort?.name || cab.fromPort}]`,
          toText: `${tNode?.label || '?'} [${tPort?.name || cab.toPort}]`,
        };
      })
    );
  }, [scopeRooms]);

  const equipTotal = equipmentRows.reduce((s, r) => s + r.subtotal, 0);
  const totalMeters = allCables.reduce((s, c) => s + (c.cab.length || 0), 0);
  const consumables = useMemo(() => generateConsumablesBom(scopeRooms), [scopeRooms]);
  const allAssets = useMemo(
    () =>
      scopeRooms.flatMap((room) =>
        room.nodes.map((node) => ({ roomId: room.id, roomCode: room.code, node }))
      ),
    [scopeRooms]
  );
  const commissionedCount = allAssets.filter((a) => a.node.commissioned).length;
  const safeDwg = (project.metadata.dwg || 'AV-TENDER').replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleExportCableLabels = () => {
    const csv = generateCableLabelCsv(scopeRooms);
    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeDwg}_Cable_Labels_PTouch.csv`);
    showToast(
      isZh
        ? '已匯出 Brother P-Touch / Brady 線尾貼紙 CSV！'
        : 'Exported Brother P-Touch / Brady Cable Label CSV!'
    );
  };

  const handleExportAssetLabels = () => {
    const csv = generateAssetLabelCsv(scopeRooms);
    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeDwg}_Asset_TC_Registry.csv`);
    showToast(
      isZh
        ? '已匯出機身資產標籤與 T&C 驗收紀錄 CSV！'
        : 'Exported Asset Label & T&C Registry CSV!'
    );
  };

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Table2 className="w-4 h-4 text-cyan-400" />
              <span>Equipment Inventory (BOM) & Cable Pulling Schedule</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live-synced with topology. Edit HKD unit prices, cable lengths, VLANs, and T&C verification inline.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              <button
                onClick={() => setDocScope('all')}
                className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 ${
                  docScope === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>All Rooms ({project.rooms.length})</span>
              </button>
              <button
                onClick={() => setDocScope('active')}
                className={`px-2.5 py-1 rounded font-semibold ${
                  docScope === 'active' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Active Room Only
              </button>
            </div>
            <button
              onClick={handleExportCableLabels}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
              title="Export Brother P-Touch / Brady Cable Heat-Shrink Label CSV"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isZh ? '線標 CSV' : 'Cable Labels'}</span>
            </button>
            <button
              onClick={handleExportAssetLabels}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
              title="Export Asset Tag, Serial No., MAC & T&C Checklist CSV"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{isZh ? '資產 / T&C CSV' : 'Asset / T&C CSV'}</span>
            </button>
            <button
              onClick={onExportXlsx}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel (.XLSX)</span>
            </button>
          </div>
        </div>

        {/* BOM / Inventory Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              1. Equipment Inventory & Bill of Materials ({equipmentRows.length} line items)
            </span>
            <span className="text-xs font-mono font-bold text-emerald-400">
              Equipment Subtotal: {formatHKD(equipTotal)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Equipment Description</th>
                  <th className="px-3 py-2.5">Room / Zone</th>
                  <th className="px-3 py-2.5">System Tags</th>
                  <th className="px-3 py-2.5 text-center">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Rate (HKD)</th>
                  <th className="px-3 py-2.5 text-right">Amount (HKD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {equipmentRows.map((row) => (
                  <tr key={row.itemNo} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono text-slate-500">{row.itemNo}</td>
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-cyan-300">
                        {row.category}
                      </span>
                    </td>
                    <td className="px-3 py-2 max-w-md">
                      <div className="font-semibold text-slate-100">{row.displayTitle}</div>
                      {row.pmHint && (
                        <div className="text-[10px] text-amber-300 font-mono mt-0.5">
                          {row.pmHint}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {row.inputSummary} | {row.outputSummary}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-400">
                      <div>{row.rooms.join(', ')}</div>
                      <div className="text-[10px] text-slate-500">{row.zones.join(', ')}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-cyan-300 max-w-[180px] break-words">
                      {row.tags.join(', ')}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-bold text-white">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => adjustGroupQty(row.rawName, -1)}
                          className="p-0.5 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400"
                          title="Remove 1 unit"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center">{row.qty}</span>
                        <button
                          onClick={() => adjustGroupQty(row.rawName, 1)}
                          className="p-0.5 rounded bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400"
                          title="Add 1 unit"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateGroupPrice(row.rawName, Number(e.target.value) || 0)
                        }
                        className="w-24 text-right bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded px-2 py-1 font-mono text-emerald-300 focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400">
                      {formatHKD(row.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cable Pulling Schedule */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <Cable className="w-3.5 h-3.5 text-pink-400" />
              <span>2. Cable Pulling Schedule ({allCables.length} runs)</span>
            </span>
            <span className="text-xs font-mono text-cyan-300">
              Total Length: {totalMeters}m (Est. {formatHKD(totalMeters * project.budgetConfig.cableRatePerMeter)})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Room</th>
                  <th className="px-3 py-2">Cable ID</th>
                  <th className="px-3 py-2">Signal Type</th>
                  <th className="px-3 py-2">Source (From)</th>
                  <th className="px-3 py-2">Destination (To)</th>
                  <th className="px-3 py-2">Routing</th>
                  <th className="px-3 py-2 text-center">Length (m)</th>
                  <th className="px-3 py-2">VLAN / Note</th>
                  <th className="px-3 py-2 text-center">T&C</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                {allCables.map(({ roomId, roomCode, cab, fromText, toText }) => {
                  const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.LAN;
                  return (
                    <tr key={cab.id} className="hover:bg-slate-800/40">
                      <td className="px-3 py-2 text-slate-400">{roomCode}</td>
                      <td className="px-3 py-2 font-bold text-white">{cab.label}</td>
                      <td className="px-3 py-2">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                          style={{
                            backgroundColor: `${spec.color}22`,
                            color: spec.color,
                          }}
                        >
                          {spec.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-300">{fromText}</td>
                      <td className="px-3 py-2 text-slate-300">{toText}</td>
                      <td className="px-3 py-2 text-[10px] font-sans">
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            cab.isCrossZone
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {cab.isCrossZone ? 'Trunk' : 'Patch'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min={1}
                          value={cab.length}
                          onChange={(e) =>
                            updateCable(cab.id, { length: Number(e.target.value) || 1 }, roomId)
                          }
                          className="w-16 text-center bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={cab.vlan}
                          onChange={(e) => updateCable(cab.id, { vlan: e.target.value }, roomId)}
                          className="w-32 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-cyan-300"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          onClick={() => updateCable(cab.id, { verified: !cab.verified }, roomId)}
                          title="Toggle T&C verification"
                        >
                          {cab.verified ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-600 mx-auto" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Cable Reels, Connectors & Installation Consumables BOM */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <PackageCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {isZh
                  ? `3. 線材箱數、接頭及安裝輔料估算 (${consumables.items.length} 項)`
                  : `3. Cable Drums, Connectors & Consumables BOM (${consumables.items.length} items)`}
              </span>
            </span>
            <span className="text-xs font-mono font-bold text-amber-300">
              {isZh ? '輔料估算總額: ' : 'Consumables Est.: '}
              {formatHKD(consumables.totalHkd)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Consumable / Bulk Cable Item</th>
                  <th className="px-3 py-2">Engineering Specification</th>
                  <th className="px-3 py-2 text-center">Unit</th>
                  <th className="px-3 py-2 text-center">Est. Qty</th>
                  <th className="px-3 py-2 text-right">Unit Rate (HKD)</th>
                  <th className="px-3 py-2 text-right">Subtotal (HKD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {consumables.items.map((it) => (
                  <tr key={it.item} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-amber-300">
                        {it.category}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-100">{it.item}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-400">{it.spec}</td>
                    <td className="px-3 py-2 text-center font-mono text-slate-300">{it.unit}</td>
                    <td className="px-3 py-2 text-center font-mono font-bold text-cyan-300">
                      {it.qty}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-300">
                      {formatHKD(it.unitPriceHkd)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400">
                      {formatHKD(it.subtotalHkd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Site T&C Commissioning Checklist & Serial / MAC Registry */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {isZh
                  ? `4. 地盤 T&C 驗收打剔表 & 資產序號登記 (${commissionedCount}/${allAssets.length} 已驗收)`
                  : `4. Site T&C Commissioning Checklist & Serial/MAC Registry (${commissionedCount}/${allAssets.length} Pass)`}
              </span>
            </span>
            <span className="text-xs font-mono text-emerald-400 font-bold">
              {allAssets.length > 0 ? Math.round((commissionedCount / allAssets.length) * 100) : 0}% Complete
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Room</th>
                  <th className="px-3 py-2">Asset Tag</th>
                  <th className="px-3 py-2">Model</th>
                  <th className="px-3 py-2">IP Address</th>
                  <th className="px-3 py-2">Serial No. (S/N)</th>
                  <th className="px-3 py-2">MAC Address</th>
                  <th className="px-3 py-2 text-center">T&C Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                {allAssets.map(({ roomId, roomCode, node }) => (
                  <tr key={node.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 text-slate-400">{roomCode}</td>
                    <td className="px-3 py-2 font-bold text-white">{node.label}</td>
                    <td className="px-3 py-2 font-sans text-slate-300 max-w-xs truncate">
                      {node.name}
                    </td>
                    <td className="px-3 py-2 text-cyan-300">{node.ip || '—'}</td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        placeholder="Enter S/N..."
                        value={node.serialNo || ''}
                        onChange={(e) =>
                          updateNode(node.id, { serialNo: e.target.value }, false, roomId)
                        }
                        className="w-32 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-slate-200 focus:border-cyan-400 focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        placeholder="AA:BB:CC:DD:EE:FF"
                        value={node.macAddress || ''}
                        onChange={(e) =>
                          updateNode(node.id, { macAddress: e.target.value }, false, roomId)
                        }
                        className="w-36 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-slate-200 focus:border-cyan-400 focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          updateNode(node.id, { commissioned: !node.commissioned }, false, roomId)
                        }
                        title="Toggle Device T&C Pass"
                      >
                        {node.commissioned ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-600 mx-auto" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
