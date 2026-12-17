import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Database,
  Plus,
  Search,
} from 'lucide-react';
import { useAVStore } from '../../store/useAVStore';
import { formatHKD } from '../../engine/budget';
import { getUiText } from '../../i18n/ui';
import { AVDeviceIcon, detectBrandBadge } from '../icons/AVDeviceIcon';
import type { EquipmentCategory } from '../../types/av';

interface ComponentLibraryProps {
  onOpenCustomDevice: () => void;
  onOpenCatalogManager: () => void;
}

export function ComponentLibrary({
  onOpenCustomDevice,
  onOpenCatalogManager,
}: ComponentLibraryProps) {
  const {
    catalog,
    uiLang,
    leftSidebarWidth,
    setLeftSidebarWidth,
    toggleLeftSidebar,
    addNodeFromCatalog,
  } = useAVStore();
  const t = getUiText(uiLang);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | EquipmentCategory>('all');

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftSidebarWidth;
    const onMove = (ev: MouseEvent) => setLeftSidebarWidth(startW + (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const localizedCategories: Array<{ id: 'all' | EquipmentCategory; label: string }> = [
    { id: 'all', label: t.catAll },
    { id: 'video', label: t.catVideo },
    { id: 'audio', label: t.catAudio },
    { id: 'network', label: t.catNet },
    { id: 'control', label: t.catCtrl },
    { id: 'power', label: t.catPower },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.typeId.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, search, catFilter]);

  return (
    <aside
      style={{ width: leftSidebarWidth }}
      className="relative bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 z-20"
    >
      {/* Drag-to-resize right edge */}
      <div
        onMouseDown={startResize}
        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-cyan-500/40 transition z-30"
        title="Drag to resize catalog width"
      />
      <div className="p-2.5 bg-slate-950 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 truncate">
            {t.catalogTitle} ({catalog.length})
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onOpenCustomDevice}
              className="px-1.5 py-1 rounded-md bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold flex items-center gap-0.5"
              title="Create custom equipment model"
            >
              <Plus className="w-3 h-3" />
              <span>{t.customBtn}</span>
            </button>
            <button
              onClick={onOpenCatalogManager}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Manage & import/export company catalog"
            >
              <Database className="w-3 h-3" />
            </button>
            <button
              onClick={toggleLeftSidebar}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title={`${t.hideCatalog} ([)`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.catalogSearch}
            className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        {/* Category filter pills */}
        <div className="grid grid-cols-6 gap-1">
          {localizedCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCatFilter(c.id)}
              className={`py-1 rounded text-[10px] font-semibold transition ${
                catFilter === c.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Equipment List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        <div className="px-1 text-[10px] text-slate-500 leading-snug">
          {t.catalogHint} ({filtered.length})
        </div>
        {filtered.map((item) => {
          const brand = detectBrandBadge(item.name);
          return (
            <div
              key={item.typeId}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/av-catalog-type', item.typeId);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => addNodeFromCatalog(item.typeId)}
              className="group p-2 rounded-xl bg-slate-950/70 hover:bg-slate-800/90 border border-slate-800/80 hover:border-cyan-500/50 cursor-pointer transition"
            >
              <div className="flex items-start gap-2.5">
                <AVDeviceIcon
                  typeId={item.typeId}
                  name={item.name}
                  category={item.category}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-slate-200 group-hover:text-white leading-snug line-clamp-2">
                    {item.name}
                  </div>
                  <div className="flex items-center flex-wrap gap-1 mt-1 text-[9px] font-mono">
                    {brand && (
                      <span
                        className="px-1.5 py-0.2 rounded font-sans font-bold"
                        style={{
                          backgroundColor: `${brand.color}20`,
                          color: brand.color,
                        }}
                      >
                        {brand.label}
                      </span>
                    )}
                    <span className="px-1 py-0.2 rounded bg-slate-900 text-emerald-400 border border-slate-800">
                      {formatHKD(item.price)}
                    </span>
                    {item.ru > 0 && (
                      <span className="px-1 py-0.2 rounded bg-slate-900 text-slate-400 border border-slate-800">
                        {item.ru}U
                      </span>
                    )}
                    {item.poeWatts > 0 && (
                      <span className="px-1 py-0.2 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {item.poeWatts}W
                      </span>
                    )}
                    <span className="text-slate-500 ml-auto">
                      {item.inputs.length}I/{item.outputs.length}O
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500">
            No matching equipment models.
          </div>
        )}
      </div>
    </aside>
  );
}
