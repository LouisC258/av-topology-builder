import React, { useEffect } from 'react';
import {
  CheckCircle2,
  Coins,
  FileText,
  FolderKanban,
  Keyboard,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { AppLogo } from '../icons/AppLogo';
import { useAVStore } from '../../store/useAVStore';

interface AppFeaturesModalProps {
  open: boolean;
  onClose: () => void;
}

export const AppFeaturesModal: React.FC<AppFeaturesModalProps> = ({ open, onClose }) => {
  const { uiLang } = useAVStore();
  const isZh = uiLang === 'zh';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const features = isZh
    ? [
        {
          icon: Network,
          color: 'text-cyan-400',
          bg: 'bg-cyan-500/10 border-cyan-500/25',
          title: '互動系統連線圖 & ✨ 智能生圖',
          points: [
            '內置 104 款專業 AV 設備庫（Crestron NVX、Extron、Shure、Netgear、LED Wall 等），支援拖放、右鍵萬用選單與自訂設備',
            'CAD 正交防重疊走線、可調大細分區 Zone（附一鍵 Fit 貼合）及 10 個標準房型範本',
            '「智能生圖」：輸入房間尺寸、人數與建議設備表，免 API 離線自動生成完整連線圖',
          ],
        },
        {
          icon: Server,
          color: 'text-indigo-400',
          bg: 'bg-indigo-500/10 border-indigo-500/25',
          title: '19" 機櫃立面圖 & 供電散熱核算',
          points: [
            '支援 Rack 1 / Rack 2 / Rack 3 獨立增減設備、跨機櫃調配及 Thermal / Weight 智能排序',
            '實時計算 RU 空間佔用、總功耗 (W)、13A 電源迴路負載、散熱量 (BTU/hr) 及 PoE 預算',
            '支援切換「去牌子化」機櫃圖及獨立匯出高解像向量 .SVG 機櫃圖',
          ],
        },
        {
          icon: ShieldCheck,
          color: 'text-emerald-400',
          bg: 'bg-emerald-500/10 border-emerald-500/25',
          title: '實時工程防呆檢查 & 訊號追蹤',
          points: [
            '自動偵測同房/跨房 IP 衝突、HDMI 超長 (>15m)、Cat6A 超距 (>100m)、50Hz 接地雜訊、4K60→1080p EDID 降級及 PoE 超載',
            '大部分警告支援「一鍵自動修復」（自動編配 IP、自動換光纖/HDBT、自動插入 DI Box）',
            'Signal Trace 訊號追蹤模式：點選任何設備即高亮整條上下游訊號鏈路',
          ],
        },
        {
          icon: Coins,
          color: 'text-amber-400',
          bg: 'bg-amber-500/10 border-amber-500/25',
          title: '設備拉線表 & HKD 工程預算規劃',
          points: [
            '畫布即清單：自動統計全專案多房間 BOM 數量、線材自動編號及總拉線長度',
            '固定以港幣 (HKD) 自動核算硬件、線材、線槽 (%)、人工 (%)、Programming/T&C、PM、應急及保養費用',
            '匯出 5 分頁帶實時公式（SUMIF / =G*H）嘅專業 Excel (.XLSX) 預算及拉線表',
          ],
        },
        {
          icon: FileText,
          color: 'text-rose-400',
          bg: 'bg-rose-500/10 border-rose-500/25',
          title: '一鍵生成大學英文標書 & A3 CAD 圖紙包',
          points: [
            '支援 PM Draft / Clean Tender（自動轉品牌中立 "not less than..." 並隱藏內部底價防洩密）/ As-Built 三種模式',
            '原生匯出 Word (.DOCX) 大學英文技術標書、Compliance Matrix 評標表及 O&M 操作手冊',
            '一鍵輸出 3 頁 A3 橫向 CAD 工程圖 (.PDF)（連線圖 + 機櫃/供電散熱表 + Switch Port / DSP I/O 表）及完整 .ZIP 招標包',
          ],
        },
        {
          icon: Terminal,
          color: 'text-purple-400',
          bg: 'bg-purple-500/10 border-purple-500/25',
          title: 'Switch CLI 自動生成 & 桌面級專案管理',
          points: [
            '按連線圖自動產生 Netgear M4250/M4350 或 Cisco IOS-XE VLAN / IGMP / PTPv2 / QoS 設定檔',
            'AutoCAD 風格「檔案 ▾」選單：新建專案、範本庫、本地 Snapshot 自動備份防遺失、匯入/匯出 .avproj.json（兼容舊版 v5.0）',
            '可選接駁 Gemini AI Copilot 協助潤飾標書概述或由文字需求生成初稿',
          ],
        },
      ]
    : [
        {
          icon: Network,
          color: 'text-cyan-400',
          bg: 'bg-cyan-500/10 border-cyan-500/25',
          title: 'Interactive Topology Canvas & ✨ Auto-Gen',
          points: [
            '104 Pro-AV equipment models (Crestron NVX, Extron, Shure, Netgear, LED Wall, etc.) with drag-and-drop, universal right-click menu & custom devices',
            'Non-overlapping orthogonal CAD routing, live-resizable Zones with 1-click Fit, and 10 ready-made HK university/SI templates',
            'Smart Auto-Gen: enter room dimensions, pax & item list to offline-generate a complete wired schematic',
          ],
        },
        {
          icon: Server,
          color: 'text-indigo-400',
          bg: 'bg-indigo-500/10 border-indigo-500/25',
          title: '19" Rack Elevation & Power / Thermal Calc',
          points: [
            'Independent Rack 1 / Rack 2 / Rack 3 population, cross-rack transfers & 1-click Thermal/Weight smart sorting',
            'Live RU occupancy, AC power load (W & 13A circuits), thermal load (BTU/hr), UPS sizing & PoE budget tracking',
            'Brand-neutral rack toggle and crisp vector .SVG rack elevation export',
          ],
        },
        {
          icon: ShieldCheck,
          color: 'text-emerald-400',
          bg: 'bg-emerald-500/10 border-emerald-500/25',
          title: 'Real-Time Engineering Validation & Trace',
          points: [
            'Detects intra/cross-room IP conflicts, HDMI >15m, Cat6A >100m, 50Hz ground loops, 4K60→1080p EDID mismatches & PoE overloads',
            '1-click auto-fix actions (auto-assign IPs, upgrade to fiber/HDBT, insert isolation DI box)',
            'Signal Trace mode highlights full upstream & downstream signal paths across the schematic',
          ],
        },
        {
          icon: Coins,
          color: 'text-amber-400',
          bg: 'bg-amber-500/10 border-amber-500/25',
          title: 'BOM, Cable Schedule & HKD Budget Engine',
          points: [
            'Canvas-driven multi-room equipment inventory, auto-numbered cable tags & cable run lengths',
            'HKD master budget rollup covering hardware, cabling, containment, labour, programming/T&C, PM, contingency & maintenance',
            'Exports 5-sheet Excel (.XLSX) workbook with live SUMIF & =G*H formulas (and blank bidder columns in Clean Tender mode)',
          ],
        },
        {
          icon: FileText,
          color: 'text-rose-400',
          bg: 'bg-rose-500/10 border-rose-500/25',
          title: '1-Click University Tender Spec & A3 CAD Pack',
          points: [
            '3 document modes: PM Draft, Clean Tender (brand-neutral "not less than..." specs + hides internal rates), and As-Built',
            'Native Word (.DOCX) University English Tender Specification, Compliance Matrix & O&M User Manual',
            '3-Sheet A3 Landscape CAD Package (.PDF: Schematic + Rack/BTU + Switch/DSP Port Map) and 1-click Full Tender Pack (.ZIP)',
          ],
        },
        {
          icon: Terminal,
          color: 'text-purple-400',
          bg: 'bg-purple-500/10 border-purple-500/25',
          title: 'Switch CLI & Desktop-Class Project Workflow',
          points: [
            'Auto-generates Netgear M4250/M4350 & Cisco IOS-XE AVoIP VLAN, IGMP, PTPv2 & QoS CLI scripts',
            'AutoCAD-style File menu: New Project Wizard with auto-backup snapshots, template library & .avproj.json / legacy v5.0 JSON import',
            'Optional BYOK Gemini AI Copilot for executive tender narrative polishing and brief-to-topology drafting',
          ],
        },
      ];

  const shortcuts = isZh
    ? [
        { key: 'Alt + N', desc: '開啟新專案' },
        { key: 'Ctrl + S', desc: '儲存快照' },
        { key: '雙擊空白畫布', desc: '快速加機' },
        { key: '右鍵元件 / 線 / 區', desc: '萬用選單' },
        { key: 'F / [ / ]', desc: '收合/還原側欄' },
        { key: 'Ctrl + Z / Y', desc: '復原 / 重做' },
      ]
    : [
        { key: 'Alt + N', desc: 'New Project' },
        { key: 'Ctrl + S', desc: 'Save Snapshot' },
        { key: 'Dbl-Click Canvas', desc: 'Quick Add' },
        { key: 'Right-Click Any', desc: 'Context Menu' },
        { key: 'F / [ / ]', desc: 'Toggle Sidebars' },
        { key: 'Ctrl + Z / Y', desc: 'Undo / Redo' },
      ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AppLogo size={42} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-white tracking-tight">
                  AV- Topology Builder
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                  {isZh ? '功能一覽 & 快速上手' : 'Capabilities & Overview'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isZh
                  ? '由畫好系統連線圖開始，自動連動機櫃、HKD 預算、大學英文標書、A3 CAD 圖紙同 Switch CLI — Developed by Louis Chu'
                  : 'Design your AV topology once — automatically generate rack elevations, HKD budgets, University English tender specs, A3 CAD PDFs & Switch CLI — Developed by Louis Chu'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 3-Step Workflow Banner */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs shrink-0">
              <FolderKanban className="w-4 h-4" />
              <span>{isZh ? '標準三步工作流：' : '3-Step Workflow:'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-300 font-semibold">
                {isZh ? '① 設計連線圖 & 機櫃' : '1. Design Canvas & Rack'}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                {isZh ? '② 核對設備拉線表 & HKD 預算' : '2. Review Schedules & HKD Budget'}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
                {isZh ? '③ 一鍵匯出標書 / A3 PDF / ZIP' : '3. Export Spec / A3 PDF / ZIP'}
              </span>
            </div>
          </div>

          {/* 6 Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${feat.bg}`}
                    >
                      <Icon className={`w-4 h-4 ${feat.color}`} />
                    </div>
                    <h4 className="font-bold text-slate-100 text-[13px]">{feat.title}</h4>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                    {feat.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Handy Shortcuts */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300 mb-2.5">
              <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isZh ? '常用操作快捷鍵' : 'Handy Shortcuts'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {shortcuts.map((sc) => (
                <div
                  key={sc.key}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-center"
                >
                  <div className="font-mono font-bold text-[10px] text-cyan-400">{sc.key}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{sc.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {isZh
                ? '貼士：所有修改會自動儲存於瀏覽器，建議定期按 Ctrl+S 存檔快照。'
                : 'Tip: Changes auto-save locally; press Ctrl+S anytime to save a project snapshot.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold shadow cursor-pointer shrink-0"
          >
            {isZh ? '明白，開始設計！' : 'Got it, Start Designing!'}
          </button>
        </div>
      </div>
    </div>
  );
};
