import { useRef, useState } from 'react';
import {
  Copy,
  Database,
  Download,
  FolderOpen,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { SIGNAL_TYPE_LIST } from '../../data/signals';
import {
  generateRoomFromBriefWithAI,
  polishTenderNarrativeWithAI,
} from '../../engine/aiCopilot';
import { parseProjectJson } from '../../exporters/legacyImporter';
import { useAVStore } from '../../store/useAVStore';
import type { CatalogItem, EquipmentCategory, SignalType } from '../../types/av';

export type ActiveModalType = null | 'project' | 'customDevice' | 'catalog' | 'ai';

interface ProjectModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
}

export function ProjectModals({ activeModal, onClose }: ProjectModalsProps) {
  const {
    project,
    catalog,
    savedSlots,
    aiSettings,
    updateMetadata,
    addRoom,
    duplicateRoom,
    deleteRoom,
    setActiveRoom,
    saveCurrentToSlot,
    loadFromSlot,
    deleteSlot,
    loadProject,
    addCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    resetCatalog,
    importCatalog,
    bulkUpdateCatalogPrices,
    updateAiSettings,
    showToast,
  } = useAVStore();

  // Room creation state
  const [newRoomCode, setNewRoomCode] = useState('LIB-E-03');
  const [newRoomName, setNewRoomName] = useState('Seminar Room');
  const [newRoomFloor, setNewRoomFloor] = useState('1/F');
  const [newRoomCap, setNewRoomCap] = useState(40);

  // Custom device state
  const [devName, setDevName] = useState('');
  const [devCat, setDevCat] = useState<EquipmentCategory>('video');
  const [devRu, setDevRu] = useState(1);
  const [devPrice, setDevPrice] = useState(12000);
  const [devPower, setDevPower] = useState(45);
  const [devPoe, setDevPoe] = useState(0);
  const [devInCount, setDevInCount] = useState(2);
  const [devInType, setDevInType] = useState<SignalType>('HDMI');
  const [devOutCount, setDevOutCount] = useState(2);
  const [devOutType, setDevOutType] = useState<SignalType>('HDMI');
  const [devGenericTitle, setDevGenericTitle] = useState('');

  // Catalog search
  const [catQuery, setCatQuery] = useState('');
  const importProjInputRef = useRef<HTMLInputElement>(null);
  const importCatInputRef = useRef<HTMLInputElement>(null);
  const importPriceCsvRef = useRef<HTMLInputElement>(null);

  // AI Copilot state
  const [aiBrief, setAiBrief] = useState(
    '100-seat university active learning classroom with 165-inch LED wall, lectern PC, USB-C BYOD, Crestron NVX AVoIP, Shure MXA920 ceiling mic, Netgear M4250 PoE switch, and Dante ceiling speakers.'
  );
  const [aiBusy, setAiBusy] = useState(false);

  if (!activeModal) return null;

  const handleImportProjectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleExportProjectJson = () => {
    const safe = (project.metadata.dwg || 'AV-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    saveAs(blob, `${safe}_${project.metadata.date}.avproj.json`);
    showToast('Exported .avproj.json project file');
  };

  const handleCreateCustomDevice = () => {
    if (!devName.trim()) {
      showToast('Please enter a device name.', true);
      return;
    }
    const item: CatalogItem = {
      typeId: `custom_${Date.now().toString(36)}`,
      category: devCat,
      name: devName.trim(),
      ru: devRu,
      poeWatts: devPoe,
      powerWatts: devPower,
      price: devPrice,
      resCap: devCat === 'video' ? '4K60' : 'N/A',
      bwGbps: devCat === 'video' ? 0.5 : 0,
      inputs: Array.from({ length: devInCount }).map((_, i) => ({
        name: `${devInType} In ${i + 1}`,
        type: devInType,
      })),
      outputs: Array.from({ length: devOutCount }).map((_, i) => ({
        name: `${devOutType} Out ${i + 1}`,
        type: devOutType,
      })),
      genericSpec: devGenericTitle.trim()
        ? {
            genericTitle: devGenericTitle.trim(),
            funcDesc:
              'Commercial-grade institutional AV unit engineered for continuous 24/7 operation.',
            perfSpec: 'Shall satisfy all minimum interface and performance standards specified herein.',
          }
        : undefined,
    };
    addCatalogItem(item);
    setDevName('');
    setDevGenericTitle('');
    onClose();
  };

  const handleAiGenerateRoom = async () => {
    if (!aiSettings.apiKey.trim()) {
      showToast('Please enter your Gemini API Key first (stored locally in your browser only).', true);
      return;
    }
    setAiBusy(true);
    try {
      const room = await generateRoomFromBriefWithAI(
        aiSettings.apiKey,
        aiSettings.model,
        aiBrief,
        catalog
      );
      const next = {
        ...project,
        rooms: [...project.rooms, room],
        activeRoomId: room.id,
      };
      loadProject(next, `✨ AI generated starter room "${room.code} — ${room.name}"!`);
      onClose();
    } catch (e) {
      showToast(`AI Error: ${(e as Error).message}`, true);
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiPolishNarrative = async () => {
    if (!aiSettings.apiKey.trim()) {
      showToast('Please enter your Gemini API Key first.', true);
      return;
    }
    setAiBusy(true);
    try {
      const narrative = await polishTenderNarrativeWithAI(
        aiSettings.apiKey,
        aiSettings.model,
        project,
        catalog
      );
      updateMetadata({ overviewNarrative: narrative });
      showToast('✨ Polished University Tender Executive Overview Narrative!');
      onClose();
    } catch (e) {
      showToast(`AI Error: ${(e as Error).message}`, true);
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            {activeModal === 'project' && (
              <>
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <span>Project Info, Multi-Room Manager & Save / Import (v5 & v6)</span>
              </>
            )}
            {activeModal === 'customDevice' && (
              <>
                <Plus className="w-4 h-4 text-cyan-400" />
                <span>Create Custom AV Equipment Model</span>
              </>
            )}
            {activeModal === 'catalog' && (
              <>
                <Database className="w-4 h-4 text-cyan-400" />
                <span>Company Equipment Catalog Manager ({catalog.length} Models)</span>
              </>
            )}
            {activeModal === 'ai' && (
              <>
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Optional BYOK AI Copilot (Gemini)</span>
              </>
            )}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* ===================================================== */}
          {/* 1. PROJECT & MULTI-ROOM MANAGER */}
          {/* ===================================================== */}
          {activeModal === 'project' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">Project Name</label>
                  <input
                    type="text"
                    value={project.metadata.name}
                    onChange={(e) => updateMetadata({ name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Tender Ref No.</label>
                  <input
                    type="text"
                    value={project.metadata.tenderRef}
                    onChange={(e) => updateMetadata({ tenderRef: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 font-mono text-amber-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Client / University</label>
                  <input
                    type="text"
                    value={project.metadata.client}
                    onChange={(e) => updateMetadata({ client: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Building / Wing</label>
                  <input
                    type="text"
                    value={project.metadata.building}
                    onChange={(e) => updateMetadata({ building: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Author / Engineer</label>
                  <input
                    type="text"
                    value={project.metadata.author}
                    onChange={(e) => updateMetadata({ author: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Section 1 Tender Overview Narrative
                  </label>
                  <textarea
                    rows={3}
                    value={project.metadata.overviewNarrative}
                    onChange={(e) => updateMetadata({ overviewNarrative: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200"
                  />
                </div>
              </div>

              {/* Multi-Room Manager */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                  Rooms / System Sheets in Project ({project.rooms.length})
                </div>
                <div className="space-y-1.5">
                  {project.rooms.map((r) => (
                    <div
                      key={r.id}
                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                        r.id === project.activeRoomId
                          ? 'bg-blue-600/15 border-blue-500/50'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div
                        onClick={() => setActiveRoom(r.id)}
                        className="cursor-pointer flex-1 min-w-0"
                      >
                        <span className="font-mono font-bold text-cyan-300 mr-2">{r.code}</span>
                        <span className="font-semibold text-white">{r.name}</span>
                        <span className="text-slate-400 ml-2">
                          ({r.floor}, {r.capacity} pax • {r.nodes.length} units)
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => duplicateRoom(r.id)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          title="Duplicate Room"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteRoom(r.id)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          title="Delete Room"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-800">
                  <input
                    value={newRoomCode}
                    onChange={(e) => setNewRoomCode(e.target.value)}
                    placeholder="Code"
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 font-mono text-cyan-300"
                  />
                  <input
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="New Room Name"
                    className="col-span-5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                  <input
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    placeholder="Floor"
                    className="col-span-2 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200"
                  />
                  <input
                    type="number"
                    value={newRoomCap}
                    onChange={(e) => setNewRoomCap(Number(e.target.value) || 0)}
                    placeholder="Pax"
                    className="col-span-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 font-mono text-slate-200"
                  />
                  <button
                    onClick={() => addRoom(newRoomName, newRoomCode, newRoomFloor, newRoomCap)}
                    className="col-span-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-lg flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Room
                  </button>
                </div>
              </div>

              {/* File Save / Legacy v5 Import / Local Snapshots */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                    Local Snapshots & File Import / Export
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => saveCurrentToSlot()}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Snapshot
                    </button>
                    <button
                      onClick={handleExportProjectJson}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Export .avproj.json
                    </button>
                    <input
                      ref={importProjInputRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={handleImportProjectFile}
                    />
                    <button
                      onClick={() => importProjInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-semibold flex items-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import v5.0 / v6 JSON
                    </button>
                  </div>
                </div>

                {savedSlots.length === 0 ? (
                  <div className="text-slate-500 text-center py-4">
                    No saved snapshots yet. Click &quot;Save Snapshot&quot; to archive to local IndexedDB.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {savedSlots.map((slot) => (
                      <div
                        key={slot.slotId}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            <span className="font-mono text-cyan-300 mr-2">{slot.dwg}</span>
                            {slot.name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {slot.roomCount} room(s) • {slot.nodeCount} units • Saved{' '}
                            {new Date(slot.savedAt).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              loadFromSlot(slot.slotId);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                          >
                            Load
                          </button>
                          <button
                            onClick={() => deleteSlot(slot.slotId)}
                            className="p-1.5 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ===================================================== */}
          {/* 2. CUSTOM DEVICE CREATOR */}
          {/* ===================================================== */}
          {activeModal === 'customDevice' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Brand & Model Name (Internal / PM Reference)
                  </label>
                  <input
                    type="text"
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    placeholder="e.g. Q-SYS Core 110f v2 (24x24 DSP + Dante)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-emerald-400 mb-1">
                    Brand-Neutral University Tender Title (Optional — auto-generated if left blank)
                  </label>
                  <input
                    type="text"
                    value={devGenericTitle}
                    onChange={(e) => setDevGenericTitle(e.target.value)}
                    placeholder="e.g. Rackmount Digital Audio Signal Processor with 24-Channel AEC & Dante"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-emerald-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                  <select
                    value={devCat}
                    onChange={(e) => setDevCat(e.target.value as EquipmentCategory)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="video">Video</option>
                    <option value="audio">Audio</option>
                    <option value="network">Network</option>
                    <option value="control">Control</option>
                    <option value="power">Power / UPS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Unit Price (HKD)</label>
                  <input
                    type="number"
                    value={devPrice}
                    onChange={(e) => setDevPrice(Number(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-emerald-400"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 md:col-span-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Rack Units (RU)</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={devRu}
                      onChange={(e) => setDevRu(Number(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Power (W)</label>
                    <input
                      type="number"
                      value={devPower}
                      onChange={(e) => setDevPower(Number(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">PoE Draw (W)</label>
                    <input
                      type="number"
                      value={devPoe}
                      onChange={(e) => setDevPoe(Number(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Input Count</label>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={devInCount}
                      onChange={(e) => setDevInCount(Number(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Input Signal</label>
                    <select
                      value={devInType}
                      onChange={(e) => setDevInType(e.target.value as SignalType)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5"
                    >
                      {SIGNAL_TYPE_LIST.map((s) => (
                        <option key={s.type} value={s.type}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Output Count</label>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={devOutCount}
                      onChange={(e) => setDevOutCount(Number(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Output Signal</label>
                    <select
                      value={devOutType}
                      onChange={(e) => setDevOutType(e.target.value as SignalType)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5"
                    >
                      {SIGNAL_TYPE_LIST.map((s) => (
                        <option key={s.type} value={s.type}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateCustomDevice}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
                >
                  Save to Equipment Catalog
                </button>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* 3. CATALOG MANAGER */}
          {/* ===================================================== */}
          {activeModal === 'catalog' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={catQuery}
                  onChange={(e) => setCatQuery(e.target.value)}
                  placeholder="Filter catalog models..."
                  className="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(catalog, null, 2)], {
                        type: 'application/json',
                      });
                      saveAs(blob, `av_equipment_catalog_${catalog.length}_models.json`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON
                  </button>
                  <input
                    ref={importCatInputRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const arr = JSON.parse(await file.text());
                        if (Array.isArray(arr)) importCatalog(arr);
                      } catch {
                        showToast('Invalid catalog JSON', true);
                      } finally {
                        e.target.value = '';
                      }
                    }}
                  />
                  <input
                    ref={importPriceCsvRef}
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const raw = await file.text();
                        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                        const updates: Array<{ match: string; price: number }> = [];
                        lines.forEach((line) => {
                          const cols = line.split(/[,\t;]+/).map((c) => c.replace(/^"|"$/g, '').trim());
                          if (cols.length < 2) return;
                          const priceVal = Number(cols[cols.length - 1].replace(/[^0-9.]/g, ''));
                          if (Number.isFinite(priceVal) && priceVal > 0 && cols[0].length >= 2) {
                            updates.push({ match: cols[0], price: priceVal });
                          }
                        });
                        if (updates.length === 0) {
                          showToast('No valid "Model, Price" rows found in CSV.', true);
                        } else {
                          bulkUpdateCatalogPrices(updates);
                        }
                      } catch {
                        showToast('Failed to read vendor price CSV.', true);
                      } finally {
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    onClick={() => importPriceCsvRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 flex items-center gap-1 font-semibold"
                    title="Upload vendor price list CSV (format: ModelName, HKDPrice per line)"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import Price CSV
                  </button>
                  <button
                    onClick={() => importCatInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import JSON
                  </button>
                  <button
                    onClick={resetCatalog}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
                  </button>
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Model Name</th>
                      <th className="px-3 py-2 text-right">HKD Rate</th>
                      <th className="px-3 py-2 text-center">RU</th>
                      <th className="px-3 py-2 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {catalog
                      .filter(
                        (c) =>
                          !catQuery.trim() ||
                          c.name.toLowerCase().includes(catQuery.toLowerCase()) ||
                          c.typeId.toLowerCase().includes(catQuery.toLowerCase())
                      )
                      .map((item) => (
                        <tr key={item.typeId} className="hover:bg-slate-800/40">
                          <td className="px-3 py-1.5 font-mono text-[10px] text-cyan-300 uppercase">
                            {item.category}
                          </td>
                          <td className="px-3 py-1.5 text-slate-200">{item.name}</td>
                          <td className="px-3 py-1.5 text-right">
                            <input
                              type="number"
                              value={item.price}
                              onChange={(e) =>
                                updateCatalogItem(item.typeId, {
                                  price: Number(e.target.value) || 0,
                                })
                              }
                              className="w-24 text-right bg-slate-950 border border-slate-700 rounded px-2 py-0.5 font-mono text-emerald-400"
                            />
                          </td>
                          <td className="px-3 py-1.5 text-center font-mono text-slate-400">
                            {item.ru}U
                          </td>
                          <td className="px-3 py-1.5 text-center">
                            <button
                              onClick={() => deleteCatalogItem(item.typeId)}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5 mx-auto" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* 4. OPTIONAL BYOK AI COPILOT */}
          {/* ===================================================== */}
          {activeModal === 'ai' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-purple-200 text-xs leading-relaxed">
                <strong>100% Optional BYOK (Bring Your Own Key):</strong> Core AV Topology Studio works completely offline with zero API calls. If you enter your own Gemini API key below (saved strictly in your local browser), you unlock AI room generation and formal University Tender prose polishing.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Gemini API Key (Local Browser Only)
                  </label>
                  <input
                    type="password"
                    value={aiSettings.apiKey}
                    onChange={(e) => updateAiSettings({ apiKey: e.target.value })}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-cyan-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Gemini Model</label>
                  <input
                    type="text"
                    value={aiSettings.model}
                    onChange={(e) => updateAiSettings({ model: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span>1. Room Brief → Starter Topology</span>
                  </div>
                  <textarea
                    rows={4}
                    value={aiBrief}
                    onChange={(e) => setAiBrief(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-200 text-xs"
                  />
                  <button
                    disabled={aiBusy}
                    onClick={handleAiGenerateRoom}
                    className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-semibold"
                  >
                    {aiBusy ? 'Generating Topology...' : 'Generate New Room Sheet'}
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      <span>2. Polish Tender Executive Overview</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed">
                      Analyzes all rooms and generic brand-neutral equipment in your current project and drafts a polished Hong Kong University tender Section 1 overview for your .DOCX export.
                    </p>
                  </div>
                  <button
                    disabled={aiBusy}
                    onClick={handleAiPolishNarrative}
                    className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold"
                  >
                    {aiBusy ? 'Polishing Narrative...' : 'Polish Section 1 Narrative'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
