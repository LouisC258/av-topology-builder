import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRightToLine,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Pencil,
  Plus,
  PlusSquare,
  Scan,
  Search,
  Server,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { formatHKD } from '../../engine/budget';
import { getUiText } from '../../i18n/ui';
import { useAVStore } from '../../store/useAVStore';
import { AVDeviceIcon } from '../icons/AVDeviceIcon';
import type { AVCableInstance, AVNodeInstance, AVZone } from '../../types/av';

/* ========================================================================= */
/* 1. DOUBLE-CLICK / CTRL+K QUICK-ADD EQUIPMENT SPOTLIGHT                    */
/* ========================================================================= */
interface QuickAddSpotlightProps {
  open: boolean;
  flowPos: { x: number; y: number } | null;
  onClose: () => void;
}

export function QuickAddSpotlight({ open, flowPos, onClose }: QuickAddSpotlightProps) {
  const { catalog, uiLang, addNodeFromCatalog } = useAVStore();
  const t = getUiText(uiLang);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? catalog.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.typeId.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q)
        )
      : catalog;
    return list.slice(0, 12);
  }, [catalog, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  if (!open) return null;

  const commitAdd = (typeId: string) => {
    addNodeFromCatalog(
      typeId,
      flowPos ? Math.round(flowPos.x - 120) : undefined,
      flowPos ? Math.round(flowPos.y - 50) : undefined
    );
    setQuery('');
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-24 z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-slate-900 border border-cyan-500/50 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(matches.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && matches[activeIdx]) {
                e.preventDefault();
                commitAdd(matches[activeIdx].typeId);
              }
            }}
            placeholder={t.quickAddPlaceholder}
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
            ESC
          </span>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
          {matches.map((item, idx) => (
            <button
              key={item.typeId}
              onClick={() => commitAdd(item.typeId)}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition ${
                idx === activeIdx ? 'bg-cyan-600/20 text-white' : 'hover:bg-slate-800/60 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AVDeviceIcon
                  typeId={item.typeId}
                  name={item.name}
                  category={item.category}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.name}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    {item.category.toUpperCase()} • {item.inputs.length} IN / {item.outputs.length} OUT
                    {item.ru > 0 ? ` • ${item.ru}U` : ''}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                {formatHKD(item.price)}
              </span>
            </button>
          ))}
          {matches.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">No matching equipment.</div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 2. UNIVERSAL 4-TARGET RIGHT-CLICK CONTEXT MENU (NODE/CABLE/ZONE/CANVAS)   */
/* ========================================================================= */
export interface ContextMenuState {
  kind: 'node' | 'cable' | 'zone' | 'pane';
  id?: string;
  x: number;
  y: number;
  flowPos?: { x: number; y: number };
}

interface CanvasContextMenuProps {
  menu: ContextMenuState | null;
  node?: AVNodeInstance;
  cable?: AVCableInstance;
  zone?: AVZone;
  onQuickAddHere: (flowPos?: { x: number; y: number }) => void;
  onAutoFitZone: (zoneId: string) => void;
  onFitView: () => void;
  onClose: () => void;
}

const ZONE_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#0ea5e9', '#ec4899'];

export function CanvasContextMenu({
  menu,
  node,
  cable,
  zone,
  onQuickAddHere,
  onAutoFitZone,
  onFitView,
  onClose,
}: CanvasContextMenuProps) {
  const {
    uiLang,
    openInspectorFor,
    cloneNode,
    deleteNode,
    setTracedNode,
    addPortToNode,
    updateNode,
    saveNodeToCatalog,
    updateCable,
    insertDiBoxOnCable,
    deleteCable,
    addZone,
    updateZone,
    deleteZone,
    autoLayoutActiveRoom,
    autoAssignIPs,
  } = useAVStore();

  if (!menu) return null;
  const isZh = uiLang === 'zh';

  const left = Math.min(menu.x, window.innerWidth - 235);
  const top = Math.min(menu.y, window.innerHeight - 330);

  return (
    <div
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 z-50"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ left, top }}
        className="fixed w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 text-xs overflow-hidden"
      >
        {/* NODE MENU */}
        {menu.kind === 'node' && node && (
          <>
            <div className="px-3 py-1 text-[10px] font-mono font-bold text-cyan-400 border-b border-slate-800 truncate">
              {node.label}
            </div>
            <button
              onClick={() => {
                openInspectorFor('node', node.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-cyan-300 font-semibold"
            >
              <Pencil className="w-3.5 h-3.5" />
              {isZh ? '編輯屬性 (開啟右欄)' : 'Edit Properties (Inspector)'}
            </button>
            <button
              onClick={() => {
                cloneNode(node.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              {isZh ? '複製設備' : 'Clone Equipment'}
            </button>
            <button
              onClick={() => {
                setTracedNode(node.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-amber-300"
            >
              <Activity className="w-3.5 h-3.5" />
              {isZh ? '訊號路徑追蹤' : 'Trace Signal Path'}
            </button>
            <div className="border-t border-slate-800 my-1" />
            <button
              onClick={() => {
                addPortToNode(node.id, 'inputs');
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Plus className="w-3.5 h-3.5 text-cyan-400" />
              {isZh ? '新增 Input Port' : 'Add Input Port'}
            </button>
            <button
              onClick={() => {
                addPortToNode(node.id, 'outputs');
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              {isZh ? '新增 Output Port' : 'Add Output Port'}
            </button>
            <button
              onClick={() => {
                updateNode(node.id, {
                  rackId:
                    node.rackId === 'RACK_1'
                      ? 'RACK_2'
                      : node.rackId === 'RACK_2'
                        ? 'UNMOUNTED'
                        : 'RACK_1',
                  ru: node.rackId === 'RACK_2' ? 0 : Math.max(1, node.ru),
                });
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Server className="w-3.5 h-3.5 text-indigo-400" />
              {isZh ? '切換機櫃 (R1 → R2 → 0U)' : 'Cycle Rack (R1 → R2 → 0U)'}
            </button>
            <button
              onClick={() => {
                saveNodeToCatalog(node.id);
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-cyan-300"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {isZh ? '存入公司設備庫' : 'Save to Catalog'}
            </button>
            <div className="border-t border-slate-800 my-1" />
            <button
              onClick={() => {
                deleteNode(node.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-rose-500/20 flex items-center gap-2 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isZh ? '刪除設備' : 'Delete Equipment'}
            </button>
          </>
        )}

        {/* CABLE MENU */}
        {menu.kind === 'cable' && cable && (
          <>
            <div className="px-3 py-1 text-[10px] font-mono font-bold text-cyan-400 border-b border-slate-800">
              {cable.label} ({cable.length}m)
            </div>
            <button
              onClick={() => {
                openInspectorFor('cable', cable.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-cyan-300 font-semibold"
            >
              <Pencil className="w-3.5 h-3.5" />
              {isZh ? '編輯線材 / VLAN (開右欄)' : 'Edit Cable & VLAN'}
            </button>
            <div className="px-3 py-1.5 border-y border-slate-800/80 space-y-1">
              <div className="text-[10px] text-slate-400">
                {isZh ? '快速設定線長:' : 'Quick Set Length:'}
              </div>
              <div className="flex items-center gap-1">
                {[2, 5, 10, 15, 25].map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      updateCable(cable.id, { length: m });
                      onClose();
                    }}
                    className={`flex-1 py-1 rounded text-[10px] font-mono font-bold transition ${
                      cable.length === m
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                updateCable(cable.id, { verified: !cable.verified });
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-emerald-300"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {cable.verified
                ? isZh
                  ? '取消 T&C 試機打剔'
                  : 'Unmark T&C Verified'
                : isZh
                  ? '標記 T&C 試機通過'
                  : 'Mark T&C Verified'}
            </button>
            {cable.type === 'AUDIO' && (
              <button
                onClick={() => {
                  insertDiBoxOnCable(cable.id);
                  onClose();
                }}
                className="w-full px-3 py-2 text-left hover:bg-amber-500/20 flex items-center gap-2 text-amber-300"
              >
                <Zap className="w-3.5 h-3.5" />
                {isZh ? '⚡ 插入 DI Box 隔離雜音' : '⚡ Insert DI Box Isolator'}
              </button>
            )}
            <div className="border-t border-slate-800 my-1" />
            <button
              onClick={() => {
                deleteCable(cable.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-rose-500/20 flex items-center gap-2 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isZh ? '刪除連線' : 'Delete Cable'}
            </button>
          </>
        )}

        {/* ZONE MENU */}
        {menu.kind === 'zone' && zone && (
          <>
            <div className="px-3 py-1 text-[10px] font-mono font-bold text-cyan-400 border-b border-slate-800 truncate">
              {zone.name}
            </div>
            <button
              onClick={() => {
                onAutoFitZone(zone.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-cyan-300 font-semibold"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {isZh ? '自動包緊區內設備 (Fit)' : 'Auto-Fit Zone to Devices'}
            </button>
            <button
              onClick={() => {
                openInspectorFor('zone', zone.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              {isZh ? '編輯區域名稱及尺寸' : 'Edit Zone Properties'}
            </button>
            <button
              onClick={() => {
                updateZone(zone.id, { width: zone.width + 200 }, true);
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <ArrowRightToLine className="w-3.5 h-3.5 text-cyan-400" />
              {isZh ? '拉闊區域 (+200px)' : 'Expand Width (+200px)'}
            </button>
            <button
              onClick={() => {
                updateZone(zone.id, { height: zone.height + 200 }, true);
                onClose();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 text-cyan-400" />
              {isZh ? '拉長區域 (+200px)' : 'Expand Height (+200px)'}
            </button>
            <div className="px-3 py-2 border-y border-slate-800/80 flex items-center justify-between">
              <span className="text-[10px] text-slate-400">{isZh ? '顏色:' : 'Color:'}</span>
              <div className="flex items-center gap-1.5">
                {ZONE_COLORS.map((col) => (
                  <button
                    key={col}
                    onClick={() => {
                      updateZone(zone.id, { color: col }, true);
                      onClose();
                    }}
                    className={`w-4 h-4 rounded-full border-2 ${
                      zone.color === col ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                deleteZone(zone.id);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-rose-500/20 flex items-center gap-2 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isZh ? '刪除區域' : 'Delete Zone'}
            </button>
          </>
        )}

        {/* EMPTY CANVAS PANE MENU */}
        {menu.kind === 'pane' && (
          <>
            <div className="px-3 py-1 text-[10px] font-mono font-bold text-slate-400 border-b border-slate-800">
              {isZh ? '畫布快捷操作' : 'Canvas Actions'}
            </div>
            <button
              onClick={() => {
                onQuickAddHere(menu.flowPos);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-cyan-300 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {isZh ? '喺此處快速加入設備' : 'Quick Add Equipment Here'}
            </button>
            <button
              onClick={() => {
                addZone(isZh ? '新設備區域' : 'New Location Zone', '#0ea5e9');
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <PlusSquare className="w-3.5 h-3.5 text-cyan-400" />
              {isZh ? '新增區域 (Zone)' : 'Add New Zone'}
            </button>
            <div className="border-t border-slate-800 my-1" />
            <button
              onClick={() => {
                autoLayoutActiveRoom();
                setTimeout(onFitView, 70);
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
              {isZh ? '✨ 一鍵自動排位 (Auto-Layout)' : '✨ Auto-Layout Room'}
            </button>
            <button
              onClick={() => {
                autoAssignIPs();
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
              {isZh ? '🪄 自動派發 VLAN IP' : '🪄 Auto-Assign VLAN IPs'}
            </button>
            <button
              onClick={() => {
                onFitView();
                onClose();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-200"
            >
              <Scan className="w-3.5 h-3.5 text-emerald-400" />
              {isZh ? '⛶ 置中顯示全圖 (Fit View)' : '⛶ Fit Entire Diagram'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 3. QUICK-START GUIDE & KEYBOARD SHORTCUTS MODAL (?)                       */
/* ========================================================================= */
export function QuickStartHelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { uiLang } = useAVStore();
  const t = getUiText(uiLang);
  if (!open) return null;

  const isZh = uiLang === 'zh';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <HelpCircle className="w-4 h-4 text-cyan-400" />
            <span>{t.helpTitle}</span>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* 3-Step Workflow */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-cyan-400 mb-1">
                {isZh ? '① 設計畫圖 (Design)' : '1. Design Topology'}
              </div>
              <p className="text-slate-300 leading-relaxed">
                {isZh
                  ? '從左側拖入設備或「雙擊畫布」快速加入。由右邊 Out Port 拖拉或「點一下 Out → 點一下發光 In Port」接線。'
                  : 'Drag devices from left catalog or double-click empty canvas. Wire by dragging or clicking Output → glowing compatible Input.'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-emerald-400 mb-1">
                {isZh ? '② 核數與預算 (Cost HKD)' : '2. Review & Budget'}
              </div>
              <p className="text-slate-300 leading-relaxed">
                {isZh
                  ? '即時查看機櫃 RU/BTU、BOM、拉線表及 HKD 預算計劃（含人工、T&C、Contingency）。點防呆警告會自動飛去問題點。'
                  : 'Review Rack RU/BTU, BOM, Cable Schedule & HKD Budget Plan. Click any Smart Engineering alert to zoom right to the issue.'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-amber-400 mb-1">
                {isZh ? '③ 一鍵出標 (Deliver)' : '3. Export Tender Pack'}
              </div>
              <p className="text-slate-300 leading-relaxed">
                {isZh
                  ? '切換「Clean Tender 100% 無品牌」，一撳匯出 Word (.docx)、公式 Excel (.xlsx)、A3 PDF 圖紙或全套 .ZIP 標書包！'
                  : 'Switch to Clean Tender (100% brand-neutral) and export native Word (.docx), live-formula Excel (.xlsx), A3 PDF or full .ZIP pack!'}
              </p>
            </div>
          </div>

          {/* Shortcuts Grid */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <div className="font-bold text-slate-200 flex items-center gap-1.5 mb-2.5">
              <Keyboard className="w-4 h-4 text-cyan-400" />
              <span>{isZh ? '高效率操作與快捷鍵' : 'Power-User Controls & Shortcuts'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              {[
                ['Double-Click Canvas / Ctrl+K', isZh ? '喺游標位置快速搜尋加入設備' : 'Quick-Add equipment spotlight'],
                ['Click Output → Click Input', isZh ? '免拖拉接線（相容 Port 自動發光）' : 'Click-to-wire with compatible port glow'],
                ['Double-Click Cable Tag', isZh ? '直接原地修改線長（米）' : 'Inline edit cable length (m)'],
                ['Right-Click Node / Cable', isZh ? '開啟快速選單（複製 / 追蹤 / DI Box）' : 'Context menu (Clone / Trace / DI Box)'],
                ['Drag Zone Header', isZh ? '連同區域內所有設備一齊拖動' : 'Move zone together with contained nodes'],
                ['[  /  ]', isZh ? '收合 / 展開左設備庫與右屬性欄' : 'Toggle Left Catalog / Right Inspector'],
                ['Ctrl+Z  /  Ctrl+Y', isZh ? '復原 / 重做 (Undo / Redo)' : 'Undo / Redo history'],
                ['Ctrl+S  /  Delete', isZh ? '本機存檔 / 刪除已選取項目' : 'Save local snapshot / Delete selection'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/60">
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[10px]">
                    {k}
                  </kbd>
                  <span className="text-slate-300 text-right">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
