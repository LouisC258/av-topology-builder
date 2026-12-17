import React, { useEffect, useMemo, useState } from 'react';
import {
  Cable,
  Coins,
  Cpu,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutGrid,
  Search,
  Server,
  Terminal,
  Wand2,
  X,
} from 'lucide-react';
import { useAVStore } from '../../store/useAVStore';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onOpenNewProject: () => void;
  onOpenAutoGen: () => void;
  onOpenProjectManager: () => void;
}

interface PaletteHit {
  id: string;
  group: 'action' | 'room' | 'node' | 'cable' | 'zone';
  title: string;
  subtitle: string;
  badge?: string;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onOpenNewProject,
  onOpenAutoGen,
  onOpenProjectManager,
}) => {
  const {
    project,
    uiLang,
    focusItem,
    setActiveRoom,
    setActiveView,
    autoLayoutActiveRoom,
    saveCurrentToSlot,
  } = useAVStore();
  const isZh = uiLang === 'zh';
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  const items = useMemo<PaletteHit[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteHit[] = [];

    // 1. Quick Commands
    const commands: PaletteHit[] = [
      {
        id: 'cmd-new',
        group: 'action',
        title: isZh ? '開啟新專案 (New Project Wizard)' : 'Create New Project...',
        subtitle: 'Alt+N',
        badge: 'ACTION',
        run: () => {
          onClose();
          onOpenNewProject();
        },
      },
      {
        id: 'cmd-autogen',
        group: 'action',
        title: isZh ? '✨ 智能生圖 (尺寸 → Schematic)' : '✨ Smart Auto-Gen Schematic',
        subtitle: isZh ? '輸入尺寸及清單自動產生連線圖' : 'Generate schematic from room dimensions',
        badge: 'AI / GEN',
        run: () => {
          onClose();
          onOpenAutoGen();
        },
      },
      {
        id: 'cmd-save',
        group: 'action',
        title: isZh ? '儲存專案快照 (Save Snapshot)' : 'Save Project Snapshot',
        subtitle: 'Ctrl+S',
        badge: 'SAVE',
        run: () => {
          saveCurrentToSlot();
          onClose();
        },
      },
      {
        id: 'cmd-layout',
        group: 'action',
        title: isZh ? '一鍵自動排位 (Auto-Layout Active Room)' : 'Auto-Layout Active Room',
        subtitle: isZh ? '重新整理目前房間 Zone 與走線' : 'Re-pack zones & orthogonal corridors',
        badge: 'CAD',
        run: () => {
          autoLayoutActiveRoom();
          onClose();
        },
      },
      {
        id: 'cmd-rack',
        group: 'action',
        title: isZh ? '跳轉至：機櫃立面圖 (Rack Elevation)' : 'Go to Rack Elevation',
        subtitle: 'Rack 1 / 2 / 3 & BTU / 13A',
        badge: 'VIEW',
        run: () => {
          setActiveView('rack');
          onClose();
        },
      },
      {
        id: 'cmd-budget',
        group: 'action',
        title: isZh ? '跳轉至：預算規劃 (HKD Budget & Revision Diff)' : 'Go to Budget Plan (HKD)',
        subtitle: 'Hardware, Cabling, Labour & Variations',
        badge: 'VIEW',
        run: () => {
          setActiveView('budget');
          onClose();
        },
      },
      {
        id: 'cmd-docs',
        group: 'action',
        title: isZh ? '跳轉至：標書 / ITSC / 控制邏輯 / MEP 中心' : 'Go to Tender Spec, ITSC & MEP Hub',
        subtitle: 'DOCX, Compliance, Multicast, Control Matrix, MEP',
        badge: 'VIEW',
        run: () => {
          setActiveView('docs');
          onClose();
        },
      },
      {
        id: 'cmd-cli',
        group: 'action',
        title: isZh ? '跳轉至：Switch CLI & 工程診斷' : 'Go to Switch CLI & Diagnostics',
        subtitle: 'Netgear M4250 / Cisco IOS-XE',
        badge: 'VIEW',
        run: () => {
          setActiveView('cli');
          onClose();
        },
      },
      {
        id: 'cmd-proj',
        group: 'action',
        title: isZh ? '專案資料與多房間管理' : 'Project Properties & Multi-Room Manager',
        subtitle: project.metadata.name,
        badge: 'PROJECT',
        run: () => {
          onClose();
          onOpenProjectManager();
        },
      },
    ];

    commands.forEach((c) => {
      if (!q || `${c.title} ${c.subtitle} ${c.badge}`.toLowerCase().includes(q)) {
        list.push(c);
      }
    });

    // 2. Rooms
    project.rooms.forEach((r) => {
      const text = `${r.code} ${r.name} ${r.floor}`.toLowerCase();
      if (!q || text.includes(q)) {
        list.push({
          id: `room-${r.id}`,
          group: 'room',
          title: `${r.code} — ${r.name}`,
          subtitle: `${r.floor} • ${r.capacity} pax • ${r.nodes.length} units / ${r.cables.length} cables`,
          badge: 'ROOM',
          run: () => {
            setActiveRoom(r.id);
            setActiveView('canvas');
            onClose();
          },
        });
      }
    });

    // 3. Equipment Nodes across ALL rooms
    project.rooms.forEach((r) => {
      r.nodes.forEach((n) => {
        const text = `${n.label} ${n.name} ${n.ip} ${n.rackId} ${n.serialNo || ''} ${r.code}`.toLowerCase();
        if (!q || text.includes(q)) {
          list.push({
            id: `node-${r.id}-${n.id}`,
            group: 'node',
            title: `${n.label} — ${n.name}`,
            subtitle: `${r.code} • ${n.ip || 'No IP'} • ${n.rackId} • HK$${(n.price || 0).toLocaleString()}`,
            badge: n.category.toUpperCase(),
            run: () => {
              focusItem('node', n.id, r.id);
              onClose();
            },
          });
        }
      });
    });

    // 4. Cables across ALL rooms
    project.rooms.forEach((r) => {
      const nodeMap = new Map(r.nodes.map((n) => [n.id, n.label]));
      r.cables.forEach((c) => {
        const fn = nodeMap.get(c.fromNode) || '?';
        const tn = nodeMap.get(c.toNode) || '?';
        const text = `${c.label} ${c.type} ${fn} ${tn} ${c.vlan} ${r.code}`.toLowerCase();
        if (q && text.includes(q)) {
          list.push({
            id: `cab-${r.id}-${c.id}`,
            group: 'cable',
            title: `${c.label} (${c.type} • ${c.length}m)`,
            subtitle: `${r.code} • ${fn} → ${tn} • ${c.vlan || 'N/A'}`,
            badge: 'CABLE',
            run: () => {
              focusItem('cable', c.id, r.id);
              onClose();
            },
          });
        }
      });
    });

    // 5. Zones across ALL rooms
    project.rooms.forEach((r) => {
      r.zones.forEach((z) => {
        if (q && `${z.name} ${r.code}`.toLowerCase().includes(q)) {
          list.push({
            id: `zone-${r.id}-${z.id}`,
            group: 'zone',
            title: z.name,
            subtitle: `${r.code} • ${Math.round(z.width)}×${Math.round(z.height)}px`,
            badge: 'ZONE',
            run: () => {
              focusItem('zone', z.id, r.id);
              onClose();
            },
          });
        }
      });
    });

    return list.slice(0, 36);
  }, [
    query,
    project,
    isZh,
    focusItem,
    setActiveRoom,
    setActiveView,
    autoLayoutActiveRoom,
    saveCurrentToSlot,
    onClose,
    onOpenNewProject,
    onOpenAutoGen,
    onOpenProjectManager,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIdx, onClose]);

  if (!open) return null;

  const iconFor = (g: PaletteHit['group'], id: string) => {
    if (id === 'cmd-new') return <FilePlus2 className="w-4 h-4 text-cyan-400" />;
    if (id === 'cmd-autogen') return <Wand2 className="w-4 h-4 text-blue-400" />;
    if (id === 'cmd-rack') return <Server className="w-4 h-4 text-indigo-400" />;
    if (id === 'cmd-budget') return <Coins className="w-4 h-4 text-emerald-400" />;
    if (id === 'cmd-docs') return <FileText className="w-4 h-4 text-amber-400" />;
    if (id === 'cmd-cli') return <Terminal className="w-4 h-4 text-purple-400" />;
    if (g === 'room') return <FolderOpen className="w-4 h-4 text-cyan-400" />;
    if (g === 'node') return <Cpu className="w-4 h-4 text-emerald-400" />;
    if (g === 'cable') return <Cable className="w-4 h-4 text-pink-400" />;
    if (g === 'zone') return <LayoutGrid className="w-4 h-4 text-amber-400" />;
    return <Search className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] z-[90] p-4"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden">
        {/* Search Bar */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder={
              isZh
                ? '全局搜尋設備、線號 (CAT6A-01)、IP、房間或指令...'
                : 'Search devices, cables (CAT6A-01), IPs, rooms or actions...'
            }
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
            ESC
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto py-1.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              {isZh ? '搵唔到符合嘅設備、線號或指令' : 'No matching devices, cables or actions'}
            </div>
          ) : (
            items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={it.run}
                className={`w-full px-4 py-2 text-left flex items-center justify-between gap-3 transition ${
                  idx === activeIdx ? 'bg-blue-600/20 text-white' : 'hover:bg-slate-800/70 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{iconFor(it.group, it.id)}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{it.title}</div>
                    <div className="text-[10px] text-slate-400 truncate font-mono">
                      {it.subtitle}
                    </div>
                  </div>
                </div>
                {it.badge && (
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                    {it.badge}
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span>↑↓ Navigate • Enter Jump • Esc Close</span>
          <span>
            {project.rooms.length}R • {project.rooms.reduce((s, r) => s + r.nodes.length, 0)} units
          </span>
        </div>
      </div>
    </div>
  );
};
