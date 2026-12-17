import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronDown,
  Coins,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  Moon,
  Network,
  Package,
  Plus,
  Redo2,
  Save,
  Search,
  Server,
  Sliders,
  Sparkles,
  Sun,
  Table2,
  Terminal,
  Undo2,
  Wand2,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { calculateProjectBudget, formatHKD } from './engine/budget';
import { saveProjectToLocalDisk, supportsNativeDiskSave } from './engine/localFileBridge';
import { getScopeRooms } from './engine/specEngine';
import { getUiText } from './i18n/ui';
import { useAVStore } from './store/useAVStore';
import { TopologyCanvas } from './components/canvas/TopologyCanvas';
import { ComponentLibrary } from './components/sidebar/ComponentLibrary';
import { PropertiesInspector } from './components/sidebar/PropertiesInspector';
import { RackElevationView } from './components/views/RackElevationView';
import { ScheduleView } from './components/views/ScheduleView';
import { BudgetPlanView } from './components/views/BudgetPlanView';
import { DocsHubView } from './components/views/DocsHubView';
import { CliDiagnosticsView } from './components/views/CliDiagnosticsView';
import {
  ProjectModals,
  type ActiveModalType,
} from './components/modals/ProjectModals';
import { AutoSchematicModal } from './components/modals/AutoSchematicModal';
import { EasterEggModal } from './components/modals/EasterEggModal';
import { NewProjectModal } from './components/modals/NewProjectModal';
import { AppFeaturesModal } from './components/modals/AppFeaturesModal';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { FileMenu } from './components/header/FileMenu';
import { AppLogo } from './components/icons/AppLogo';
import type { MainView } from './types/av';

export default function App() {
  const {
    project,
    catalog,
    warnings,
    past,
    future,
    activeView,
    tenderDocMode,
    docScope,
    activeRackId,
    rackBrandNeutral,
    cliVendor,
    toast,
    theme,
    uiLang,
    leftSidebarOpen,
    rightSidebarOpen,
    linkedDiskFileName,
    hydrateFromStorage,
    setActiveView,
    setActiveRoom,
    saveCurrentToSlot,
    undo,
    redo,
    toggleTheme,
    toggleUiLang,
    toggleLeftSidebar,
    toggleRightSidebar,
    showToast,
  } = useAVStore();

  const t = getUiText(uiLang);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [autoGenOpen, setAutoGenOpen] = useState(false);
  const [easterEggOpen, setEasterEggOpen] = useState(false);
  const [featuresHelpOpen, setFeaturesHelpOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const louisClickCountRef = useRef(0);
  const louisClickTimerRef = useRef<number | null>(null);

  const handleLouisClick = () => {
    louisClickCountRef.current += 1;
    if (louisClickTimerRef.current !== null) {
      window.clearTimeout(louisClickTimerRef.current);
    }
    if (louisClickCountRef.current >= 5) {
      louisClickCountRef.current = 0;
      louisClickTimerRef.current = null;
      setEasterEggOpen(true);
    } else {
      louisClickTimerRef.current = window.setTimeout(() => {
        louisClickCountRef.current = 0;
        louisClickTimerRef.current = null;
      }, 2200);
    }
  };

  useEffect(() => {
    return () => {
      if (louisClickTimerRef.current !== null) {
        window.clearTimeout(louisClickTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  useEffect(() => {
    document.documentElement.classList.toggle('light-theme', theme === 'light');
  }, [theme]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+S, Alt+N, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewProjectOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentToSlot();
        if (supportsNativeDiskSave() && linkedDiskFileName) {
          saveProjectToLocalDisk(useAVStore.getState().project, false)
            .then((res) => {
              if (res) showToast(`💾 Saved directly to local file "${res.fileName}"`);
            })
            .catch(() => {});
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveCurrentToSlot, linkedDiskFileName, showToast, undo, redo]);

  const activeRoom = useMemo(
    () => project.rooms.find((r) => r.id === project.activeRoomId) || project.rooms[0],
    [project.rooms, project.activeRoomId]
  );

  const budgetRollup = useMemo(() => calculateProjectBudget(project), [project]);
  const activeRoomRU = useMemo(
    () =>
      (activeRoom?.nodes || [])
        .filter((n) => n.rackId !== 'UNMOUNTED')
        .reduce((s, n) => s + (n.ru || 0), 0),
    [activeRoom]
  );

  const safeDwg = (project.metadata.dwg || 'AV-TENDER').replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleExportSvg = async () => {
    if (!activeRoom) return;
    const { generateSchematicSvgString } = await import('./exporters/vectorExporter');
    const svg = generateSchematicSvgString(project, activeRoom, catalog, tenderDocMode);
    saveAs(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${safeDwg}_${activeRoom.code}_Schematic.svg`
    );
    showToast(`Exported crisp Vector SVG Schematic (${activeRoom.code})`);
    setExportOpen(false);
  };

  const handleExportPdf = async () => {
    try {
      const { generateSchematicPdfBlob } = await import('./exporters/vectorExporter');
      const rooms = getScopeRooms(project, docScope);
      const blob = await generateSchematicPdfBlob(project, rooms, catalog, tenderDocMode);
      saveAs(blob, `${safeDwg}_Schematics_A3.pdf`);
      showToast(`Exported A3 Landscape PDF (${rooms.length} sheet${rooms.length > 1 ? 's' : ''})`);
    } catch (e) {
      showToast(`PDF export error: ${(e as Error).message}`, true);
    }
    setExportOpen(false);
  };

  const handleExportRackSvg = async () => {
    if (!activeRoom) return;
    const { generateRackSvgString } = await import('./exporters/vectorExporter');
    const svg = generateRackSvgString(
      project,
      activeRoom,
      activeRackId,
      catalog,
      rackBrandNeutral
    );
    saveAs(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${safeDwg}_${activeRoom.code}_${activeRackId}.svg`
    );
    showToast(`Exported Vector Rack Elevation SVG (${activeRackId})`);
  };

  const handleExportXlsx = async () => {
    try {
      const { generateWorkbookXlsxBlob } = await import('./exporters/xlsxExporter');
      const blob = await generateWorkbookXlsxBlob(project, catalog, tenderDocMode, docScope);
      saveAs(blob, `${safeDwg}_Budget_Inventory_Schedules_HKD.xlsx`);
      showToast('Exported 5-Tab Formula Excel Workbook (.xlsx)');
    } catch (e) {
      showToast(`Excel export error: ${(e as Error).message}`, true);
    }
    setExportOpen(false);
  };

  const handleExportDocx = async (kind: 'tender' | 'om') => {
    try {
      const { generateOmManualDocxBlob, generateTenderSpecDocxBlob } = await import(
        './exporters/docxExporter'
      );
      const blob =
        kind === 'tender'
          ? await generateTenderSpecDocxBlob(project, catalog, tenderDocMode, docScope)
          : await generateOmManualDocxBlob(project, catalog, tenderDocMode, docScope);
      saveAs(
        blob,
        kind === 'tender'
          ? `${safeDwg}_University_Tender_Spec.docx`
          : `${safeDwg}_OM_User_Manual.docx`
      );
      showToast(`Exported native Word (.docx) ${kind === 'tender' ? 'Tender Spec' : 'O&M Manual'}`);
    } catch (e) {
      showToast(`DOCX export error: ${(e as Error).message}`, true);
    }
    setExportOpen(false);
  };

  const handleExportZip = async () => {
    try {
      const { exportFullTenderPackZip } = await import('./exporters/zipExporter');
      await exportFullTenderPackZip(project, catalog, tenderDocMode, docScope, cliVendor);
      showToast('Exported Complete Tender Pack (.zip)!');
    } catch (e) {
      showToast(`ZIP export error: ${(e as Error).message}`, true);
    }
    setExportOpen(false);
  };

  const WORKFLOW_GROUPS: Array<{
    step: string;
    tabs: Array<{ id: MainView; label: string; icon: typeof Network; badge?: string }>;
  }> = [
    {
      step: t.step1,
      tabs: [
        { id: 'canvas', label: t.tabCanvas, icon: Network },
        { id: 'rack', label: t.tabRack, icon: Server, badge: `${activeRoomRU}U` },
      ],
    },
    {
      step: t.step2,
      tabs: [
        { id: 'schedule', label: t.tabSchedule, icon: Table2 },
        { id: 'budget', label: t.tabBudget, icon: Coins },
      ],
    },
    {
      step: t.step3,
      tabs: [
        { id: 'docs', label: t.tabDocs, icon: FileText },
        {
          id: 'cli',
          label: t.tabCli,
          icon: Terminal,
          badge: warnings.length > 0 ? String(warnings.length) : undefined,
        },
      ],
    },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* PRIMARY HEADER */}
      <header className="h-14 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 z-30">
        {/* Left: Brand Logo, Official App Name & Author */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="flex items-center gap-2.5 select-none">
            <AppLogo
              size={38}
              className="shrink-0 drop-shadow-[0_3px_10px_rgba(14,165,233,0.28)] transition-transform duration-200 hover:scale-105"
            />
            <div className="flex flex-col justify-center leading-tight">
              <div className="text-[14px] font-extrabold tracking-tight text-white whitespace-nowrap flex items-center gap-1">
                <span className="text-cyan-400">AV-</span>
                <span>Topology Builder</span>
              </div>
              <div className="text-[10px] font-medium text-slate-400 whitespace-nowrap mt-0.5">
                Developed by{' '}
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleLouisClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLouisClick();
                    }
                  }}
                  className="font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer select-none inline-block px-0.5 -mx-0.5 rounded active:scale-95 transition-transform"
                  title="Louis Chu"
                >
                  Louis Chu
                </span>
              </div>
            </div>
          </div>

          {/* AutoCAD-style File Menu + Global Ctrl+K Search */}
          <div className="pl-2 border-l border-slate-800 flex items-center gap-1.5">
            <FileMenu
              open={fileMenuOpen}
              onToggle={() => {
                setFileMenuOpen(!fileMenuOpen);
                setExportOpen(false);
              }}
              onClose={() => setFileMenuOpen(false)}
              onOpenNewProject={() => setNewProjectOpen(true)}
              onOpenProjectManager={() => setActiveModal('project')}
              onOpenAutoGen={() => setAutoGenOpen(true)}
              onExportZip={handleExportZip}
              onExportDocx={handleExportDocx}
              onExportXlsx={handleExportXlsx}
              onExportPdf={handleExportPdf}
              onExportSvg={handleExportSvg}
            />
            <button
              type="button"
              onClick={() => setCmdPaletteOpen(true)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-cyan-400 flex items-center gap-1 text-[11px] transition cursor-pointer"
              title={uiLang === 'zh' ? '全局快速搜尋設備 / 線號 / 指令 (Ctrl+K)' : 'Global Search & Command Palette (Ctrl+K)'}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline font-mono text-[10px] text-slate-400">Ctrl+K</span>
            </button>
          </div>

          <div className="hidden 2xl:flex items-center gap-1 pl-2 border-l border-slate-800">
            <button
              onClick={undo}
              disabled={past.length === 0}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30 text-slate-300"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={future.length === 0}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30 text-slate-300"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => saveCurrentToSlot()}
              className="px-2 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold flex items-center gap-1"
              title="Save Snapshot to Local IndexedDB (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>

        {/* Center: 3-Step Guided Workflow Navigation */}
        <nav className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0 gap-1">
          {WORKFLOW_GROUPS.map((grp, gi) => (
            <div key={grp.step} className="flex items-center gap-0.5">
              {gi > 0 && <div className="w-px h-5 bg-slate-800 mx-1" />}
              <span className="hidden 2xl:inline text-[9px] font-bold uppercase tracking-wider text-slate-500 px-1">
                {grp.step}
              </span>
              {grp.tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveView(tab.id)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition ${
                      isActive
                        ? 'bg-blue-600 text-white shadow'
                        : tab.id === 'docs'
                          ? 'text-amber-300 hover:text-white hover:bg-slate-800/60'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                          tab.id === 'cli'
                            ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Right: Language, Theme, Templates, AI Copilot & Export Menu */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Bilingual UI Toggle (繁中 / EN) */}
          <button
            onClick={toggleUiLang}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1"
            title="Switch UI Language (繁體中文 / English — Tender Spec stays Formal University English)"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span>{uiLang === 'zh' ? '中' : 'EN'}</span>
          </button>

          {/* Dark Studio / Light Blueprint Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            title={theme === 'dark' ? 'Switch to Light Blueprint Paper Mode' : 'Switch to Dark Studio Mode'}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-indigo-500" />
            )}
          </button>
          {/* Optional AI Copilot */}
          <button
            onClick={() => setActiveModal('ai')}
            className="px-2.5 py-1.5 rounded-lg bg-purple-600/15 hover:bg-purple-600/25 text-purple-500 border border-purple-500/40 text-xs font-semibold flex items-center gap-1"
            title="Optional BYOK Gemini AI Copilot"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            <span className="hidden xl:inline">AI</span>
          </button>

          {/* Export Pack Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setExportOpen(!exportOpen);
                setFileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.export}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50 text-xs">
                <button
                  onClick={handleExportZip}
                  className="w-full px-3 py-2.5 text-left hover:bg-amber-500/15 flex items-center gap-2.5 border-b border-slate-800"
                >
                  <Archive className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold text-amber-300">Full Tender Pack (.ZIP)</div>
                    <div className="text-[10px] text-slate-400">
                      DOCX Spec + O&M + XLSX + Vector PDF/SVG + CLI
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => handleExportDocx('tender')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>University Tender Spec (.DOCX)</span>
                </button>
                <button
                  onClick={() => handleExportDocx('om')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileText className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>User Guide & O&M Manual (.DOCX)</span>
                </button>
                <button
                  onClick={handleExportXlsx}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Budget, Inventory & Cable (.XLSX)</span>
                </button>
                <div className="border-t border-slate-800 my-1" />
                <button
                  onClick={handleExportPdf}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-rose-400 shrink-0" />
                  <div>
                    <div className="font-semibold">3-Sheet A3 CAD Package (.PDF)</div>
                    <div className="text-[10px] text-slate-400">
                      Sheet 1 Schematic • Sheet 2 Rack/BTU • Sheet 3 Port Map
                    </div>
                  </div>
                </button>
                <button
                  onClick={handleExportSvg}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Active Room Schematic (.SVG)</span>
                </button>
              </div>
            )}
          </div>

          {/* Top-Right Help / App Capabilities (?) Button */}
          <button
            type="button"
            onClick={() => {
              setFeaturesHelpOpen(true);
              setFileMenuOpen(false);
              setExportOpen(false);
            }}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
            title={uiLang === 'zh' ? '了解 AV- Topology Builder 全部功能' : 'What can AV- Topology Builder do?'}
            aria-label="App Features & Help"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MULTI-ROOM SHEET BAR */}
      <div className="h-9 px-3.5 bg-slate-950 border-b border-slate-800/90 flex items-center justify-between gap-2.5 shrink-0 z-20">
        <div className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden min-w-0">
          <button
            onClick={() => setActiveModal('project')}
            className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            title={`${project.metadata.name} (${project.metadata.dwg} • ${project.metadata.rev}) — Click to edit Project Metadata, Snapshots, or Import JSON`}
          >
            <FolderOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="max-w-[130px] truncate">{project.metadata.name}</span>
            <span className="text-[9px] font-mono text-slate-400 hidden 2xl:inline">
              {project.metadata.dwg}
            </span>
          </button>
          <div className="w-px h-4 bg-slate-800 shrink-0 mx-0.5" />
          <span className="hidden xl:inline text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5 whitespace-nowrap shrink-0">
            {t.roomsLabel}
          </span>
          {project.rooms.map((r) => {
            const active = r.id === project.activeRoomId;
            return (
              <button
                key={r.id}
                onClick={() => setActiveRoom(r.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <span className="font-mono font-bold">{r.code}</span>
                <span className="max-w-[140px] truncate">{r.name}</span>
                <span className="text-[9px] font-mono text-slate-500">({r.nodes.length})</span>
              </button>
            );
          })}
          <button
            onClick={() => setActiveModal('project')}
            className="px-2 py-1 rounded-md text-[11px] text-cyan-400 hover:bg-cyan-500/10 flex items-center gap-0.5 font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" /> {t.addManageRooms}
          </button>

          <button
            onClick={() => setAutoGenOpen(true)}
            className="px-2.5 py-1 rounded-md bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 shadow-sm"
            title="Give room dimensions, capacity & suggested item list → Auto-generate complete wired schematic!"
          >
            <Wand2 className="w-3 h-3" />
            <span>{uiLang === 'zh' ? '✨ 智能生圖' : '✨ Auto-Gen'}</span>
          </button>
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] font-mono shrink-0">
          <span className="text-slate-400">
            {t.masterTotal} ({project.rooms.length}R):{' '}
            <strong className="text-emerald-400">{formatHKD(budgetRollup.totals.grandTotal)}</strong>
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              tenderDocMode === 'clean_tender'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : tenderDocMode === 'pm_draft'
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
            }`}
          >
            {tenderDocMode === 'clean_tender'
              ? 'CLEAN TENDER'
              : tenderDocMode === 'pm_draft'
                ? 'PM DRAFT'
                : 'AS-BUILT'}
          </span>
        </div>
      </div>

      {/* MAIN WORKSPACE AREA */}
      <div
        className="flex-1 flex overflow-hidden relative"
        onClick={() => {
          if (fileMenuOpen) setFileMenuOpen(false);
          if (exportOpen) setExportOpen(false);
        }}
      >
        {activeView === 'canvas' &&
          (leftSidebarOpen ? (
            <ComponentLibrary
              onOpenCustomDevice={() => setActiveModal('customDevice')}
              onOpenCatalogManager={() => setActiveModal('catalog')}
            />
          ) : (
            /* Ultra-slim 34px Left Mini-Rail */
            <button
              onClick={toggleLeftSidebar}
              className="w-[34px] bg-slate-900 hover:bg-slate-800 border-r border-slate-800 flex flex-col items-center justify-center gap-2.5 shrink-0 z-20 transition group"
              title={`${t.showCatalog} ([)`}
            >
              <Package className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition" />
              <span
                className="text-[11px] font-bold tracking-wider text-slate-300 group-hover:text-cyan-300"
                style={{ writingMode: 'vertical-rl' }}
              >
                {t.catalogTitle} ({catalog.length})
              </span>
            </button>
          ))}

        <main className="flex-1 overflow-hidden relative">
          {activeView === 'canvas' && <TopologyCanvas />}
          {activeView === 'rack' && (
            <RackElevationView onExportRackSvg={handleExportRackSvg} />
          )}
          {activeView === 'schedule' && (
            <ScheduleView onExportXlsx={handleExportXlsx} />
          )}
          {activeView === 'budget' && (
            <BudgetPlanView onExportXlsx={handleExportXlsx} />
          )}
          {activeView === 'docs' && (
            <DocsHubView onOpenAiCopilot={() => setActiveModal('ai')} />
          )}
          {activeView === 'cli' && <CliDiagnosticsView />}
        </main>

        {activeView === 'canvas' &&
          (rightSidebarOpen ? (
            <PropertiesInspector />
          ) : (
            /* Ultra-slim 34px Right Mini-Rail */
            <button
              onClick={toggleRightSidebar}
              className="w-[34px] bg-slate-900 hover:bg-slate-800 border-l border-slate-800 flex flex-col items-center justify-center gap-2.5 shrink-0 z-20 transition group relative"
              title={`${t.showInspector} (])`}
            >
              {warnings.length > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse absolute top-3" />
              )}
              <Sliders className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition" />
              <span
                className="text-[11px] font-bold tracking-wider text-slate-300 group-hover:text-cyan-300"
                style={{ writingMode: 'vertical-rl' }}
              >
                {t.inspectorTitle} / {t.liveStatsTitle}
              </span>
            </button>
          ))}
      </div>

      {/* MODALS */}
      <ProjectModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onLaunchAutoGen={() => setAutoGenOpen(true)}
      />
      <AutoSchematicModal open={autoGenOpen} onClose={() => setAutoGenOpen(false)} />
      <EasterEggModal open={easterEggOpen} onClose={() => setEasterEggOpen(false)} />
      <AppFeaturesModal open={featuresHelpOpen} onClose={() => setFeaturesHelpOpen(false)} />
      <CommandPaletteModal
        open={cmdPaletteOpen}
        onClose={() => setCmdPaletteOpen(false)}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onOpenAutoGen={() => setAutoGenOpen(true)}
        onOpenProjectManager={() => setActiveModal('project')}
      />

      {/* TOAST */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-semibold z-50 transition ${
            toast.isError
              ? 'bg-rose-950/95 border-rose-500 text-rose-100'
              : 'bg-slate-900/95 border-cyan-500/50 text-cyan-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
