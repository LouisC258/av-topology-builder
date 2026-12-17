import { useMemo } from 'react';
import { Calculator, Coins, Download, Flame, Layers, Server, Zap } from 'lucide-react';
import { calculateProjectBudget, formatHKD } from '../../engine/budget';
import { useAVStore } from '../../store/useAVStore';

interface BudgetPlanViewProps {
  onExportXlsx: () => void;
}

export function BudgetPlanView({ onExportXlsx }: BudgetPlanViewProps) {
  const { project, updateBudgetConfig } = useAVStore();
  const rollup = useMemo(() => calculateProjectBudget(project), [project]);
  const cfg = project.budgetConfig;
  const t = rollup.totals;

  const costSegments = [
    { label: 'AV Equipment Supply', value: t.equipmentSubtotal, color: 'bg-blue-500' },
    { label: 'Cabling & Containment', value: t.cablingCost + t.containmentCost, color: 'bg-cyan-500' },
    { label: 'Installation Labour', value: t.installLabourCost, color: 'bg-indigo-500' },
    { label: 'Programming, DSP & T&C', value: t.programmingCost, color: 'bg-purple-500' },
    { label: 'PM & Shop Drawings', value: t.pmCost, color: 'bg-amber-500' },
    { label: 'Contingency Reserve', value: t.contingencyCost, color: 'bg-rose-500' },
    { label: 'Maintenance / Warranty', value: t.warrantyCost, color: 'bg-emerald-500' },
  ];

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-400" />
              <span>University AV Tender Budget Plan & Cost Summary (HKD)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Master multi-room financial rollup covering hardware, LSZH cabling, containment, installation labour, programming/T&C, PM, contingency & maintenance.
            </p>
          </div>
          <button
            onClick={onExportXlsx}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Formula Excel Budget (.XLSX)</span>
          </button>
        </div>

        {/* Hero KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-gradient-to-br from-emerald-950/80 to-slate-900 border border-emerald-500/40 rounded-xl p-4">
            <div className="text-[11px] text-emerald-300 font-semibold">
              Master Project Grand Total (HKD)
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-1">
              {formatHKD(t.grandTotal)}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Across {project.rooms.length} room(s) • {t.nodeCount} units
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] text-slate-400 font-semibold">
              Direct Works Subtotal (Excl. Contingency)
            </div>
            <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
              {formatHKD(t.directSubtotal)}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Hardware: {formatHKD(t.equipmentSubtotal)} ({t.grandTotal ? Math.round((t.equipmentSubtotal / t.grandTotal) * 100) : 0}%)
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" /> Power & Cooling Load
            </div>
            <div className="text-xl font-bold font-mono text-amber-300 mt-1">
              {t.totalWatts.toLocaleString()} W
            </div>
            <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
              <Flame className="w-3 h-3 text-rose-400" />
              {t.totalBtu.toLocaleString()} BTU/hr • PoE: {t.totalPoeRequired}W
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
              <Server className="w-3.5 h-3.5 text-blue-400" /> Infrastructure Footprint
            </div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              {t.totalRU} RU • {t.totalCableMeters}m
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              {t.cableCount} cable runs • {t.totalBandwidthGbps} Gbps AVoIP
            </div>
          </div>
        </div>

        {/* Visual Cost Breakdown Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            Budget Cost Allocation Breakdown
          </div>
          <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-800">
            {costSegments.map((seg) => {
              const pct = t.grandTotal > 0 ? (seg.value / t.grandTotal) * 100 : 0;
              return (
                <div
                  key={seg.label}
                  className={`${seg.color} h-full transition-all`}
                  style={{ width: `${pct}%` }}
                  title={`${seg.label}: ${formatHKD(seg.value)} (${pct.toFixed(1)}%)`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
            {costSegments.map((seg) => (
              <div key={seg.label} className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${seg.color}`} />
                  <span className="truncate">{seg.label}</span>
                </div>
                <div className="text-xs font-mono font-bold text-white mt-1">
                  {formatHKD(seg.value)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Configurable HKD Budget Factors */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-cyan-400" />
              <span>HK SI Cost Parameters</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Adjust percentage multipliers to match your University procurement / Estates budget model.
            </p>

            {[
              { key: 'cableRatePerMeter', label: 'Avg. Cabling Rate (HKD / meter)', suffix: 'HKD/m' },
              { key: 'containmentPct', label: 'Containment, Brackets & Sundries', suffix: '%' },
              { key: 'installLabourPct', label: 'Installation & Rack Dressing Labour', suffix: '%' },
              { key: 'programmingPct', label: 'Control GUI, DSP Tuning & T&C', suffix: '%' },
              { key: 'pmPct', label: 'Project Management & Shop Drawings', suffix: '%' },
              { key: 'contingencyPct', label: 'Tender Contingency Reserve', suffix: '%' },
              { key: 'warrantyPct', label: 'Extended / Post-DLP Maintenance Est.', suffix: '%' },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                <label className="text-slate-300">{item.label}</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={cfg[item.key as keyof typeof cfg]}
                    onChange={(e) =>
                      updateBudgetConfig({
                        [item.key]: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-20 text-right bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2 py-1 font-mono text-cyan-300 focus:outline-none"
                  />
                  <span className="text-[10px] font-mono text-slate-500 w-10">{item.suffix}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Room-by-Room Financial Matrix */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Room-by-Room Budget Rollup (HKD)</span>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/70 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Room</th>
                    <th className="px-3 py-2.5 text-right">Equipment</th>
                    <th className="px-3 py-2.5 text-right">Cabling & Cont.</th>
                    <th className="px-3 py-2.5 text-right">Labour / Prog / PM</th>
                    <th className="px-3 py-2.5 text-right">Contingency</th>
                    <th className="px-3 py-2.5 text-right">Maintenance</th>
                    <th className="px-3 py-2.5 text-right text-emerald-400">Room Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                  {rollup.rooms.map((r) => (
                    <tr key={r.roomId} className="hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-sans">
                        <div className="font-bold text-white">{r.roomCode}</div>
                        <div className="text-[10px] text-slate-400">{r.roomName}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-200">
                        {formatHKD(r.equipmentSubtotal)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300">
                        {formatHKD(r.cablingCost + r.containmentCost)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300">
                        {formatHKD(r.installLabourCost + r.programmingCost + r.pmCost)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-amber-300">
                        {formatHKD(r.contingencyCost)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300">
                        {formatHKD(r.warrantyCost)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-emerald-400">
                        {formatHKD(r.grandTotal)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-950 font-bold border-t-2 border-slate-700">
                    <td className="px-3 py-3 font-sans text-white">GRAND TOTAL (HKD)</td>
                    <td className="px-3 py-3 text-right text-white">
                      {formatHKD(t.equipmentSubtotal)}
                    </td>
                    <td className="px-3 py-3 text-right text-white">
                      {formatHKD(t.cablingCost + t.containmentCost)}
                    </td>
                    <td className="px-3 py-3 text-right text-white">
                      {formatHKD(t.installLabourCost + t.programmingCost + t.pmCost)}
                    </td>
                    <td className="px-3 py-3 text-right text-amber-300">
                      {formatHKD(t.contingencyCost)}
                    </td>
                    <td className="px-3 py-3 text-right text-white">
                      {formatHKD(t.warrantyCost)}
                    </td>
                    <td className="px-3 py-3 text-right text-emerald-400 text-sm">
                      {formatHKD(t.grandTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
