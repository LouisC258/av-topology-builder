import React, { useEffect, useState } from 'react';
import {
  FilePlus2,
  LayoutTemplate,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { PROJECT_TEMPLATES, buildEmptyProject } from '../../data/templates';
import { useAVStore } from '../../store/useAVStore';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchAutoGen: () => void;
}

type StartMode = 'blank' | 'template' | 'autogen';

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  onClose,
  onLaunchAutoGen,
}) => {
  const { catalog, uiLang, loadProject, saveCurrentToSlot, setActiveView } = useAVStore();
  const isZh = uiLang === 'zh';

  const [projectName, setProjectName] = useState('New University AV Upgrade Project');
  const [dwgNo, setDwgNo] = useState(`AV-${new Date().getFullYear()}-001`);
  const [tenderRef, setTenderRef] = useState(`EST/AV/${new Date().getFullYear()}/001`);
  const [client, setClient] = useState('Hong Kong University (Estates Office / ITSC)');
  const [building, setBuilding] = useState('Academic Building');
  const [author, setAuthor] = useState('Louis Chu');

  const [roomCode, setRoomCode] = useState('RM-101');
  const [roomName, setRoomName] = useState('New AV Classroom');
  const [roomFloor, setRoomFloor] = useState('1/F');
  const [roomCap, setRoomCap] = useState(40);

  const [startMode, setStartMode] = useState<StartMode>('blank');
  const [selectedTemplateId, setSelectedTemplateId] = useState('normal_classroom_40');
  const [backupCurrent, setBackupCurrent] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const nonBlankTemplates = PROJECT_TEMPLATES.filter((t) => t.id !== 'blank');

  const handleCreate = async () => {
    if (backupCurrent) {
      await saveCurrentToSlot();
    }

    const today = new Date().toISOString().slice(0, 10);

    if (startMode === 'template') {
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTemplateId) || PROJECT_TEMPLATES[0];
      const built = tpl.build(catalog);
      built.metadata = {
        ...built.metadata,
        name: projectName.trim() || built.metadata.name,
        dwg: dwgNo.trim() || built.metadata.dwg,
        tenderRef: tenderRef.trim() || built.metadata.tenderRef,
        client: client.trim() || built.metadata.client,
        building: building.trim() || built.metadata.building,
        author: author.trim() || built.metadata.author,
        date: today,
      };
      if (built.rooms[0]) {
        built.rooms[0] = {
          ...built.rooms[0],
          code: roomCode.trim() || built.rooms[0].code,
          name: roomName.trim() || built.rooms[0].name,
          floor: roomFloor.trim() || built.rooms[0].floor,
          capacity: roomCap || built.rooms[0].capacity,
        };
      }
      loadProject(
        built,
        isZh
          ? `✅ 已建立新專案「${built.metadata.name}」（範本：${tpl.name}）`
          : `✅ Created new project "${built.metadata.name}" from template`
      );
      setActiveView('canvas');
      onClose();
      return;
    }

    // Blank or Smart Auto-Gen starter
    const fresh = buildEmptyProject();
    fresh.metadata = {
      ...fresh.metadata,
      name: projectName.trim() || 'Untitled AV Project',
      dwg: dwgNo.trim() || 'AV-NEW-001',
      tenderRef: tenderRef.trim() || 'EST/AV/NEW/001',
      client: client.trim() || 'Hong Kong University (Estates Office)',
      building: building.trim() || 'Campus Building',
      author: author.trim() || 'Louis Chu',
      date: today,
    };
    if (fresh.rooms[0]) {
      fresh.rooms[0] = {
        ...fresh.rooms[0],
        code: roomCode.trim() || 'RM-101',
        name: roomName.trim() || 'New AV Room',
        floor: roomFloor.trim() || '1/F',
        capacity: roomCap || 40,
      };
    }

    loadProject(
      fresh,
      isZh
        ? `✅ 已開啟全新空白專案「${fresh.metadata.name}」`
        : `✅ Created blank project "${fresh.metadata.name}"`
    );
    setActiveView('canvas');
    onClose();

    if (startMode === 'autogen') {
      // Open Smart Auto-Gen immediately on the brand-new room
      window.setTimeout(() => onLaunchAutoGen(), 60);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">
              {isZh ? '新建專案 (New Project Wizard)' : 'Create New Project'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* 1. Start Mode Cards */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              {isZh ? '1. 選擇起步方式' : '1. Choose Starting Canvas'}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setStartMode('blank')}
                className={`p-3 rounded-xl border text-left transition ${
                  startMode === 'blank'
                    ? 'bg-cyan-500/15 border-cyan-400 text-white shadow'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <FilePlus2 className="w-4 h-4 text-cyan-400 mb-1.5" />
                <div className="font-bold text-xs">
                  {isZh ? '全空白畫布' : 'Blank Canvas'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {isZh ? '由零開始自由擺放設備與拉線' : 'Start clean from scratch'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStartMode('template')}
                className={`p-3 rounded-xl border text-left transition ${
                  startMode === 'template'
                    ? 'bg-indigo-500/15 border-indigo-400 text-white shadow'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <LayoutTemplate className="w-4 h-4 text-indigo-400 mb-1.5" />
                <div className="font-bold text-xs">
                  {isZh ? '由範本起步' : 'From Template'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {isZh ? '套用 40人課室 / Lecture Hall 等範本' : 'Start from a proven HK SI blueprint'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStartMode('autogen')}
                className={`p-3 rounded-xl border text-left transition ${
                  startMode === 'autogen'
                    ? 'bg-blue-500/15 border-blue-400 text-white shadow'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Wand2 className="w-4 h-4 text-blue-400 mb-1.5" />
                <div className="font-bold text-xs">
                  {isZh ? '✨ 智能生圖' : '✨ Smart Auto-Gen'}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {isZh ? '填尺寸 + 設備表即自動起全圖' : 'Auto-build from room size & list'}
                </div>
              </button>
            </div>
          </div>

          {/* Template Picker if template mode */}
          {startMode === 'template' && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-400 mb-2">
                {isZh ? '選擇標準房型範本' : 'Select Project Template'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {nonBlankTemplates.map((tpl) => {
                  const active = selectedTemplateId === tpl.id;
                  return (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`p-2 rounded-lg border text-left transition ${
                        active
                          ? 'bg-indigo-600/20 border-indigo-400'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-slate-100 truncate">{tpl.name}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                          {tpl.badge}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">{tpl.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Project Info */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isZh ? '2. 新專案資料 (Project Info)' : '2. Project Metadata'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '專案名稱 (Project Name)' : 'Project Name'}
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '圖號 (Drawing No.)' : 'Drawing No.'}
                </label>
                <input
                  type="text"
                  value={dwgNo}
                  onChange={(e) => setDwgNo(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-cyan-300"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Tender Ref No.</label>
                <input
                  type="text"
                  value={tenderRef}
                  onChange={(e) => setTenderRef(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-amber-300"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Client / University</label>
                <input
                  type="text"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Author / Engineer</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                />
              </div>
            </div>
          </div>

          {/* 3. First Room Info */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isZh ? '3. 第一間房設定 (First Room / Sheet)' : '3. First Room Setup'}
            </div>
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-3">
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '房號 (Code)' : 'Room Code'}
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-cyan-300"
                />
              </div>
              <div className="col-span-5">
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '房間名稱 (Room Name)' : 'Room Name'}
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '樓層' : 'Floor'}
                </label>
                <input
                  type="text"
                  value={roomFloor}
                  onChange={(e) => setRoomFloor(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '人數' : 'Pax'}
                </label>
                <input
                  type="number"
                  value={roomCap}
                  onChange={(e) => setRoomCap(Number(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 font-mono text-slate-200"
                />
              </div>
            </div>
          </div>

          {/* Safety Backup Toggle */}
          <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={backupCurrent}
              onChange={(e) => setBackupCurrent(e.target.checked)}
              className="rounded accent-emerald-500"
            />
            <span className="text-[11px] text-emerald-300 font-medium">
              {isZh
                ? '切換前自動幫目前專案存一個本地 Snapshot（防遺失舊圖）'
                : 'Auto-save current project snapshot to local storage before switching'}
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
          >
            {isZh ? '取消' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleCreate}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow"
          >
            {startMode === 'autogen' ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <FilePlus2 className="w-3.5 h-3.5" />
            )}
            <span>
              {startMode === 'autogen'
                ? isZh
                  ? '建立新專案並開啟智能生圖'
                  : 'Create & Launch Smart Auto-Gen'
                : isZh
                  ? '建立新專案'
                  : 'Create Project'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
