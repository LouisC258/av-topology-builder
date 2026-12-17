import { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Network,
  Terminal,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { buildIpMatrix, generateSwitchCli } from '../../engine/specEngine';
import { useAVStore } from '../../store/useAVStore';

export function CliDiagnosticsView() {
  const {
    project,
    catalog,
    warnings,
    cliVendor,
    setCliVendor,
    applyValidationFix,
    focusItem,
    showToast,
  } = useAVStore();

  const activeRoom = useMemo(
    () => project.rooms.find((r) => r.id === project.activeRoomId) || project.rooms[0],
    [project.rooms, project.activeRoomId]
  );

  const cliText = useMemo(
    () => (activeRoom ? generateSwitchCli(project, activeRoom, cliVendor) : ''),
    [project, activeRoom, cliVendor]
  );

  const ipRows = useMemo(
    () => buildIpMatrix(project, catalog, 'as_built', 'all'),
    [project, catalog]
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(cliText);
    showToast('Copied Switch CLI script to clipboard!');
  };

  const handleDownload = () => {
    const blob = new Blob([cliText], { type: 'text/plain;charset=utf-8' });
    saveAs(blob, `${project.metadata.dwg}_${activeRoom?.code || 'RM'}_${cliVendor}_switch_cli.txt`);
  };

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-950">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Switch CLI Script */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Auto Switch CLI — {activeRoom?.code}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
                <button
                  onClick={() => setCliVendor('netgear')}
                  className={`px-2 py-1 rounded font-semibold ${
                    cliVendor === 'netgear'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Netgear M4250/M4350
                </button>
                <button
                  onClick={() => setCliVendor('cisco')}
                  className={`px-2 py-1 rounded font-semibold ${
                    cliVendor === 'cisco'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Cisco IOS-XE
                </button>
              </div>
              <button
                onClick={handleCopy}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
              <button
                onClick={handleDownload}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> .TXT
              </button>
            </div>
          </div>
          <pre className="p-4 text-[11px] font-mono text-emerald-300 bg-slate-950/80 overflow-x-auto flex-1 leading-relaxed">
            {cliText}
          </pre>
        </div>

        {/* Right 5 cols: Full Diagnostics & IP Matrix */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Project-Wide Engineering Diagnostics
              </span>
              <span className="text-xs font-mono text-rose-400 font-bold">
                {warnings.length} alert(s)
              </span>
            </div>
            {warnings.length === 0 ? (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All rooms passed engineering rule checks (IP, Ports, Distance, Ground Loop, PoE, Thermal).</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {warnings.map((w) => (
                  <div
                    key={w.id}
                    onClick={() => {
                      if (w.selectKind && w.selectId) {
                        focusItem(w.selectKind, w.selectId, w.roomId);
                      }
                    }}
                    className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-2 cursor-pointer transition ${
                      w.level === 'error'
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-200 hover:bg-rose-950/60'
                        : 'bg-amber-950/40 border-amber-500/40 text-amber-200 hover:bg-amber-950/60'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {w.level === 'error' ? (
                        <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-bold">
                          [{w.roomName}] {w.title}
                        </div>
                        <div className="text-[11px] opacity-90 mt-0.5">{w.desc}</div>
                      </div>
                    </div>
                    {w.fixType && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          applyValidationFix(w);
                        }}
                        className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold shrink-0"
                      >
                        Fix
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Network className="w-3.5 h-3.5 text-cyan-400" />
                <span>Master IP Directory ({ipRows.length})</span>
              </span>
            </div>
            <div className="divide-y divide-slate-800/70 max-h-80 overflow-y-auto font-mono text-[11px]">
              {ipRows.map((r, i) => (
                <div
                  key={`${r.roomCode}_${r.tag}_${i}`}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="text-white font-bold truncate">
                      <span className="text-slate-500 mr-1.5">[{r.roomCode}]</span>
                      {r.tag}
                    </div>
                    <div className="text-[10px] text-slate-400 font-sans truncate">
                      {r.vlan} • {r.displayModel}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded shrink-0 ${
                      r.hasConflict
                        ? 'bg-rose-500 text-white font-bold'
                        : 'bg-slate-950 text-cyan-300 border border-slate-800'
                    }`}
                  >
                    {r.ip}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
