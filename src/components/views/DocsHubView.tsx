import { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckSquare,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  HardHat,
  Layers,
  Lock,
  Network,
  Radio,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { formatHKD } from '../../engine/budget';
import {
  computeRevisionDiff,
  generateControlLogicMatrix,
  generateItscMulticastCsv,
  generateMepCoordinationSchedule,
  generateMulticastItscMatrix,
} from '../../engine/engineeringExtras';
import {
  buildComplianceMatrix,
  buildEquipmentSchedule,
  buildIpMatrix,
  buildTenderMarkdown,
  buildUserGuideMarkdown,
  getScopeRooms,
} from '../../engine/specEngine';
import { useAVStore } from '../../store/useAVStore';
import type { DocSubTab, TenderDocMode } from '../../types/av';

interface DocsHubViewProps {
  onOpenAiCopilot: () => void;
}

const DOC_TABS: Array<{ id: DocSubTab; title: string; subtitle: string }> = [
  { id: 'tender', title: '1. Tender Spec', subtitle: 'Brand-Neutral Spec' },
  { id: 'compliance', title: '2. Compliance', subtitle: 'Mandatory Yes/No' },
  { id: 'pricelist', title: '3. Price List', subtitle: 'HKD Quantities' },
  { id: 'iptable', title: '4. IP / VLAN', subtitle: 'Endpoint Directory' },
  { id: 'userguide', title: '5. User O&M', subtitle: 'Ops Manual' },
  { id: 'itsc', title: '6. ITSC Multicast', subtitle: 'AVoIP & IGMP Table' },
  { id: 'control', title: '7. Control Logic', subtitle: 'Touch Panel UI Matrix' },
  { id: 'mep', title: '8. MEP / E&M', subtitle: '13A, Conduit & BTU' },
  { id: 'revisions', title: '9. Revision Diff', subtitle: 'VO & HKD Delta' },
];

export function DocsHubView({ onOpenAiCopilot }: DocsHubViewProps) {
  const {
    project,
    catalog,
    activeDocTab,
    tenderDocMode,
    docScope,
    cliVendor,
    setActiveDocTab,
    setTenderDocMode,
    setDocScope,
    updateMetadata,
    commitRevisionSnapshot,
    deleteRevisionSnapshot,
    showToast,
  } = useAVStore();

  const [busy, setBusy] = useState<string | null>(null);
  const [newRevLabel, setNewRevLabel] = useState(`Rev 1.${(project.revisions?.length || 0) + 1}`);
  const [newRevNote, setNewRevNote] = useState('Baseline locked before Estates review');
  const [selectedRevId, setSelectedRevId] = useState<string>('');

  const scopeRooms = useMemo(() => getScopeRooms(project, docScope), [project, docScope]);

  const equipRows = useMemo(
    () => buildEquipmentSchedule(project, catalog, tenderDocMode, docScope),
    [project, catalog, tenderDocMode, docScope]
  );

  const ipRows = useMemo(
    () => buildIpMatrix(project, catalog, tenderDocMode, docScope),
    [project, catalog, tenderDocMode, docScope]
  );

  const complianceRows = useMemo(
    () => buildComplianceMatrix(equipRows, tenderDocMode),
    [equipRows, tenderDocMode]
  );

  const itscRows = useMemo(
    () => generateMulticastItscMatrix(scopeRooms, catalog, tenderDocMode),
    [scopeRooms, catalog, tenderDocMode]
  );

  const controlPages = useMemo(
    () => generateControlLogicMatrix(scopeRooms, catalog, tenderDocMode),
    [scopeRooms, catalog, tenderDocMode]
  );

  const mepRows = useMemo(() => generateMepCoordinationSchedule(scopeRooms), [scopeRooms]);

  const revisions = project.revisions || [];
  const activeBaselineRev =
    revisions.find((r) => r.revId === selectedRevId) || revisions[0] || null;
  const revDiff = useMemo(
    () => (activeBaselineRev ? computeRevisionDiff(activeBaselineRev, project) : null),
    [activeBaselineRev, project]
  );

  const safeDwg = (project.metadata.dwg || 'AV-TENDER').replace(/[^a-zA-Z0-9_-]/g, '_');
  const modeTag =
    tenderDocMode === 'clean_tender'
      ? 'CLEAN_TENDER'
      : tenderDocMode === 'pm_draft'
        ? 'PM_DRAFT'
        : 'AS_BUILT';

  const handleExportDocx = async (kind: 'tender' | 'om') => {
    setBusy(kind);
    try {
      const { generateOmManualDocxBlob, generateTenderSpecDocxBlob } = await import(
        '../../exporters/docxExporter'
      );
      const blob =
        kind === 'tender'
          ? await generateTenderSpecDocxBlob(project, catalog, tenderDocMode, docScope)
          : await generateOmManualDocxBlob(project, catalog, tenderDocMode, docScope);
      saveAs(
        blob,
        kind === 'tender'
          ? `${safeDwg}_Tender_Spec_${modeTag}.docx`
          : `${safeDwg}_OM_User_Manual.docx`
      );
      showToast(`Exported native Word (.docx) ${kind === 'tender' ? 'Tender Spec' : 'O&M Manual'}!`);
    } catch (e) {
      showToast(`DOCX export error: ${(e as Error).message}`, true);
    } finally {
      setBusy(null);
    }
  };

  const handleExportXlsx = async () => {
    setBusy('xlsx');
    try {
      const { generateWorkbookXlsxBlob } = await import('../../exporters/xlsxExporter');
      const blob = await generateWorkbookXlsxBlob(project, catalog, tenderDocMode, docScope);
      saveAs(blob, `${safeDwg}_Budget_Inventory_Schedules_HKD.xlsx`);
      showToast('Exported 5-sheet Formula Excel (.xlsx) Workbook!');
    } catch (e) {
      showToast(`XLSX export error: ${(e as Error).message}`, true);
    } finally {
      setBusy(null);
    }
  };

  const handleExportZip = async () => {
    setBusy('zip');
    try {
      const { exportFullTenderPackZip } = await import('../../exporters/zipExporter');
      await exportFullTenderPackZip(project, catalog, tenderDocMode, docScope, cliVendor);
      showToast('Exported Complete Tender Pack (.zip) — DOCX + XLSX + Vector PDF/SVG + CLI!');
    } catch (e) {
      showToast(`ZIP export error: ${(e as Error).message}`, true);
    } finally {
      setBusy(null);
    }
  };

  const handleCopyMarkdown = async () => {
    const md =
      activeDocTab === 'userguide'
        ? buildUserGuideMarkdown(project, catalog, tenderDocMode, docScope)
        : buildTenderMarkdown(project, catalog, tenderDocMode, docScope);
    await navigator.clipboard.writeText(md);
    showToast('Copied document text to clipboard!');
  };

  const modeBtn = (mode: TenderDocMode, label: string, Icon: typeof UserCheck, activeClass: string) => (
    <button
      onClick={() => setTenderDocMode(mode)}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
        tenderDocMode === mode
          ? activeClass
          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Top Export Hero Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <span>University English Tender & Engineering Document Hub</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Generate native Word (.docx), formula Excel (.xlsx), Vector A3 PDF schematics, or 1-click full Tender Pack (.zip).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenAiCopilot}
              className="px-3 py-2 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 text-xs font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Polish</span>
            </button>
            <button
              onClick={handleCopyMarkdown}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Text</span>
            </button>
            <button
              disabled={busy !== null}
              onClick={() => handleExportDocx(activeDocTab === 'userguide' ? 'om' : 'tender')}
              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>
                {busy === 'tender' || busy === 'om'
                  ? 'Building DOCX...'
                  : activeDocTab === 'userguide'
                    ? 'Export O&M (.DOCX)'
                    : 'Export Tender (.DOCX)'}
              </span>
            </button>
            <button
              disabled={busy !== null}
              onClick={handleExportXlsx}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{busy === 'xlsx' ? 'Building...' : 'Export (.XLSX)'}</span>
            </button>
            <button
              disabled={busy !== null}
              onClick={handleExportZip}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{busy === 'zip' ? 'Packaging ZIP...' : 'Full Tender Pack (.ZIP)'}</span>
            </button>
          </div>
        </div>

        {/* 3-Mode University Brand-Neutral Switcher + Scope Switcher */}
        <div
          className={`p-3.5 rounded-xl bg-slate-900 border flex flex-wrap items-center justify-between gap-3 ${
            tenderDocMode === 'clean_tender'
              ? 'border-emerald-500/50'
              : tenderDocMode === 'pm_draft'
                ? 'border-amber-500/50'
                : 'border-cyan-500/50'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {modeBtn('pm_draft', '1. PM Draft ([⚠️ PM REF] Hints)', UserCheck, 'bg-amber-500 text-slate-950 shadow')}
            {modeBtn('clean_tender', '2. Clean Tender (100% Brand-Neutral)', ShieldCheck, 'bg-emerald-500 text-slate-950 shadow')}
            {modeBtn('as_built', '3. Internal As-Built / HKD Budget', Unlock, 'bg-cyan-500 text-slate-950 shadow')}
          </div>

          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setDocScope('all')}
              className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 ${
                docScope === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Master Rollup ({project.rooms.length} Rooms)</span>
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
        </div>

        {/* Inline Editable Tender Metadata Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 grid grid-cols-2 md:grid-cols-6 gap-2.5 text-xs">
          <div className="md:col-span-2">
            <label className="block text-[10px] text-slate-400 mb-1">Project Title</label>
            <input
              type="text"
              value={project.metadata.name}
              onChange={(e) => updateMetadata({ name: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-white font-semibold"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Tender Ref No.</label>
            <input
              type="text"
              value={project.metadata.tenderRef}
              onChange={(e) => updateMetadata({ tenderRef: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono text-amber-300"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Employer / Client</label>
            <input
              type="text"
              value={project.metadata.client}
              onChange={(e) => updateMetadata({ client: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-slate-200"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">DWG No.</label>
            <input
              type="text"
              value={project.metadata.dwg}
              onChange={(e) => updateMetadata({ dwg: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono text-cyan-300"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Revision</label>
            <input
              type="text"
              value={project.metadata.rev}
              onChange={(e) => updateMetadata({ rev: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono text-emerald-400"
            />
          </div>
        </div>

        {/* 9 Document Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {DOC_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveDocTab(t.id)}
              className={`p-2.5 rounded-xl border text-left transition ${
                activeDocTab === t.id
                  ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-bold">{t.title}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{t.subtitle}</div>
            </button>
          ))}
        </div>

        {/* Live Document Viewport */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl">
          {/* TAB 1: TENDER TECHNICAL SPEC */}
          {activeDocTab === 'tender' && (
            <div className="space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <div className="text-[11px] font-mono text-cyan-400 uppercase">
                  {project.metadata.client} • {project.metadata.tenderRef}
                </div>
                <h3 className="text-xl font-bold text-white mt-1">
                  TECHNICAL SPECIFICATION — {project.metadata.name}
                </h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  {project.metadata.overviewNarrative}
                </p>
              </div>

              <div className="space-y-4">
                {equipRows.map((eq) => (
                  <div
                    key={eq.itemNo}
                    className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                        <Scale className="w-4 h-4 shrink-0" />
                        <span>
                          3.{eq.itemNo} {eq.displayTitle}
                        </span>
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-mono font-bold">
                        Qty: Not Less Than {eq.qty}
                      </span>
                    </div>

                    {eq.pmHint && (
                      <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-mono font-semibold">
                        {eq.pmHint}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-300 pt-1">
                      <div>
                        <span className="text-slate-500 font-semibold">Venues / Zones: </span>
                        {eq.rooms.join(', ')} ({eq.zones.join(', ')})
                      </div>
                      <div>
                        <span className="text-slate-500 font-semibold">System Tags: </span>
                        <span className="font-mono text-cyan-300">{eq.tags.join(', ')}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-300 space-y-1.5 pt-1 leading-relaxed">
                      <p>
                        <strong className="text-slate-100">Functional Description:</strong> {eq.spec.funcDesc}
                      </p>
                      <p>
                        <strong className="text-slate-100">Minimum Technical Performance:</strong> {eq.spec.perfSpec}
                      </p>
                      <p>
                        <strong className="text-slate-100">Input Interfaces:</strong> {eq.spec.inputSpecText}
                      </p>
                      <p>
                        <strong className="text-slate-100">Output Interfaces:</strong> {eq.spec.outputSpecText}
                      </p>
                      <p>
                        <strong className="text-slate-100">Chassis & Mounting:</strong> {eq.spec.chassisSpecText}
                      </p>
                      <p>
                        <strong className="text-slate-100">Power & Thermal:</strong> {eq.spec.powerSpecText}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: COMPLIANCE MATRIX */}
          {activeDocTab === 'compliance' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                  <span>Technical Compliance Schedule ({complianceRows.length} Clauses)</span>
                </h3>
                <span className="text-xs text-slate-400">
                  Included automatically in exported .DOCX Tender Spec
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2.5 w-16">Clause</th>
                      <th className="px-3 py-2.5 w-44">Section</th>
                      <th className="px-3 py-2.5">Mandatory Specification Requirement</th>
                      <th className="px-3 py-2.5 w-28 text-center">Comply (Y/N)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {complianceRows.map((c) => (
                      <tr key={c.clauseRef} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-mono font-bold text-cyan-300">{c.clauseRef}</td>
                        <td className="px-3 py-2 font-semibold text-slate-200">{c.section}</td>
                        <td className="px-3 py-2 text-slate-300 leading-relaxed">{c.requirement}</td>
                        <td className="px-3 py-2 text-center font-mono text-slate-500 whitespace-nowrap">[ &nbsp; ] Y / [ &nbsp; ] N</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PRICE LIST */}
          {activeDocTab === 'pricelist' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800">
                <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5">Rooms & Zones</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-3 py-2.5 text-right">Unit Rate (HKD)</th>
                    <th className="px-3 py-2.5 text-right">Total (HKD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {equipRows.map((eq) => (
                    <tr key={eq.itemNo}>
                      <td className="px-3 py-2 font-mono text-slate-400">{eq.itemNo}</td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-100">{eq.displayTitle}</div>
                        {eq.pmHint && <div className="text-[10px] text-amber-300 font-mono">{eq.pmHint}</div>}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{eq.rooms.join(', ')}</td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-white">{eq.qty}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-300">
                        {tenderDocMode === 'clean_tender' ? 'To Be Quoted' : formatHKD(eq.unitPrice)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400">
                        {tenderDocMode === 'clean_tender' ? 'To Be Quoted' : formatHKD(eq.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: IP MATRIX */}
          {activeDocTab === 'iptable' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800">
                <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Room</th>
                    <th className="px-3 py-2.5">Zone</th>
                    <th className="px-3 py-2.5">System Tag</th>
                    <th className="px-3 py-2.5">Equipment</th>
                    <th className="px-3 py-2.5">Static IP</th>
                    <th className="px-3 py-2.5">VLAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                  {ipRows.map((r, i) => (
                    <tr key={`${r.roomCode}_${r.tag}_${i}`}>
                      <td className="px-3 py-2 text-slate-400">{r.roomCode}</td>
                      <td className="px-3 py-2 font-sans text-slate-300">{r.zoneName}</td>
                      <td className="px-3 py-2 font-bold text-white">{r.tag}</td>
                      <td className="px-3 py-2 font-sans text-slate-300">{r.displayModel}</td>
                      <td className={`px-3 py-2 font-bold ${r.hasConflict ? 'text-rose-400' : 'text-cyan-300'}`}>
                        {r.ip}
                      </td>
                      <td className="px-3 py-2 text-emerald-300">{r.vlan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 5: USER GUIDE & O&M */}
          {activeDocTab === 'userguide' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-purple-300">
                <BookOpen className="w-4 h-4" />
                <span>System Operation & Maintenance (O&M) Manual Preview</span>
              </div>
              <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
                {buildUserGuideMarkdown(project, catalog, tenderDocMode, docScope)}
              </pre>
            </div>
          )}

          {/* TAB 6: ITSC MULTICAST & NETWORK REQUEST MATRIX */}
          {activeDocTab === 'itsc' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
                  <Radio className="w-4 h-4" />
                  <span>University ITSC AVoIP Multicast, VLAN &amp; IGMP Application Matrix ({itscRows.length} endpoints)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const csv = generateItscMulticastCsv(itscRows);
                    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeDwg}_ITSC_Multicast_Matrix.csv`);
                    showToast('Exported ITSC Multicast & VLAN Application CSV!');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export ITSC Form (.CSV)</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2">Room</th>
                      <th className="px-3 py-2">Device Tag</th>
                      <th className="px-3 py-2">Network Role</th>
                      <th className="px-3 py-2">IP Address</th>
                      <th className="px-3 py-2">VLAN</th>
                      <th className="px-3 py-2">Multicast Group</th>
                      <th className="px-3 py-2 text-right">Est. BW</th>
                      <th className="px-3 py-2 text-right">PoE</th>
                      <th className="px-3 py-2">IGMP / QoS Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                    {itscRows.map((r, i) => (
                      <tr key={`${r.roomCode}_${r.tag}_${i}`} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 text-slate-400">{r.roomCode}</td>
                        <td className="px-3 py-2 font-bold text-white">{r.tag}</td>
                        <td className="px-3 py-2 font-sans">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 text-[10px] font-semibold">
                            {r.role}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-cyan-300">{r.ipAddress}</td>
                        <td className="px-3 py-2 text-emerald-300">{r.vlan}</td>
                        <td className="px-3 py-2 text-amber-300 font-bold">{r.multicastGroup}</td>
                        <td className="px-3 py-2 text-right text-slate-300">{r.bandwidthGbps}G</td>
                        <td className="px-3 py-2 text-right text-amber-400">{r.poeWatts}W</td>
                        <td className="px-3 py-2 font-sans text-[11px] text-slate-400">{r.igmpProfile}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: TOUCH PANEL CONTROL LOGIC MATRIX */}
          {activeDocTab === 'control' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-300">
                <SlidersHorizontal className="w-4 h-4" />
                <span>Touch Panel UI &amp; Automated Control Logic Specification ({controlPages.length} pages)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2">Room</th>
                      <th className="px-3 py-2">Touch Panel Page</th>
                      <th className="px-3 py-2">Required UI Controls / Buttons</th>
                      <th className="px-3 py-2">Controlled Hardware</th>
                      <th className="px-3 py-2">Protocol</th>
                      <th className="px-3 py-2">Automation &amp; Macro Logic</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-[11px]">
                    {controlPages.map((p, i) => (
                      <tr key={`${p.roomCode}_${p.pageName}_${i}`} className="hover:bg-slate-800/40 align-top">
                        <td className="px-3 py-2 font-mono text-slate-400">{p.roomCode}</td>
                        <td className="px-3 py-2 font-bold text-white whitespace-nowrap">{p.pageName}</td>
                        <td className="px-3 py-2 text-cyan-200">{p.uiControls}</td>
                        <td className="px-3 py-2 font-mono text-slate-300">{p.controlledDevices}</td>
                        <td className="px-3 py-2 font-mono text-amber-300">{p.protocol}</td>
                        <td className="px-3 py-2 text-slate-300">{p.automationRule}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 8: MEP / E&M BUILDER'S WORK COORDINATION SCHEDULE */}
          {activeDocTab === 'mep' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <HardHat className="w-4 h-4" />
                  <span>MEP / E&amp;M Builder&apos;s Work &amp; Containment Coordination Schedule</span>
                </div>
                <div className="text-xs font-mono text-slate-400">
                  Total: <strong className="text-amber-300">{mepRows.reduce((s, r) => s + r.sockets13A, 0)}× 13A</strong> •{' '}
                  <strong className="text-cyan-300">{mepRows.reduce((s, r) => s + r.conduits25mm, 0)}× 25mm Conduits</strong> •{' '}
                  <strong className="text-rose-300">{mepRows.reduce((s, r) => s + r.btuPerHr, 0).toLocaleString()} BTU/hr</strong>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-800">
                  <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2">Room</th>
                      <th className="px-3 py-2">Location Zone</th>
                      <th className="px-3 py-2 text-center">Units</th>
                      <th className="px-3 py-2 text-center">13A Twin Sockets</th>
                      <th className="px-3 py-2 text-center">25mm Conduits</th>
                      <th className="px-3 py-2 text-center">Data Drops</th>
                      <th className="px-3 py-2 text-right">AC Load</th>
                      <th className="px-3 py-2 text-right">HVAC Heat</th>
                      <th className="px-3 py-2">E&amp;M / Structural Provisions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-[11px]">
                    {mepRows.map((r, i) => (
                      <tr key={`${r.roomCode}_${r.zoneName}_${i}`} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-mono text-slate-400">{r.roomCode}</td>
                        <td className="px-3 py-2 font-bold text-white">{r.zoneName}</td>
                        <td className="px-3 py-2 text-center font-mono text-slate-300">{r.deviceCount}</td>
                        <td className="px-3 py-2 text-center font-mono font-bold text-amber-300">{r.sockets13A}</td>
                        <td className="px-3 py-2 text-center font-mono font-bold text-cyan-300">{r.conduits25mm}</td>
                        <td className="px-3 py-2 text-center font-mono text-emerald-300">{r.dataDrops}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">{r.powerWatts}W</td>
                        <td className="px-3 py-2 text-right font-mono text-rose-300">{r.btuPerHr.toLocaleString()} BTU/hr</td>
                        <td className="px-3 py-2 text-slate-300">{r.structuralNotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 9: REVISION DIFF & VARIATION ORDER BUDGET TRACKER */}
          {activeDocTab === 'revisions' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-2.5 flex-1">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Revision Tag</label>
                    <input
                      type="text"
                      value={newRevLabel}
                      onChange={(e) => setNewRevLabel(e.target.value)}
                      placeholder="e.g. Rev 1.0 (Tender)"
                      className="w-40 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-xs text-cyan-300"
                    />
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] text-slate-400 mb-1">Revision Note / Milestone</label>
                    <input
                      type="text"
                      value={newRevNote}
                      onChange={(e) => setNewRevNote(e.target.value)}
                      placeholder="e.g. Submitted to Estates / Added 85-inch repeater"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      commitRevisionSnapshot(newRevLabel, newRevNote);
                      setNewRevLabel(`Rev 1.${revisions.length + 2}`);
                      setNewRevNote('');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Revision Baseline</span>
                  </button>
                </div>
              </div>

              {revisions.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-950 border border-dashed border-slate-800 text-slate-400 text-xs">
                  <GitCompareArrows className="w-6 h-6 text-slate-600 mx-auto mb-2" />
                  <p className="font-semibold text-slate-200">No Revision Baselines Locked Yet</p>
                  <p className="mt-1">
                    Click &ldquo;Lock Revision Baseline&rdquo; above before making client/Estates changes. After adding or removing equipment, this tab will automatically calculate the exact Variation Order &amp; HKD budget delta!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Baseline Selector Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400">Compare Current Design vs:</span>
                    {revisions.map((r) => {
                      const active = activeBaselineRev?.revId === r.revId;
                      return (
                        <div
                          key={r.revId}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                            active
                              ? 'bg-cyan-600/20 border-cyan-500 text-cyan-300 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <button type="button" onClick={() => setSelectedRevId(r.revId)}>
                            {r.revLabel} ({formatHKD(r.grandTotalHkd)})
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRevisionSnapshot(r.revId)}
                            className="text-slate-500 hover:text-rose-400"
                            title="Delete revision"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {revDiff && (
                    <>
                      {/* KPI Variance Cards */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Baseline ({revDiff.baselineRevLabel})</div>
                          <div className="text-sm font-mono font-bold text-slate-200 mt-1">
                            {formatHKD(revDiff.budgetBefore)}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Current Working Budget</div>
                          <div className="text-sm font-mono font-bold text-white mt-1">
                            {formatHKD(revDiff.budgetAfter)}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Budget Variance (HKD)</div>
                          <div
                            className={`text-sm font-mono font-bold mt-1 ${
                              revDiff.budgetDelta > 0
                                ? 'text-rose-400'
                                : revDiff.budgetDelta < 0
                                  ? 'text-emerald-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {revDiff.budgetDelta >= 0 ? '+' : ''}
                            {formatHKD(revDiff.budgetDelta)} ({revDiff.budgetDeltaPct >= 0 ? '+' : ''}
                            {revDiff.budgetDeltaPct.toFixed(1)}%)
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Devices &amp; Cable Delta</div>
                          <div className="text-sm font-mono font-bold text-cyan-300 mt-1">
                            {revDiff.nodesAfter - revDiff.nodesBefore >= 0 ? '+' : ''}
                            {revDiff.nodesAfter - revDiff.nodesBefore} units •{' '}
                            {revDiff.cableMetersAfter - revDiff.cableMetersBefore >= 0 ? '+' : ''}
                            {revDiff.cableMetersAfter - revDiff.cableMetersBefore}m
                          </div>
                        </div>
                      </div>

                      {/* Equipment Diff Table */}
                      {revDiff.equipmentDiff.length === 0 ? (
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                          ✓ No equipment quantity or unit-rate changes compared to {revDiff.baselineRevLabel}.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border border-slate-800">
                            <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                              <tr>
                                <th className="px-3 py-2">Change</th>
                                <th className="px-3 py-2">Equipment Model</th>
                                <th className="px-3 py-2 text-center">Before</th>
                                <th className="px-3 py-2 text-center">Current</th>
                                <th className="px-3 py-2 text-center">Qty Delta</th>
                                <th className="px-3 py-2 text-right">Hardware Cost Delta (HKD)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                              {revDiff.equipmentDiff.map((row) => (
                                <tr key={row.model} className="hover:bg-slate-800/40">
                                  <td className="px-3 py-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                        row.status === 'added'
                                          ? 'bg-emerald-500/20 text-emerald-300'
                                          : row.status === 'removed'
                                            ? 'bg-rose-500/20 text-rose-300'
                                            : 'bg-amber-500/20 text-amber-300'
                                      }`}
                                    >
                                      {row.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 font-sans text-slate-100 font-semibold">{row.model}</td>
                                  <td className="px-3 py-2 text-center text-slate-400">{row.qtyBefore}</td>
                                  <td className="px-3 py-2 text-center text-white font-bold">{row.qtyAfter}</td>
                                  <td
                                    className={`px-3 py-2 text-center font-bold ${
                                      row.qtyDelta > 0
                                        ? 'text-emerald-400'
                                        : row.qtyDelta < 0
                                          ? 'text-rose-400'
                                          : 'text-slate-400'
                                    }`}
                                  >
                                    {row.qtyDelta > 0 ? `+${row.qtyDelta}` : row.qtyDelta}
                                  </td>
                                  <td
                                    className={`px-3 py-2 text-right font-bold ${
                                      row.costDeltaHkd > 0
                                        ? 'text-rose-400'
                                        : row.costDeltaHkd < 0
                                          ? 'text-emerald-400'
                                          : 'text-slate-300'
                                    }`}
                                  >
                                    {row.costDeltaHkd >= 0 ? '+' : ''}
                                    {formatHKD(row.costDeltaHkd)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
