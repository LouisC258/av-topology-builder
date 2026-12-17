import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileJson,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  LayoutTemplate,
  Save,
  Settings2,
  Upload,
  Wand2,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { PROJECT_TEMPLATES } from '../../data/templates';
import {
  openProjectFromLocalDisk,
  saveProjectToLocalDisk,
  supportsNativeDiskSave,
} from '../../engine/localFileBridge';
import { parseProjectJson } from '../../exporters/legacyImporter';
import { useAVStore } from '../../store/useAVStore';

interface FileMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenNewProject: () => void;
  onOpenProjectManager: () => void;
  onOpenAutoGen: () => void;
  onExportZip: () => void;
  onExportDocx: (kind: 'tender' | 'om') => void;
  onExportXlsx: () => void;
  onExportPdf: () => void;
  onExportSvg: () => void;
}

type SubmenuId = null | 'templates' | 'load' | 'export';

/**
 * AutoCAD / Desktop CAD-style top-left "File ▾" dropdown menu with cascading flyout submenus:
 * - New Project...
 * - New from Template ▸ [all templates]
 * - Open / Load Project ▸ [saved local projects + Import JSON + Project Manager]
 * - Save Snapshot (Ctrl+S) / Save Project As (.avproj.json)
 * - Smart Auto-Gen Room / Project Info & Rooms
 * - Export ▸ [.ZIP / .DOCX / .XLSX / .PDF / .SVG]
 */
export const FileMenu: React.FC<FileMenuProps> = ({
  open,
  onToggle,
  onClose,
  onOpenNewProject,
  onOpenProjectManager,
  onOpenAutoGen,
  onExportZip,
  onExportDocx,
  onExportXlsx,
  onExportPdf,
  onExportSvg,
}) => {
  const {
    project,
    savedSlots,
    uiLang,
    linkedDiskFileName,
    setLinkedDiskFileName,
    loadTemplate,
    loadProject,
    loadFromSlot,
    saveCurrentToSlot,
    showToast,
  } = useAVStore();

  const isZh = uiLang === 'zh';
  const canNativeDisk = supportsNativeDiskSave();
  const [activeSubmenu, setActiveSubmenu] = useState<SubmenuId>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setActiveSubmenu(null);
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const handleExportProjectJson = async () => {
    if (canNativeDisk) {
      try {
        const res = await saveProjectToLocalDisk(project, true);
        if (res) {
          setLinkedDiskFileName(res.fileName);
          showToast(
            isZh
              ? `💾 已另存並綁定本機檔案「${res.fileName}」（日後 Ctrl+S 直接覆寫）`
              : `💾 Saved & linked local file "${res.fileName}" (Ctrl+S overwrites directly)`
          );
          onClose();
          return;
        }
      } catch (err) {
        showToast(`Save error: ${(err as Error).message}`, true);
      }
    }
    const safe = (project.metadata.dwg || 'AV-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    saveAs(blob, `${safe}_${project.metadata.date}.avproj.json`);
    showToast(isZh ? '已匯出 .avproj.json 專案備份檔' : 'Exported .avproj.json project file');
    onClose();
  };

  const handleOpenFromLocalDisk = async () => {
    if (!canNativeDisk) {
      importInputRef.current?.click();
      return;
    }
    try {
      const res = await openProjectFromLocalDisk();
      if (!res) return;
      setLinkedDiskFileName(res.fileName);
      loadProject(
        res.project,
        isZh
          ? `📂 已開啟本機檔案「${res.fileName}」（Ctrl+S 可直接覆寫硬碟檔案）`
          : `📂 Opened local file "${res.fileName}" (Ctrl+S saves directly to disk)`
      );
      onClose();
    } catch (err) {
      showToast(`Open failed: ${(err as Error).message}`, true);
    }
  };

  const handleDirectSaveDisk = async () => {
    await saveCurrentToSlot();
    if (canNativeDisk && linkedDiskFileName) {
      try {
        const res = await saveProjectToLocalDisk(project, false);
        if (res) {
          showToast(
            isZh
              ? `💾 已直接覆寫本機檔案「${res.fileName}」＋ 同步 Snapshot`
              : `💾 Saved directly to "${res.fileName}" + synced Snapshot`
          );
        }
      } catch (err) {
        showToast(`Disk write error: ${(err as Error).message}`, true);
      }
    }
    onClose();
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { project: parsed, sourceVersion } = parseProjectJson(text);
      loadProject(
        parsed,
        sourceVersion === 'legacy_v5'
          ? `Successfully migrated Legacy v5.0 JSON "${parsed.metadata.name}" into v6!`
          : `Opened project "${parsed.metadata.name}"`
      );
      onClose();
    } catch (err) {
      showToast(`Import failed: ${(err as Error).message}`, true);
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadTemplate = async (templateId: string) => {
    // Auto-backup current project silently if it already has nodes so users never lose work
    const hasWork = project.rooms.some((r) => r.nodes.length > 0);
    if (hasWork && savedSlots.length === 0) {
      await saveCurrentToSlot();
    }
    loadTemplate(templateId);
    onClose();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      {/* Hidden native file input for Import JSON */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImportFileChange}
      />

      {/* Trigger Button */}
      <button
        type="button"
        onClick={onToggle}
        className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
          open
            ? 'bg-blue-600 border-blue-500 text-white shadow'
            : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
        }`}
        title={isZh ? '檔案選單：新建、載入、範本、儲存與匯出' : 'File Menu: New, Open, Templates, Save & Export'}
      >
        <span>{isZh ? '檔案' : 'File'}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-80" />
      </button>

      {/* Main Dropdown Menu */}
      {open && (
        <div className="absolute left-0 mt-1.5 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50 text-xs select-none">
          {/* New Blank Project */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={() => {
              onClose();
              onOpenNewProject();
            }}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center justify-between gap-2 text-slate-100"
          >
            <span className="flex items-center gap-2.5 font-semibold">
              <FilePlus2 className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{isZh ? '開啟新專案...' : 'New Project...'}</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">Alt+N</span>
          </button>

          {/* New from Template ▸ (Cascading Submenu) */}
          <div
            className="relative"
            onMouseEnter={() => setActiveSubmenu('templates')}
          >
            <button
              type="button"
              onClick={() =>
                setActiveSubmenu(activeSubmenu === 'templates' ? null : 'templates')
              }
              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 ${
                activeSubmenu === 'templates'
                  ? 'bg-slate-800 text-white'
                  : 'hover:bg-slate-800 text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 font-semibold">
                <LayoutTemplate className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{isZh ? '由範本建立' : 'New from Template'}</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {activeSubmenu === 'templates' && (
              <div className="absolute left-full top-0 ml-1 w-80 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50 max-h-[75vh] overflow-y-auto">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400 border-b border-slate-800">
                  {isZh ? '標準房型 & 專案範本庫' : 'Project & Room Templates'}
                </div>
                {PROJECT_TEMPLATES.map((tpl) => (
                  <button
                    type="button"
                    key={tpl.id}
                    onClick={() => handleLoadTemplate(tpl.id)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800 border-b border-slate-800/50 last:border-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{tpl.name}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                        {tpl.badge}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{tpl.subtitle}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 my-1" />

          {/* Open / Load Saved Projects ▸ (Cascading Submenu) */}
          <div
            className="relative"
            onMouseEnter={() => setActiveSubmenu('load')}
          >
            <button
              type="button"
              onClick={() => setActiveSubmenu(activeSubmenu === 'load' ? null : 'load')}
              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 ${
                activeSubmenu === 'load'
                  ? 'bg-slate-800 text-white'
                  : 'hover:bg-slate-800 text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 font-semibold">
                <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{isZh ? '載入已儲存專案' : 'Open / Load Project'}</span>
              </span>
              <span className="flex items-center gap-1">
                {savedSlots.length > 0 && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
                    {savedSlots.length}
                  </span>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </span>
            </button>

            {activeSubmenu === 'load' && (
              <div className="absolute left-full top-0 ml-1 w-80 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50 max-h-[70vh] overflow-y-auto">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400 border-b border-slate-800 flex items-center justify-between">
                  <span>{isZh ? '本地已存專案 (Saved Snapshots)' : 'Saved Local Projects'}</span>
                  <span className="font-mono">{savedSlots.length}</span>
                </div>

                {savedSlots.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                    {isZh
                      ? '暫時未有已存專案，按 Ctrl+S 即可存檔！'
                      : 'No saved projects yet. Press Ctrl+S to save a snapshot.'}
                  </div>
                ) : (
                  savedSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot.slotId}
                      onClick={() => {
                        loadFromSlot(slot.slotId);
                        onClose();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-800 border-b border-slate-800/50 last:border-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 truncate">{slot.name}</span>
                        <span className="text-[9px] font-mono text-cyan-400 shrink-0">
                          {slot.dwg}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>
                          {slot.roomCount}R • {slot.nodeCount} units •{' '}
                          {new Date(slot.savedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </button>
                  ))
                )}

                <div className="border-t border-slate-800 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProjectManager();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-800 text-cyan-400 font-semibold text-[11px]"
                  >
                    {isZh ? '管理所有專案與存檔...' : 'Manage Saved Projects...'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Open from Local Hard Disk (Direct Read/Write in Chrome/Edge) */}
          {canNativeDisk && (
            <button
              type="button"
              onMouseEnter={() => setActiveSubmenu(null)}
              onClick={handleOpenFromLocalDisk}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5 text-emerald-300 font-semibold"
            >
              <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {isZh ? '開啟電腦硬碟專案 (直存模式)...' : 'Open Local Disk File (Direct Save)...'}
              </span>
            </button>
          )}

          {/* Import JSON File directly */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={() => importInputRef.current?.click()}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5 text-slate-200"
          >
            <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{isZh ? '匯入專案檔 (.json / v5.0)...' : 'Import Project (.json / v5)...'}</span>
          </button>

          <div className="border-t border-slate-800 my-1" />

          {/* Save Snapshot / Direct Disk Save */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={handleDirectSaveDisk}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center justify-between gap-2 text-slate-100"
          >
            <span className="flex items-center gap-2.5 font-semibold truncate">
              <Save className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">
                {linkedDiskFileName
                  ? isZh
                    ? `直接儲存 (${linkedDiskFileName})`
                    : `Save (${linkedDiskFileName})`
                  : isZh
                    ? '儲存專案快照'
                    : 'Save Snapshot'}
              </span>
            </span>
            <span className="text-[10px] font-mono text-slate-500 shrink-0">Ctrl+S</span>
          </button>

          {/* Save Project As (.avproj.json) */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={handleExportProjectJson}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5 text-slate-200"
          >
            <FileJson className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{isZh ? '另存專案檔 (.avproj.json)' : 'Save As (.avproj.json)'}</span>
          </button>

          <div className="border-t border-slate-800 my-1" />

          {/* Smart Auto-Gen Room */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={() => {
              onClose();
              onOpenAutoGen();
            }}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5 text-cyan-300 font-semibold"
          >
            <Wand2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{isZh ? '✨ 智能生圖 (尺寸 → Schematic)' : '✨ Smart Auto-Gen Room...'}</span>
          </button>

          {/* Project Info & Multi-Room Manager */}
          <button
            type="button"
            onMouseEnter={() => setActiveSubmenu(null)}
            onClick={() => {
              onClose();
              onOpenProjectManager();
            }}
            className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5 text-slate-200"
          >
            <Settings2 className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{isZh ? '專案資料與多房間管理...' : 'Project Properties & Rooms...'}</span>
          </button>

          <div className="border-t border-slate-800 my-1" />

          {/* Export ▸ (Cascading Submenu) */}
          <div
            className="relative"
            onMouseEnter={() => setActiveSubmenu('export')}
          >
            <button
              type="button"
              onClick={() => setActiveSubmenu(activeSubmenu === 'export' ? null : 'export')}
              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 ${
                activeSubmenu === 'export'
                  ? 'bg-slate-800 text-white'
                  : 'hover:bg-slate-800 text-amber-300 font-semibold'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{isZh ? '匯出標書及圖紙' : 'Export Package'}</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {activeSubmenu === 'export' && (
              <div className="absolute left-full bottom-0 ml-1 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportZip();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-amber-500/15 flex items-center gap-2.5 border-b border-slate-800"
                >
                  <Archive className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold text-amber-300">Full Tender Pack (.ZIP)</div>
                    <div className="text-[10px] text-slate-400">DOCX + O&amp;M + XLSX + A3 PDF + CLI</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportDocx('tender');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>University Tender Spec (.DOCX)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportDocx('om');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileText className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>User Guide &amp; O&amp;M Manual (.DOCX)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportXlsx();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Budget, Inventory &amp; Cable (.XLSX)</span>
                </button>
                <div className="border-t border-slate-800 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportPdf();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>3-Sheet A3 CAD Package (.PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportSvg();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Active Room Schematic (.SVG)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
