import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  ListChecks,
  Minus,
  Plus,
  Ruler,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  computeRoomAdvisory,
  generateRoomSchematic,
  parseTextItemList,
  suggestItemsForRoom,
  type SuggestedLineItem,
  type VenueType,
} from '../../engine/roomGenerator';
import { formatHKD } from '../../engine/budget';
import { useAVStore } from '../../store/useAVStore';
import { AVDeviceIcon } from '../icons/AVDeviceIcon';

interface AutoSchematicModalProps {
  open: boolean;
  onClose: () => void;
}

const VENUE_OPTIONS: Array<{ id: VenueType; zh: string; en: string }> = [
  { id: 'active_learning', zh: '互動分組教室 (TBL Active Learning)', en: 'Active Learning (TBL)' },
  { id: 'lecture_theatre', zh: '大學演講廳 (Lecture Theatre)', en: 'Lecture Theatre' },
  { id: 'seminar_classroom', zh: '標準課室 / 研討室 (Classroom)', en: 'Seminar / Classroom' },
  { id: 'boardroom', zh: '混合會議室 (Executive Boardroom)', en: 'Hybrid Boardroom' },
  { id: 'auditorium', zh: '大型禮堂 (Grand Auditorium)', en: 'Grand Auditorium' },
  { id: 'divisible_room', zh: '活動屏風多功能廳 (Divisible Room)', en: 'Divisible Room A/B' },
];

export function AutoSchematicModal({ open, onClose }: AutoSchematicModalProps) {
  const { project, catalog, uiLang, loadProject, setActiveView } = useAVStore();
  const isZh = uiLang === 'zh';

  const [code, setCode] = useState('LIB-E-03');
  const [name, setName] = useState('Libratorium-E New Teaching Studio');
  const [floor, setFloor] = useState('1/F East Wing');
  const [lengthM, setLengthM] = useState(12);
  const [widthM, setWidthM] = useState(9);
  const [capacity, setCapacity] = useState(80);
  const [venueType, setVenueType] = useState<VenueType>('active_learning');
  const [autoAddGlue, setAutoAddGlue] = useState(true);
  const [replaceActive, setReplaceActive] = useState(false);

  const [inputMode, setInputMode] = useState<'list' | 'paste'>('list');
  const [items, setItems] = useState<SuggestedLineItem[]>(() =>
    suggestItemsForRoom(12, 9, 80, 'active_learning')
  );
  const [addModelId, setAddModelId] = useState('display_tv');
  const [pasteText, setPasteText] = useState(
    `1x 165" LED Wall\n2x 75" Commercial TV\n1x Room PC\n1x Crestron AirMedia\n2x PTZ Camera\n2x Shure MXA920 Ceiling Mic\n2x Wireless Handheld Mic\n1x Shure ULXD4Q\n1x Extron DMP128\n1x Crestron CP4N\n1x Touch Panel`
  );

  const advisory = useMemo(
    () => computeRoomAdvisory(lengthM, widthM, capacity, venueType),
    [lengthM, widthM, capacity, venueType]
  );

  const parsedPaste = useMemo(
    () => parseTextItemList(pasteText, catalog),
    [pasteText, catalog]
  );

  const activeItems = inputMode === 'list' ? items : parsedPaste.matched;

  const estHardwareCost = useMemo(() => {
    return activeItems.reduce((sum, it) => {
      const c = catalog.find((x) => x.typeId === it.typeId);
      return sum + (c?.price || 0) * it.qty;
    }, 0);
  }, [activeItems, catalog]);

  if (!open) return null;

  const handleAutoSuggest = () => {
    setItems(suggestItemsForRoom(lengthM, widthM, capacity, venueType));
    setInputMode('list');
  };

  const updateItemQty = (id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((it) => (it.id === id ? { ...it, qty: Math.max(0, Math.min(12, it.qty + delta)) } : it))
        .filter((it) => it.qty > 0)
    );
  };

  const handleAddModel = () => {
    setItems((prev) => {
      const existing = prev.find((i) => i.typeId === addModelId);
      if (existing) {
        return prev.map((i) => (i.typeId === addModelId ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { id: `add_${Date.now()}`, typeId: addModelId, qty: 1 }];
    });
  };

  const handleGenerate = () => {
    const newRoom = generateRoomSchematic(
      {
        code,
        name,
        floor,
        lengthMeters: lengthM,
        widthMeters: widthM,
        capacity,
        venueType,
        items: activeItems,
        autoAddGlue,
      },
      catalog
    );

    const nextRooms = replaceActive
      ? project.rooms.map((r) => (r.id === project.activeRoomId ? { ...newRoom, id: r.id } : r))
      : [...project.rooms, newRoom];

    const nextActiveId = replaceActive ? project.activeRoomId : newRoom.id;

    loadProject(
      {
        ...project,
        rooms: nextRooms,
        activeRoomId: nextActiveId,
      },
      isZh
        ? `✨ 已自動生成「${newRoom.code} ${newRoom.name}」系統圖（${newRoom.nodes.length} 部設備、${newRoom.cables.length} 條自動連線）！`
        : `✨ Generated "${newRoom.code} ${newRoom.name}" schematic (${newRoom.nodes.length} devices, ${newRoom.cables.length} auto-wired runs)!`
    );
    setActiveView('canvas');
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-cyan-400" />
              <span>
                {isZh
                  ? '智能房型 → 一鍵自動生成 AV Schematic 圖 (100% 離線免 API)'
                  : 'Smart Room-to-Schematic Auto-Generator (100% Offline)'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isZh
                ? '輸入場地尺寸、座位人數同建議設備清單，系統自動計算線長、派 VLAN IP、佈局 Zones 並完成全部訊號連線！'
                : 'Provide room size, seating capacity & suggested item list — automatically wires Video/Audio/Dante/Control, scales cable lengths & builds ready-to-tender drawings.'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 2 Columns */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* LEFT 5 COLS: Room Dimensions & Sizing Intelligence */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5" />
                <span>{isZh ? '1. 場地尺寸與座位人數' : '1. Room Dimensions & Capacity'}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '房間編號' : 'Room Code'}
                  </label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-cyan-300"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '房間名稱' : 'Room Name'}
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '場地類型' : 'Venue Type'}
                </label>
                <select
                  value={venueType}
                  onChange={(e) => setVenueType(e.target.value as VenueType)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  {VENUE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {isZh ? v.zh : v.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '長度 Length (m)' : 'Length (m)'}
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={lengthM}
                    onChange={(e) => setLengthM(Number(e.target.value) || 8)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isZh ? '闊度 Width (m)' : 'Width (m)'}
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={50}
                    value={widthM}
                    onChange={(e) => setWidthM(Number(e.target.value) || 6)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                    <Users className="w-3 h-3 text-cyan-400" />
                    <span>{isZh ? '人數 (Pax)' : 'Seats (Pax)'}</span>
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={1000}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value) || 30)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-emerald-300 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {isZh ? '樓層 / 翼座' : 'Floor / Wing'}
                </label>
                <input
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
                />
              </div>

              <button
                onClick={handleAutoSuggest}
                className="w-full py-2 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/35 text-indigo-300 border border-indigo-500/40 font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isZh
                    ? '按上述尺寸及人數重新推薦建議清單'
                    : 'Auto-Suggest Item List from Room Size'}
                </span>
              </button>
            </div>

            {/* Live AVIXA Engineering Advisory Card */}
            <div className="bg-cyan-950/30 border border-cyan-500/30 rounded-xl p-3.5 space-y-2">
              <div className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                {isZh ? 'AVIXA 場地工程自動評估' : 'Live AVIXA Room Sizing Advisory'}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center font-mono">
                <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[9px] text-slate-400">{isZh ? '面積' : 'Area'}</div>
                  <div className="text-sm font-bold text-white">{advisory.areaSqm} m²</div>
                </div>
                <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[9px] text-slate-400">{isZh ? '最遠視距' : 'Max View'}</div>
                  <div className="text-sm font-bold text-cyan-300">{advisory.maxViewingMeters}m</div>
                </div>
                <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[9px] text-slate-400">{isZh ? '建議架構' : 'Arch'}</div>
                  <div className="text-[10px] font-bold text-emerald-300 mt-0.5">
                    {advisory.recommendedArchitecture.split(' ')[0]}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{advisory.summary}</p>
            </div>

            {/* Generation Options */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAddGlue}
                  onChange={(e) => setAutoAddGlue(e.target.checked)}
                  className="mt-0.5 accent-cyan-500"
                />
                <span className="text-[11px] text-slate-200 leading-snug">
                  {isZh
                    ? '自動補齊必要系統配套（如欠缺 PoE Switch、LED Sending Box、Audio DSP 或機櫃 UPS）'
                    : 'Auto-complete missing core glue hardware (PoE Switch, LED Processor, Audio DSP, UPS)'}
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceActive}
                  onChange={(e) => setReplaceActive(e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-[11px] text-slate-400">
                  {isZh
                    ? '覆蓋目前房間（不勾選則新增為獨立新房間分頁）'
                    : 'Replace active room (unchecked creates a new room tab)'}
                </span>
              </label>
            </div>
          </div>

          {/* RIGHT 7 COLS: Suggested Item List (Visual Stepper OR Paste Free Text) */}
          <div className="lg:col-span-7 flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                <button
                  onClick={() => setInputMode('list')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 ${
                    inputMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>{isZh ? `建議設備清單 (${items.length})` : `Item List (${items.length})`}</span>
                </button>
                <button
                  onClick={() => setInputMode('paste')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 ${
                    inputMode === 'paste' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>{isZh ? '直接貼上文字清單' : 'Paste Text List'}</span>
                </button>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-bold">
                {isZh ? '估算硬件:' : 'Est. HW:'} {formatHKD(estHardwareCost)}
              </span>
            </div>

            {inputMode === 'list' ? (
              <div className="flex-1 flex flex-col p-3.5 space-y-3 overflow-hidden">
                {/* Add extra catalog item bar */}
                <div className="flex items-center gap-2">
                  <select
                    value={addModelId}
                    onChange={(e) => setAddModelId(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {catalog.map((c) => (
                      <option key={c.typeId} value={c.typeId}>
                        [{c.category.toUpperCase()}] {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAddModel}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> {isZh ? '加入' : 'Add'}
                  </button>
                </div>

                {/* Items List */}
                <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[380px] pr-1">
                  {items.map((it) => {
                    const cat = catalog.find((c) => c.typeId === it.typeId);
                    if (!cat) return null;
                    return (
                      <div
                        key={it.id}
                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <AVDeviceIcon
                            typeId={cat.typeId}
                            name={cat.name}
                            category={cat.category}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {cat.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {formatHKD(cat.price)} × {it.qty} ={' '}
                              <span className="text-emerald-400">
                                {formatHKD(cat.price * it.qty)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => updateItemQty(it.id, -1)}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono font-bold text-white">
                            {it.qty}
                          </span>
                          <button
                            onClick={() => updateItemQty(it.id, 1)}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => updateItemQty(it.id, -99)}
                            className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col p-3.5 space-y-3">
                <div className="text-[11px] text-slate-400">
                  {isZh
                    ? '直接貼上你嘅設備清單（支援中英文、每行一項，例如 "2x Shure MXA920"、"2部 75吋電視"、"1x CP4N"）：'
                    : 'Paste your suggested equipment list (one per line, e.g. "2x Shure MXA920", "2x 75\\" TV", "1x CP4N"): '}
                </div>
                <textarea
                  rows={8}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl p-3 font-mono text-xs text-slate-100 focus:outline-none"
                />
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1.5 max-h-44 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isZh
                        ? `即時識別到 ${parsedPaste.matched.length} 種設備（共 ${parsedPaste.matched.reduce((s, m) => s + m.qty, 0)} 部）`
                        : `Matched ${parsedPaste.matched.length} equipment models (${parsedPaste.matched.reduce((s, m) => s + m.qty, 0)} total units)`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedPaste.matched.map((m) => {
                      const c = catalog.find((x) => x.typeId === m.typeId);
                      return (
                        <span
                          key={m.id}
                          className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] text-cyan-300"
                        >
                          {m.qty}× {c?.name.split('(')[0].trim()}
                        </span>
                      );
                    })}
                  </div>
                  {parsedPaste.unmatchedLines.length > 0 && (
                    <div className="text-[10px] text-amber-300 pt-1">
                      Unmatched: {parsedPaste.unmatchedLines.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            {isZh
              ? `將生成 ${activeItems.reduce((s, i) => s + i.qty, 0)} 部主設備${autoAddGlue ? ' + 自動配套' : ''}，並自動完成所有 Video / Dante / Control 接線。`
              : `Will place ${activeItems.reduce((s, i) => s + i.qty, 0)} items${autoAddGlue ? ' + core glue hardware' : ''} and auto-wire all signals.`}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              {isZh ? '取消' : 'Cancel'}
            </button>
            <button
              disabled={activeItems.length === 0}
              onClick={handleGenerate}
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-cyan-500/25"
            >
              <Wand2 className="w-4 h-4" />
              <span>{isZh ? '✨ 一鍵自動生成 Schematic 圖' : '✨ Auto-Generate Schematic'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
