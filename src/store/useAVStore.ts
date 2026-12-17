import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { DEFAULT_CATALOG } from '../data/catalog';
import {
  buildEmptyProject,
  createCable,
  createNodeFromCatalog,
  genId,
  PROJECT_TEMPLATES,
} from '../data/templates';
import { autoLayoutRoom } from '../engine/layout';
import { calculateProjectBudget } from '../engine/budget';
import { computeSignalTrace, validateProjectCrossRoom, validateRoom } from '../engine/validation';
import type { UiLang } from '../i18n/ui';
import type {
  AISettings,
  AVCableInstance,
  AVNodeInstance,
  AVProject,
  AVRoom,
  AVZone,
  BudgetConfig,
  CatalogItem,
  DocSubTab,
  MainView,
  ProjectMetadata,
  ProjectRevision,
  SavedProjectSlot,
  SelectedItem,
  SignalLayer,
  SignalType,
  TenderDocMode,
  ValidationWarning,
} from '../types/av';

const IDB_CURRENT_PROJECT = 'av_studio_v6_1_current_project';
const IDB_SAVED_SLOTS = 'av_studio_v6_saved_slots';
const IDB_CUSTOM_CATALOG = 'av_studio_v6_catalog';
const LS_AI_SETTINGS = 'av_studio_v6_ai_settings';
const LS_THEME = 'av_studio_v6_theme';
const LS_LANG = 'av_studio_v6_lang';

function loadTheme(): 'dark' | 'light' {
  try {
    const v = localStorage.getItem(LS_THEME);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // ignore
  }
  return 'dark';
}

function loadUiLang(): UiLang {
  try {
    const v = localStorage.getItem(LS_LANG);
    if (v === 'zh' || v === 'en') return v;
  } catch {
    // ignore
  }
  return 'zh';
}

function cloneProject(p: AVProject): AVProject {
  return JSON.parse(JSON.stringify(p)) as AVProject;
}

function revalidateProject(project: AVProject): {
  project: AVProject;
  warnings: ValidationWarning[];
} {
  const updatedRooms = project.rooms.map((r) => {
    const v = validateRoom(r);
    return { ...r, nodes: v.nodes, cables: v.cables };
  });
  const next: AVProject = {
    ...project,
    rooms: updatedRooms,
    updatedAt: new Date().toISOString(),
  };
  const warnings = validateProjectCrossRoom(updatedRooms);
  return { project: next, warnings };
}

function loadAiSettings(): AISettings {
  try {
    const raw = localStorage.getItem(LS_AI_SETTINGS);
    if (raw) return JSON.parse(raw) as AISettings;
  } catch {
    // ignore
  }
  return { apiKey: '', model: 'gemini-2.5-flash' };
}

export interface ToastMessage {
  id: number;
  text: string;
  isError?: boolean;
}

interface AVStoreState {
  project: AVProject;
  catalog: CatalogItem[];
  savedSlots: SavedProjectSlot[];
  warnings: ValidationWarning[];

  // History
  past: AVProject[];
  future: AVProject[];

  // UI state
  activeView: MainView;
  activeDocTab: DocSubTab;
  tenderDocMode: TenderDocMode;
  docScope: 'active' | 'all';
  signalFilter: SignalLayer;
  traceMode: boolean;
  tracedNodeId: string | null;
  tracedNodes: Set<string>;
  tracedCables: Set<string>;
  testMode: boolean;
  showCableTags: boolean;
  rackBrandNeutral: boolean;
  activeRackId: string;
  selectedItem: SelectedItem | null;
  cliVendor: 'netgear' | 'cisco';
  toast: ToastMessage | null;
  aiSettings: AISettings;
  hydrated: boolean;

  // UX/UI Preferences & Canvas Helpers
  theme: 'dark' | 'light';
  cadStyle: boolean;
  uiLang: UiLang;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  leftSidebarWidth: number;
  rightSidebarWidth: number;
  focusRequest: { kind: 'node' | 'cable' | 'zone'; id: string; nonce: number } | null;
  pendingWire: { nodeId: string; portId: string; signalType: SignalType } | null;
  clipboard: { nodes: AVNodeInstance[]; cables: AVCableInstance[]; sourceRoomId: string } | null;
  linkedDiskFileName: string | null;

  // Lifecycle
  hydrateFromStorage: () => Promise<void>;
  showToast: (text: string, isError?: boolean) => void;

  // Navigation & UI
  setActiveView: (view: MainView) => void;
  setActiveDocTab: (tab: DocSubTab) => void;
  setTenderDocMode: (mode: TenderDocMode) => void;
  setDocScope: (scope: 'active' | 'all') => void;
  setSignalFilter: (layer: SignalLayer) => void;
  toggleTraceMode: () => void;
  setTracedNode: (nodeId: string | null) => void;
  toggleTestMode: () => void;
  toggleCableTags: () => void;
  toggleRackBrandNeutral: () => void;
  setActiveRackId: (rackId: string) => void;
  setSelectedItem: (sel: SelectedItem | null) => void;
  openInspectorFor: (kind: 'node' | 'cable' | 'zone', id: string) => void;
  focusItem: (kind: 'node' | 'cable' | 'zone', id: string, roomId?: string) => void;
  setCliVendor: (vendor: 'netgear' | 'cisco') => void;
  updateAiSettings: (settings: Partial<AISettings>) => void;
  toggleTheme: () => void;
  toggleCadStyle: () => void;
  toggleUiLang: () => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleFocusCanvas: () => void;
  setLeftSidebarWidth: (w: number) => void;
  setRightSidebarWidth: (w: number) => void;
  setPendingWire: (wire: { nodeId: string; portId: string; signalType: SignalType } | null) => void;
  setLinkedDiskFileName: (name: string | null) => void;

  // Clipboard & Multi-select
  copyNodesToClipboard: (nodeIds: string[]) => void;
  pasteClipboardToActiveRoom: () => void;
  deleteNodesBatch: (nodeIds: string[]) => void;

  // Revisions (Variation Order / Budget Diff)
  commitRevisionSnapshot: (revLabel: string, note: string) => void;
  deleteRevisionSnapshot: (revId: string) => void;

  // Bulk Catalog Price Import
  bulkUpdateCatalogPrices: (
    updates: Array<{ match: string; price: number }>
  ) => { matchedCatalog: number; matchedNodes: number };

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Project & Rooms
  loadTemplate: (templateId: string) => void;
  loadProject: (project: AVProject, toastMsg?: string) => void;
  updateMetadata: (patch: Partial<ProjectMetadata>) => void;
  updateBudgetConfig: (patch: Partial<BudgetConfig>) => void;
  setActiveRoom: (roomId: string) => void;
  addRoom: (name: string, code: string, floor?: string, capacity?: number) => void;
  updateRoom: (roomId: string, patch: Partial<Pick<AVRoom, 'name' | 'code' | 'floor' | 'capacity' | 'description'>>) => void;
  duplicateRoom: (roomId: string) => void;
  deleteRoom: (roomId: string) => void;

  // Saved Slots
  saveCurrentToSlot: () => Promise<void>;
  loadFromSlot: (slotId: string) => void;
  deleteSlot: (slotId: string) => Promise<void>;

  // Nodes
  addNodeFromCatalog: (typeId: string, x?: number, y?: number, rackIdOverride?: string) => void;
  updateNode: (nodeId: string, patch: Partial<AVNodeInstance>, recordHistory?: boolean, roomId?: string) => void;
  updateNodePositions: (updates: Array<{ id: string; x: number; y: number }>, recordHistory?: boolean) => void;
  cloneNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  addPortToNode: (nodeId: string, dir: 'inputs' | 'outputs', name?: string, type?: SignalType) => void;
  updateNodePort: (nodeId: string, dir: 'inputs' | 'outputs', portId: string, patch: { name?: string; type?: SignalType; unbalanced?: boolean }) => void;
  removeNodePort: (nodeId: string, dir: 'inputs' | 'outputs', portId: string) => void;
  moveRackNode: (nodeId: string, dir: -1 | 1) => void;
  smartSortRack: () => void;
  alignSelectedNodes: (nodeIds: string[], mode: 'left' | 'top' | 'distributeH' | 'distributeV') => void;

  // Cables
  connectPorts: (fromNode: string, fromPort: string, toNode: string, toPort: string) => void;
  updateCable: (cableId: string, patch: Partial<AVCableInstance>, roomId?: string) => void;
  deleteCable: (cableId: string) => void;

  // Zones & Layout
  addZone: (name: string, color?: string) => void;
  updateZone: (zoneId: string, patch: Partial<AVZone>, recordHistory?: boolean) => void;
  moveZoneWithNodes: (zoneId: string, newX: number, newY: number, recordHistory?: boolean) => void;
  deleteZone: (zoneId: string) => void;
  autoLayoutActiveRoom: () => void;

  // Engineering Auto-Fixes
  autoAssignIPs: (roomId?: string) => void;
  fixHdmiLength: (cableId: string, roomId?: string) => void;
  insertDiBoxOnCable: (cableId: string, roomId?: string) => void;
  applyValidationFix: (warning: ValidationWarning) => void;

  // Catalog Management
  addCatalogItem: (item: CatalogItem) => void;
  updateCatalogItem: (typeId: string, patch: Partial<CatalogItem>) => void;
  deleteCatalogItem: (typeId: string) => void;
  saveNodeToCatalog: (nodeId: string) => void;
  resetCatalog: () => void;
  importCatalog: (items: CatalogItem[]) => void;

  // Bulk helpers (for Schedule inline editing)
  updateGroupPrice: (rawName: string, newPrice: number) => void;
  adjustGroupQty: (rawName: string, delta: 1 | -1) => void;
}

const initialProjectBuilt = revalidateProject(PROJECT_TEMPLATES[0].build(DEFAULT_CATALOG));

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersistProject(project: AVProject) {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    idbSet(IDB_CURRENT_PROJECT, project).catch(() => {});
  }, 400);
}

export const useAVStore = create<AVStoreState>((set, get) => {
  const mutateProject = (
    updater: (draft: AVProject, activeRoom: AVRoom) => void,
    recordHistory = true
  ) => {
    const state = get();
    const prevSnapshot = recordHistory ? cloneProject(state.project) : null;
    const draft = cloneProject(state.project);
    const activeRoom =
      draft.rooms.find((r) => r.id === draft.activeRoomId) || draft.rooms[0];
    if (!activeRoom) return;

    updater(draft, activeRoom);
    const { project: validated, warnings } = revalidateProject(draft);
    schedulePersistProject(validated);

    // Recompute trace if active
    const nextRoom =
      validated.rooms.find((r) => r.id === validated.activeRoomId) || validated.rooms[0];
    const trace = state.tracedNodeId
      ? computeSignalTrace(state.tracedNodeId, nextRoom?.cables || [])
      : { nodes: new Set<string>(), cables: new Set<string>() };

    set({
      project: validated,
      warnings,
      tracedNodes: trace.nodes,
      tracedCables: trace.cables,
      past: prevSnapshot ? [...state.past.slice(-29), prevSnapshot] : state.past,
      future: prevSnapshot ? [] : state.future,
    });
  };

  return {
    project: initialProjectBuilt.project,
    catalog: [...DEFAULT_CATALOG],
    savedSlots: [],
    warnings: initialProjectBuilt.warnings,
    past: [],
    future: [],

    activeView: 'canvas',
    activeDocTab: 'tender',
    tenderDocMode: 'pm_draft',
    docScope: 'all',
    signalFilter: 'ALL',
    traceMode: false,
    tracedNodeId: null,
    tracedNodes: new Set<string>(),
    tracedCables: new Set<string>(),
    testMode: false,
    showCableTags: true,
    rackBrandNeutral: false,
    activeRackId: 'RACK_1',
    selectedItem: null,
    cliVendor: 'netgear',
    toast: null,
    aiSettings: loadAiSettings(),
    hydrated: false,
    theme: loadTheme(),
    cadStyle: true,
    uiLang: loadUiLang(),
    leftSidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1480 : false,
    rightSidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1480 : false,
    leftSidebarWidth: 220,
    rightSidebarWidth: 252,
    focusRequest: null,
    pendingWire: null,
    clipboard: null,
    linkedDiskFileName: null,

    hydrateFromStorage: async () => {
      try {
        const [savedProj, slots, customCat] = await Promise.all([
          idbGet<AVProject>(IDB_CURRENT_PROJECT),
          idbGet<SavedProjectSlot[]>(IDB_SAVED_SLOTS),
          idbGet<CatalogItem[]>(IDB_CUSTOM_CATALOG),
        ]);
        const catalog =
          Array.isArray(customCat) && customCat.length > 0 ? customCat : [...DEFAULT_CATALOG];
        if (savedProj && savedProj.version === '6.0' && Array.isArray(savedProj.rooms) && savedProj.rooms.length > 0) {
          const { project, warnings } = revalidateProject(savedProj);
          set({
            project,
            warnings,
            catalog,
            savedSlots: Array.isArray(slots) ? slots : [],
            hydrated: true,
          });
        } else {
          set({
            catalog,
            savedSlots: Array.isArray(slots) ? slots : [],
            hydrated: true,
          });
        }
      } catch {
        set({ hydrated: true });
      }
    },

    showToast: (text, isError = false) => {
      const id = Date.now();
      set({ toast: { id, text, isError } });
      setTimeout(() => {
        if (get().toast?.id === id) set({ toast: null });
      }, 3600);
    },

    setActiveView: (activeView) => set({ activeView }),
    setActiveDocTab: (activeDocTab) => set({ activeDocTab }),
    setTenderDocMode: (tenderDocMode) => {
      set({ tenderDocMode });
      const labels: Record<TenderDocMode, string> = {
        pm_draft: '🔍 PM Review Draft Mode — includes [⚠️ PM REF] brand/model verification hints',
        clean_tender: '🧹 Final Clean Tender Mode — 100% brand-neutral university procurement text',
        as_built: '🔓 Internal As-Built / Budget Mode — shows actual brands, models & HKD budget rates',
      };
      get().showToast(labels[tenderDocMode]);
    },
    setDocScope: (docScope) => set({ docScope }),
    setSignalFilter: (signalFilter) => set({ signalFilter }),
    toggleTraceMode: () => {
      const next = !get().traceMode;
      set({
        traceMode: next,
        tracedNodeId: null,
        tracedNodes: new Set(),
        tracedCables: new Set(),
      });
    },
    setTracedNode: (nodeId) => {
      const p = get().project;
      const room = p.rooms.find((r) => r.id === p.activeRoomId) || p.rooms[0];
      const trace = computeSignalTrace(nodeId, room?.cables || []);
      set({
        traceMode: Boolean(nodeId),
        tracedNodeId: nodeId,
        tracedNodes: trace.nodes,
        tracedCables: trace.cables,
      });
    },
    toggleTestMode: () => set((s) => ({ testMode: !s.testMode })),
    toggleCableTags: () => set((s) => ({ showCableTags: !s.showCableTags })),
    toggleRackBrandNeutral: () => set((s) => ({ rackBrandNeutral: !s.rackBrandNeutral })),
    setActiveRackId: (activeRackId) => set({ activeRackId }),
    setSelectedItem: (selectedItem) => set({ selectedItem }),
    openInspectorFor: (kind, id) =>
      set({
        selectedItem: { kind, id },
        rightSidebarOpen: true,
      }),
    focusItem: (kind, id, roomId) =>
      set((s) => ({
        activeView: 'canvas',
        project:
          roomId && s.project.rooms.some((r) => r.id === roomId)
            ? { ...s.project, activeRoomId: roomId }
            : s.project,
        selectedItem: { kind, id },
        rightSidebarOpen: true,
        focusRequest: { kind, id, nonce: Date.now() },
      })),
    setCliVendor: (cliVendor) => set({ cliVendor }),
    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(LS_THEME, next);
      } catch {
        // ignore
      }
      set({ theme: next });
    },
    toggleCadStyle: () => set((s) => ({ cadStyle: !s.cadStyle })),
    toggleUiLang: () => {
      const next: UiLang = get().uiLang === 'zh' ? 'en' : 'zh';
      try {
        localStorage.setItem(LS_LANG, next);
      } catch {
        // ignore
      }
      set({ uiLang: next });
    },
    toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
    toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
    toggleFocusCanvas: () =>
      set((s) => {
        const anyOpen = s.leftSidebarOpen || s.rightSidebarOpen;
        return {
          leftSidebarOpen: !anyOpen,
          rightSidebarOpen: !anyOpen,
        };
      }),
    setLeftSidebarWidth: (w) =>
      set({ leftSidebarWidth: Math.max(175, Math.min(360, Math.round(w))) }),
    setRightSidebarWidth: (w) =>
      set({ rightSidebarWidth: Math.max(210, Math.min(400, Math.round(w))) }),
    setPendingWire: (pendingWire) => set({ pendingWire }),
    updateAiSettings: (patch) => {
      const next = { ...get().aiSettings, ...patch };
      try {
        localStorage.setItem(LS_AI_SETTINGS, JSON.stringify(next));
      } catch {
        // ignore
      }
      set({ aiSettings: next });
    },

    undo: () => {
      const { past, project, future } = get();
      if (past.length === 0) return;
      const previous = past[past.length - 1];
      const { project: validated, warnings } = revalidateProject(previous);
      schedulePersistProject(validated);
      set({
        project: validated,
        warnings,
        past: past.slice(0, -1),
        future: [cloneProject(project), ...future.slice(0, 29)],
        selectedItem: null,
      });
      get().showToast('Undo applied');
    },

    redo: () => {
      const { past, project, future } = get();
      if (future.length === 0) return;
      const nextProj = future[0];
      const { project: validated, warnings } = revalidateProject(nextProj);
      schedulePersistProject(validated);
      set({
        project: validated,
        warnings,
        past: [...past.slice(-29), cloneProject(project)],
        future: future.slice(1),
        selectedItem: null,
      });
      get().showToast('Redo applied');
    },

    loadTemplate: (templateId) => {
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);
      const built = tpl ? tpl.build(get().catalog) : buildEmptyProject();
      get().loadProject(built, `Loaded template: ${tpl?.name || templateId}`);
    },

    loadProject: (newProj, toastMsg) => {
      const prev = cloneProject(get().project);
      const { project: validated, warnings } = revalidateProject(newProj);
      schedulePersistProject(validated);
      set({
        project: validated,
        warnings,
        past: [...get().past.slice(-29), prev],
        future: [],
        selectedItem: null,
        tracedNodeId: null,
        tracedNodes: new Set(),
        tracedCables: new Set(),
      });
      if (toastMsg) get().showToast(toastMsg);
    },

    updateMetadata: (patch) => {
      mutateProject((draft) => {
        draft.metadata = { ...draft.metadata, ...patch };
      }, false);
    },

    updateBudgetConfig: (patch) => {
      mutateProject((draft) => {
        draft.budgetConfig = { ...draft.budgetConfig, ...patch };
      }, false);
    },

    setActiveRoom: (roomId) => {
      const exists = get().project.rooms.some((r) => r.id === roomId);
      if (!exists) return;
      set((s) => ({
        project: { ...s.project, activeRoomId: roomId },
        selectedItem: null,
        tracedNodeId: null,
        tracedNodes: new Set(),
        tracedCables: new Set(),
      }));
    },

    addRoom: (name, code, floor = 'G/F', capacity = 50) => {
      mutateProject((draft) => {
        const room: AVRoom = {
          id: genId('room'),
          code: code || `RM-${String(draft.rooms.length + 1).padStart(2, '0')}`,
          name: name || `Room ${draft.rooms.length + 1}`,
          floor,
          capacity,
          description: 'University AV system room.',
          zones: [
            { id: genId('zone'), name: 'Sources & Lectern', x: 40, y: 40, width: 320, height: 580, color: '#3b82f6' },
            { id: genId('zone'), name: 'AV Rack 1', x: 400, y: 40, width: 350, height: 580, color: '#8b5cf6' },
            { id: genId('zone'), name: 'Displays & Audio', x: 790, y: 40, width: 350, height: 580, color: '#10b981' },
          ],
          nodes: [],
          cables: [],
        };
        draft.rooms.push(room);
        draft.activeRoomId = room.id;
      });
      get().showToast(`Added room: ${code} — ${name}`);
    },

    updateRoom: (roomId, patch) => {
      mutateProject((draft) => {
        const room = draft.rooms.find((r) => r.id === roomId);
        if (room) Object.assign(room, patch);
      }, false);
    },

    duplicateRoom: (roomId) => {
      mutateProject((draft) => {
        const src = draft.rooms.find((r) => r.id === roomId);
        if (!src) return;
        const offsetRoom = draft.rooms.length;
        const shiftIp = (ip: string) => {
          const parts = (ip || '').trim().split('.');
          if (parts.length !== 4 || parts.some((p) => Number.isNaN(Number(p)))) return ip;
          if (parts[0] === '10') {
            return `${parts[0]}.${Math.min(250, Number(parts[1]) + offsetRoom)}.${parts[2]}.${parts[3]}`;
          }
          return `${parts[0]}.${parts[1]}.${Math.min(250, Number(parts[2]) + offsetRoom)}.${parts[3]}`;
        };
        const idMap = new Map<string, string>();
        const newNodes = src.nodes.map((n) => {
          const nid = genId('node');
          idMap.set(n.id, nid);
          return { ...n, id: nid, ip: n.ip ? shiftIp(n.ip) : '' };
        });
        const newCables = src.cables.map((c) => ({
          ...c,
          id: genId('cab'),
          fromNode: idMap.get(c.fromNode) || c.fromNode,
          toNode: idMap.get(c.toNode) || c.toNode,
        }));
        const copy: AVRoom = {
          ...src,
          id: genId('room'),
          code: `${src.code}-${draft.rooms.length + 1}`,
          name: `${src.name} (Copy)`,
          zones: src.zones.map((z) => ({ ...z, id: genId('zone') })),
          nodes: newNodes,
          cables: newCables,
        };
        draft.rooms.push(copy);
        draft.activeRoomId = copy.id;
      });
      get().showToast('Room duplicated with auto-shifted non-conflicting IP subnet!');
    },

    deleteRoom: (roomId) => {
      const rooms = get().project.rooms;
      if (rooms.length <= 1) {
        get().showToast('At least one room is required in a project.', true);
        return;
      }
      mutateProject((draft) => {
        draft.rooms = draft.rooms.filter((r) => r.id !== roomId);
        if (draft.activeRoomId === roomId) {
          draft.activeRoomId = draft.rooms[0].id;
        }
      });
      get().showToast('Room removed');
    },

    saveCurrentToSlot: async () => {
      const proj = cloneProject(get().project);
      const slots = [...get().savedSlots];
      const existingIdx = slots.findIndex(
        (s) => s.dwg === proj.metadata.dwg && s.name === proj.metadata.name
      );
      const nodeCount = proj.rooms.reduce((sum, r) => sum + r.nodes.length, 0);
      const slot: SavedProjectSlot = {
        slotId: existingIdx >= 0 ? slots[existingIdx].slotId : genId('slot'),
        savedAt: new Date().toISOString(),
        name: proj.metadata.name,
        dwg: proj.metadata.dwg,
        roomCount: proj.rooms.length,
        nodeCount,
        project: proj,
      };
      if (existingIdx >= 0) slots[existingIdx] = slot;
      else slots.unshift(slot);
      await idbSet(IDB_SAVED_SLOTS, slots).catch(() => {});
      set({ savedSlots: slots });
      get().showToast(`Saved snapshot "${proj.metadata.name}" to local IndexedDB`);
    },

    loadFromSlot: (slotId) => {
      const slot = get().savedSlots.find((s) => s.slotId === slotId);
      if (!slot) return;
      get().loadProject(cloneProject(slot.project), `Loaded project "${slot.name}"`);
    },

    deleteSlot: async (slotId) => {
      const slots = get().savedSlots.filter((s) => s.slotId !== slotId);
      await idbSet(IDB_SAVED_SLOTS, slots).catch(() => {});
      set({ savedSlots: slots });
      get().showToast('Deleted saved project slot');
    },

    addNodeFromCatalog: (typeId, x, y, rackIdOverride) => {
      const catalog = get().catalog;
      let createdId = '';
      mutateProject((_draft, room) => {
        const offset = (room.nodes.length % 6) * 28;
        const nx = x ?? 360 + offset;
        const ny = y ?? 120 + offset;
        const tpl = catalog.find((c) => c.typeId === typeId) || catalog[0];
        const countSame = room.nodes.filter((n) => n.typeId === typeId).length + 1;
        const baseTag = (tpl.typeId || 'AV').toUpperCase().slice(0, 12).replace(/_/g, '-');
        const label = `${baseTag}-${String(countSame).padStart(2, '0')}`;
        const node = createNodeFromCatalog(catalog, typeId, nx, ny, label, '');
        if (rackIdOverride) {
          node.rackId = rackIdOverride;
          if (rackIdOverride !== 'UNMOUNTED' && node.ru === 0) node.ru = 1;
        }
        room.nodes.push(node);
        createdId = node.id;
      });
      if (createdId) {
        set({ selectedItem: { kind: 'node', id: createdId } });
      }
    },

    updateNode: (nodeId, patch, recordHistory = true, roomId) => {
      mutateProject((draft, activeRoom) => {
        const targetRoom = roomId
          ? draft.rooms.find((r) => r.id === roomId) || activeRoom
          : activeRoom;
        const n = targetRoom.nodes.find((x) => x.id === nodeId);
        if (n) Object.assign(n, patch);
      }, recordHistory);
    },

    updateNodePositions: (updates, recordHistory = false) => {
      mutateProject((_draft, room) => {
        const map = new Map(updates.map((u) => [u.id, u]));
        room.nodes.forEach((n) => {
          const u = map.get(n.id);
          if (u) {
            n.x = Math.round(u.x);
            n.y = Math.round(u.y);
          }
        });
      }, recordHistory);
    },

    cloneNode: (nodeId) => {
      let newId = '';
      mutateProject((_draft, room) => {
        const src = room.nodes.find((x) => x.id === nodeId);
        if (!src) return;
        const copy: AVNodeInstance = {
          ...JSON.parse(JSON.stringify(src)),
          id: genId('node'),
          label: `${src.label}-2`,
          x: src.x + 40,
          y: src.y + 40,
          ip: '',
        };
        room.nodes.push(copy);
        newId = copy.id;
      });
      if (newId) {
        set({ selectedItem: { kind: 'node', id: newId } });
        get().showToast('Cloned equipment node');
      }
    },

    deleteNode: (nodeId) => {
      mutateProject((_draft, room) => {
        room.nodes = room.nodes.filter((n) => n.id !== nodeId);
        room.cables = room.cables.filter(
          (c) => c.fromNode !== nodeId && c.toNode !== nodeId
        );
      });
      if (get().selectedItem?.id === nodeId) set({ selectedItem: null });
    },

    addPortToNode: (nodeId, dir, name, type = 'LAN') => {
      mutateProject((_draft, room) => {
        const n = room.nodes.find((x) => x.id === nodeId);
        if (!n) return;
        const list = n[dir];
        const prefix = dir === 'inputs' ? 'in' : 'out';
        const nextIdx = list.length;
        list.push({
          id: `${prefix}_${Date.now().toString(36)}_${nextIdx}`,
          name: name || `${dir === 'inputs' ? 'In' : 'Out'} ${nextIdx + 1}`,
          type,
        });
      });
    },

    updateNodePort: (nodeId, dir, portId, patch) => {
      mutateProject((_draft, room) => {
        const n = room.nodes.find((x) => x.id === nodeId);
        if (!n) return;
        const port = n[dir].find((p) => p.id === portId);
        if (port) Object.assign(port, patch);
      });
    },

    removeNodePort: (nodeId, dir, portId) => {
      mutateProject((_draft, room) => {
        const n = room.nodes.find((x) => x.id === nodeId);
        if (!n) return;
        n[dir] = n[dir].filter((p) => p.id !== portId);
        room.cables = room.cables.filter(
          (c) =>
            !(
              (dir === 'outputs' && c.fromNode === nodeId && c.fromPort === portId) ||
              (dir === 'inputs' && c.toNode === nodeId && c.toPort === portId)
            )
        );
      });
    },

    moveRackNode: (nodeId, dir) => {
      mutateProject((_draft, room) => {
        const rackId = get().activeRackId;
        const rackNodes = room.nodes
          .filter((n) => n.ru > 0 && (n.rackId || 'RACK_1') === rackId)
          .sort((a, b) => (a.rackOrder || 0) - (b.rackOrder || 0));
        const idx = rackNodes.findIndex((n) => n.id === nodeId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= rackNodes.length) return;
        const [moved] = rackNodes.splice(idx, 1);
        rackNodes.splice(target, 0, moved);
        rackNodes.forEach((n, i) => {
          n.rackOrder = (i + 1) * 10;
        });
      });
    },

    smartSortRack: () => {
      mutateProject((_draft, room) => {
        const rackId = get().activeRackId;
        const rackNodes = room.nodes.filter(
          (n) => n.ru > 0 && (n.rackId || 'RACK_1') === rackId
        );
        const weight = (n: AVNodeInstance) => {
          if (n.isUps) return 90; // Heavy UPS at bottom
          if (n.name.toLowerCase().includes('amp') || n.name.toLowerCase().includes('功放')) return 80;
          if (n.isRackAcc && n.name.toLowerCase().includes('pdu')) return 70;
          if (n.isSwitch || n.category === 'network') return 10; // Switches near top
          if (n.category === 'control') return 20;
          if (n.category === 'video') return 30;
          if (n.category === 'audio') return 40;
          return 50;
        };
        rackNodes.sort((a, b) => weight(a) - weight(b));
        rackNodes.forEach((n, i) => {
          n.rackOrder = (i + 1) * 10;
        });
      });
      get().showToast('Smart-sorted rack: Network/Control top → Video/Audio middle → Amps/UPS bottom');
    },

    alignSelectedNodes: (nodeIds, mode) => {
      if (nodeIds.length < 2) return;
      mutateProject((_draft, room) => {
        const targets = room.nodes.filter((n) => nodeIds.includes(n.id));
        if (targets.length < 2) return;
        if (mode === 'left') {
          const minX = Math.min(...targets.map((n) => n.x));
          targets.forEach((n) => (n.x = minX));
        } else if (mode === 'top') {
          const minY = Math.min(...targets.map((n) => n.y));
          targets.forEach((n) => (n.y = minY));
        } else if (mode === 'distributeH') {
          targets.sort((a, b) => a.x - b.x);
          const first = targets[0].x;
          const last = targets[targets.length - 1].x;
          const step = Math.max(260, (last - first) / (targets.length - 1));
          targets.forEach((n, i) => (n.x = Math.round(first + i * step)));
        } else if (mode === 'distributeV') {
          targets.sort((a, b) => a.y - b.y);
          const first = targets[0].y;
          const last = targets[targets.length - 1].y;
          const step = Math.max(170, (last - first) / (targets.length - 1));
          targets.forEach((n, i) => (n.y = Math.round(first + i * step)));
        }
      });
    },

    connectPorts: (fromNode, fromPort, toNode, toPort) => {
      if (fromNode === toNode) return;
      let createdId = '';
      mutateProject((_draft, room) => {
        const sNode = room.nodes.find((n) => n.id === fromNode);
        const tNode = room.nodes.find((n) => n.id === toNode);
        if (!sNode || !tNode) return;
        const sPort = sNode.outputs.find((p) => p.id === fromPort);
        const tPort = tNode.inputs.find((p) => p.id === toPort);
        const sigType: SignalType = sPort?.type || tPort?.type || 'LAN';

        // Avoid duplicate exact connection
        if (
          room.cables.some(
            (c) =>
              c.fromNode === fromNode &&
              c.fromPort === fromPort &&
              c.toNode === toNode &&
              c.toPort === toPort
          )
        ) {
          return;
        }
        const defaultVlan =
          sigType === 'DANTE'
            ? 'VLAN 20 (Dante)'
            : sigType === 'LAN'
              ? 'VLAN 30 (AVoIP)'
              : 'N/A';
        const cab = createCable(fromNode, fromPort, toNode, toPort, sigType, 5, defaultVlan, false);
        room.cables.push(cab);
        createdId = cab.id;
      });
      if (createdId) {
        set({ selectedItem: { kind: 'cable', id: createdId } });
      }
    },

    updateCable: (cableId, patch, roomId) => {
      mutateProject((draft, activeRoom) => {
        const targetRoom = roomId
          ? draft.rooms.find((r) => r.id === roomId)
          : draft.rooms.find((r) => r.cables.some((c) => c.id === cableId)) || activeRoom;
        const cab = targetRoom?.cables.find((c) => c.id === cableId);
        if (cab) Object.assign(cab, patch);
      });
    },

    deleteCable: (cableId) => {
      mutateProject((_draft, room) => {
        room.cables = room.cables.filter((c) => c.id !== cableId);
      });
      if (get().selectedItem?.id === cableId) set({ selectedItem: null });
    },

    addZone: (name, color = '#3b82f6') => {
      let zId = '';
      mutateProject((_draft, room) => {
        const maxX = room.zones.reduce((m, z) => Math.max(m, z.x + z.width), 20);
        const zone: AVZone = {
          id: genId('zone'),
          name: name || `Zone ${room.zones.length + 1}`,
          x: room.zones.length > 0 ? maxX + 35 : 40,
          y: 40,
          width: 340,
          height: 600,
          color,
        };
        room.zones.push(zone);
        zId = zone.id;
      });
      if (zId) set({ selectedItem: { kind: 'zone', id: zId } });
    },

    updateZone: (zoneId, patch, recordHistory = false) => {
      mutateProject((_draft, room) => {
        const z = room.zones.find((x) => x.id === zoneId);
        if (z) Object.assign(z, patch);
      }, recordHistory);
    },

    moveZoneWithNodes: (zoneId, newX, newY, recordHistory = false) => {
      mutateProject((_draft, room) => {
        const z = room.zones.find((x) => x.id === zoneId);
        if (!z) return;
        const dx = Math.round(newX) - z.x;
        const dy = Math.round(newY) - z.y;
        if (dx === 0 && dy === 0) return;

        // Move every node whose center lies within the zone's previous bounds
        room.nodes.forEach((n) => {
          const cx = n.x + 124;
          const cy = n.y + 60;
          if (cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height) {
            n.x += dx;
            n.y += dy;
          }
        });

        z.x = Math.round(newX);
        z.y = Math.round(newY);
      }, recordHistory);
    },

    deleteZone: (zoneId) => {
      mutateProject((_draft, room) => {
        room.zones = room.zones.filter((z) => z.id !== zoneId);
      });
      if (get().selectedItem?.id === zoneId) set({ selectedItem: null });
    },

    autoLayoutActiveRoom: () => {
      mutateProject((draft, room) => {
        const laid = autoLayoutRoom(room);
        const idx = draft.rooms.findIndex((r) => r.id === room.id);
        if (idx >= 0) {
          draft.rooms[idx].zones = laid.zones;
          draft.rooms[idx].nodes = laid.nodes;
        }
      });
      get().showToast('✨ Auto-arranged nodes & zones cleanly with zero overlaps!');
    },

    autoAssignIPs: (roomId) => {
      mutateProject((draft, activeRoom) => {
        const room = roomId ? draft.rooms.find((r) => r.id === roomId) || activeRoom : activeRoom;
        const roomIdx = Math.max(1, draft.rooms.findIndex((r) => r.id === room.id) + 1);
        const subnetBase = `10.${10 + roomIdx}`;
        let swOctet = 2;
        let ctrlOctet = 10;
        let audioOctet = 20;
        let videoOctet = 50;

        room.nodes.forEach((n) => {
          const hasNetPort = [...n.inputs, ...n.outputs].some(
            (p) => p.type === 'LAN' || p.type === 'DANTE' || p.type === 'FIBER'
          );
          if (!hasNetPort && !n.ip) return;

          if (n.isSwitch || n.category === 'network') {
            n.ip = `${subnetBase}.10.${swOctet++}`;
          } else if (n.category === 'control' || n.isUps) {
            n.ip = `${subnetBase}.10.${ctrlOctet++}`;
          } else if (n.category === 'audio') {
            n.ip = `${subnetBase}.20.${audioOctet++}`;
          } else {
            n.ip = `${subnetBase}.30.${videoOctet++}`;
          }
        });
      });
      get().showToast('Auto-assigned non-conflicting VLAN-segmented IPs!');
    },

    fixHdmiLength: (cableId, roomId) => {
      mutateProject((draft, activeRoom) => {
        const room = roomId
          ? draft.rooms.find((r) => r.id === roomId)
          : draft.rooms.find((r) => r.cables.some((c) => c.id === cableId)) || activeRoom;
        const cab = room?.cables.find((c) => c.id === cableId);
        if (cab) cab.length = 12;
      });
      get().showToast('Updated HDMI cable run to 12m (within safe passive copper spec)');
    },

    insertDiBoxOnCable: (cableId, roomId) => {
      const catalog = get().catalog;
      mutateProject((draft, activeRoom) => {
        const room = roomId
          ? draft.rooms.find((r) => r.id === roomId)
          : draft.rooms.find((r) => r.cables.some((c) => c.id === cableId)) || activeRoom;
        if (!room) return;
        const cab = room.cables.find((c) => c.id === cableId);
        if (!cab) return;
        const sNode = room.nodes.find((n) => n.id === cab.fromNode);
        const tNode = room.nodes.find((n) => n.id === cab.toNode);
        if (!sNode || !tNode) return;

        const midX = Math.round((sNode.x + tNode.x) / 2);
        const midY = Math.round((sNode.y + tNode.y) / 2);
        const diNode = createNodeFromCatalog(
          catalog,
          'di_box',
          midX,
          midY,
          `DI-Box-${room.nodes.filter((n) => n.typeId === 'di_box').length + 1}`,
          ''
        );
        room.nodes.push(diNode);

        const origToNode = cab.toNode;
        const origToPort = cab.toPort;
        const origLen = cab.length;

        cab.toNode = diNode.id;
        cab.toPort = diNode.inputs[0]?.id || 'in_0';
        cab.length = 2;

        const outCab = createCable(
          diNode.id,
          diNode.outputs[0]?.id || 'out_0',
          origToNode,
          origToPort,
          'AUDIO',
          Math.max(5, origLen - 2),
          'Balanced XLR',
          cab.verified
        );
        room.cables.push(outCab);
      });
      get().showToast('⚡ Inserted Passive DI Box Isolator to eliminate 50Hz ground loop!');
    },

    applyValidationFix: (w) => {
      if (w.fixType === 'auto_ip') get().autoAssignIPs(w.roomId);
      else if (w.fixType === 'fix_hdmi_length' && w.targetId) get().fixHdmiLength(w.targetId, w.roomId);
      else if (w.fixType === 'insert_di_box' && w.targetId) get().insertDiBoxOnCable(w.targetId, w.roomId);
    },

    addCatalogItem: (item) => {
      const next = [item, ...get().catalog.filter((c) => c.typeId !== item.typeId)];
      idbSet(IDB_CUSTOM_CATALOG, next).catch(() => {});
      set({ catalog: next });
      get().showToast(`Added "${item.name}" to Equipment Catalog`);
    },

    updateCatalogItem: (typeId, patch) => {
      const next = get().catalog.map((c) => (c.typeId === typeId ? { ...c, ...patch } : c));
      idbSet(IDB_CUSTOM_CATALOG, next).catch(() => {});
      set({ catalog: next });
    },

    deleteCatalogItem: (typeId) => {
      const next = get().catalog.filter((c) => c.typeId !== typeId);
      idbSet(IDB_CUSTOM_CATALOG, next).catch(() => {});
      set({ catalog: next });
      get().showToast('Removed model from Catalog');
    },

    saveNodeToCatalog: (nodeId) => {
      const p = get().project;
      const room = p.rooms.find((r) => r.id === p.activeRoomId) || p.rooms[0];
      const n = room?.nodes.find((x) => x.id === nodeId);
      if (!n) return;
      const newItem: CatalogItem = {
        typeId: `custom_${Date.now().toString(36)}`,
        category: n.category,
        name: n.name,
        ru: n.ru,
        poeWatts: n.poeWatts,
        powerWatts: n.powerWatts,
        price: n.price,
        resCap: n.resCap,
        bwGbps: n.bwGbps,
        isSwitch: n.isSwitch,
        totalPorts: n.totalPorts,
        poeBudget: n.poeBudget,
        isUps: n.isUps,
        upsVa: n.upsVa,
        isRackAcc: n.isRackAcc,
        inputs: n.inputs.map(({ name, type, unbalanced }) => ({ name, type, unbalanced })),
        outputs: n.outputs.map(({ name, type, unbalanced }) => ({ name, type, unbalanced })),
        genericSpec: n.customGenericSpec?.genericTitle
          ? {
              genericTitle: n.customGenericSpec.genericTitle,
              funcDesc: n.customGenericSpec.funcDesc || '',
              perfSpec: n.customGenericSpec.perfSpec || '',
            }
          : undefined,
      };
      get().addCatalogItem(newItem);
    },

    resetCatalog: () => {
      const fresh = [...DEFAULT_CATALOG];
      idbSet(IDB_CUSTOM_CATALOG, fresh).catch(() => {});
      set({ catalog: fresh });
      get().showToast(`Reset Catalog to default (${fresh.length} models)`);
    },

    importCatalog: (items) => {
      const merged = [...get().catalog];
      let added = 0;
      items.forEach((it) => {
        if (!it.typeId || !it.name) return;
        const idx = merged.findIndex((m) => m.typeId === it.typeId);
        if (idx >= 0) merged[idx] = it;
        else {
          merged.unshift(it);
          added++;
        }
      });
      idbSet(IDB_CUSTOM_CATALOG, merged).catch(() => {});
      set({ catalog: merged });
      get().showToast(`Imported catalog (${added} new, ${merged.length} total models)`);
    },

    updateGroupPrice: (rawName, newPrice) => {
      mutateProject((draft) => {
        draft.rooms.forEach((r) => {
          r.nodes.forEach((n) => {
            if (n.name === rawName) n.price = newPrice;
          });
        });
      });
    },

    adjustGroupQty: (rawName, delta) => {
      mutateProject((draft, activeRoom) => {
        const scopedRooms = get().docScope === 'all' ? draft.rooms : [activeRoom];
        const matchingNodes: Array<{ room: AVRoom; node: AVNodeInstance }> = [];
        scopedRooms.forEach((r) => {
          r.nodes.forEach((n) => {
            if (n.name === rawName) matchingNodes.push({ room: r, node: n });
          });
        });
        if (matchingNodes.length === 0) return;

        if (delta > 0) {
          const last = matchingNodes[matchingNodes.length - 1];
          const copy: AVNodeInstance = {
            ...JSON.parse(JSON.stringify(last.node)),
            id: genId('node'),
            label: `${last.node.label.replace(/-\d+$/, '')}-${matchingNodes.length + 1}`,
            x: last.node.x + 36,
            y: last.node.y + 36,
            ip: '',
          };
          last.room.nodes.push(copy);
        } else {
          const last = matchingNodes[matchingNodes.length - 1];
          last.room.nodes = last.room.nodes.filter((n) => n.id !== last.node.id);
          last.room.cables = last.room.cables.filter(
            (c) => c.fromNode !== last.node.id && c.toNode !== last.node.id
          );
        }
      });
    },

    setLinkedDiskFileName: (name) => set({ linkedDiskFileName: name }),

    copyNodesToClipboard: (nodeIds) => {
      if (!nodeIds || nodeIds.length === 0) return;
      const p = get().project;
      const room = p.rooms.find((r) => r.id === p.activeRoomId) || p.rooms[0];
      if (!room) return;
      const idSet = new Set(nodeIds);
      const nodes = room.nodes
        .filter((n) => idSet.has(n.id))
        .map((n) => JSON.parse(JSON.stringify(n)) as AVNodeInstance);
      if (nodes.length === 0) return;
      // Copy internal cables connecting copied nodes together
      const cables = room.cables
        .filter((c) => idSet.has(c.fromNode) && idSet.has(c.toNode))
        .map((c) => JSON.parse(JSON.stringify(c)) as AVCableInstance);
      set({ clipboard: { nodes, cables, sourceRoomId: room.id } });
      get().showToast(
        `📋 Copied ${nodes.length} unit${nodes.length > 1 ? 's' : ''}${
          cables.length > 0 ? ` + ${cables.length} cable(s)` : ''
        } (Ctrl+V to paste in this or any other room)`
      );
    },

    pasteClipboardToActiveRoom: () => {
      const clip = get().clipboard;
      if (!clip || clip.nodes.length === 0) {
        get().showToast('Clipboard is empty — select device(s) and press Ctrl+C first.', true);
        return;
      }
      mutateProject((draft, activeRoom) => {
        const sameRoom = clip.sourceRoomId === activeRoom.id;
        const offsetX = sameRoom ? 45 : 0;
        const offsetY = sameRoom ? 45 : 0;
        const existingIps = new Set<string>();
        draft.rooms.forEach((r) =>
          r.nodes.forEach((n) => {
            if (n.ip) existingIps.add(n.ip.trim());
          })
        );
        const existingLabels = new Set(activeRoom.nodes.map((n) => n.label));

        const nextFreeIp = (rawIp: string): string => {
          const parts = (rawIp || '').trim().split('.');
          if (parts.length !== 4 || parts.some((p) => Number.isNaN(Number(p)))) return '';
          const a = Number(parts[0]);
          const b = Number(parts[1]);
          const c = Number(parts[2]);
          let d = Number(parts[3]) + 1;
          while (d < 250) {
            const candidate = `${a}.${b}.${c}.${d}`;
            if (!existingIps.has(candidate)) {
              existingIps.add(candidate);
              return candidate;
            }
            d += 1;
          }
          return '';
        };

        const nextUniqueLabel = (base: string): string => {
          const clean = base.replace(/-COPY\d*$/i, '');
          if (!existingLabels.has(clean)) {
            existingLabels.add(clean);
            return clean;
          }
          let i = 2;
          while (existingLabels.has(`${clean}-${i}`)) i += 1;
          const lbl = `${clean}-${i}`;
          existingLabels.add(lbl);
          return lbl;
        };

        const idMap = new Map<string, string>();
        clip.nodes.forEach((src) => {
          const nid = genId('node');
          idMap.set(src.id, nid);
          const copy: AVNodeInstance = {
            ...JSON.parse(JSON.stringify(src)),
            id: nid,
            label: nextUniqueLabel(src.label),
            x: src.x + offsetX,
            y: src.y + offsetY,
            ip: src.ip ? nextFreeIp(src.ip) : '',
            serialNo: '',
            macAddress: '',
            commissioned: false,
          };
          activeRoom.nodes.push(copy);
        });

        clip.cables.forEach((cab) => {
          const fromId = idMap.get(cab.fromNode);
          const toId = idMap.get(cab.toNode);
          if (!fromId || !toId) return;
          activeRoom.cables.push({
            ...JSON.parse(JSON.stringify(cab)),
            id: genId('cab'),
            label: '',
            fromNode: fromId,
            toNode: toId,
            verified: false,
          });
        });
      });
      get().showToast(
        `✅ Pasted ${clip.nodes.length} unit${clip.nodes.length > 1 ? 's' : ''}${
          clip.cables.length > 0 ? ` + ${clip.cables.length} cable(s)` : ''
        } with auto-assigned non-conflicting IPs`
      );
    },

    deleteNodesBatch: (nodeIds) => {
      if (!nodeIds || nodeIds.length === 0) return;
      const idSet = new Set(nodeIds);
      mutateProject((_draft, activeRoom) => {
        activeRoom.nodes = activeRoom.nodes.filter((n) => !idSet.has(n.id));
        activeRoom.cables = activeRoom.cables.filter(
          (c) => !idSet.has(c.fromNode) && !idSet.has(c.toNode)
        );
      });
      set({ selectedItem: null });
      get().showToast(`Deleted ${nodeIds.length} selected equipment unit(s)`);
    },

    commitRevisionSnapshot: (revLabel, note) => {
      const p = get().project;
      const budget = calculateProjectBudget(p);
      const totalNodes = p.rooms.reduce((s, r) => s + r.nodes.length, 0);
      const totalCables = p.rooms.reduce((s, r) => s + r.cables.length, 0);
      const cleanLabel = revLabel.trim() || `Rev 1.${(p.revisions?.length || 0) + 1}`;
      const rev: ProjectRevision = {
        revId: genId('rev'),
        revLabel: cleanLabel,
        note: note.trim() || 'Locked baseline snapshot for variation / budget tracking',
        createdAt: new Date().toISOString(),
        grandTotalHkd: budget.totals.grandTotal,
        roomCount: p.rooms.length,
        nodeCount: totalNodes,
        cableCount: totalCables,
        snapshot: {
          metadata: JSON.parse(JSON.stringify(p.metadata)),
          budgetConfig: JSON.parse(JSON.stringify(p.budgetConfig)),
          rooms: JSON.parse(JSON.stringify(p.rooms)),
        },
      };
      mutateProject((draft) => {
        draft.revisions = [rev, ...(draft.revisions || [])].slice(0, 20);
        draft.metadata.rev = cleanLabel;
      }, false);
      get().showToast(`📌 Locked Revision Snapshot: ${cleanLabel}`);
    },

    deleteRevisionSnapshot: (revId) => {
      mutateProject((draft) => {
        draft.revisions = (draft.revisions || []).filter((r) => r.revId !== revId);
      }, false);
      get().showToast('Removed revision snapshot');
    },

    bulkUpdateCatalogPrices: (updates) => {
      const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '');
      const valid = updates
        .filter((u) => u.match.trim() && Number.isFinite(u.price) && u.price >= 0)
        .map((u) => ({ key: norm(u.match), raw: u.match.trim().toLowerCase(), price: Math.round(u.price) }));

      let matchedCatalog = 0;
      const nextCatalog = get().catalog.map((item) => {
        const kName = norm(item.name);
        const kId = norm(item.typeId);
        const hit = valid.find(
          (u) => u.key === kId || u.key === kName || (u.key.length >= 4 && kName.includes(u.key))
        );
        if (hit) {
          matchedCatalog += 1;
          return { ...item, price: hit.price };
        }
        return item;
      });

      let matchedNodes = 0;
      mutateProject((draft) => {
        draft.rooms.forEach((r) => {
          r.nodes.forEach((n) => {
            const kName = norm(n.name);
            const kId = norm(n.typeId);
            const hit = valid.find(
              (u) => u.key === kId || u.key === kName || (u.key.length >= 4 && kName.includes(u.key))
            );
            if (hit) {
              n.price = hit.price;
              matchedNodes += 1;
            }
          });
        });
      });

      idbSet(IDB_CUSTOM_CATALOG, nextCatalog).catch(() => {});
      set({ catalog: nextCatalog });
      get().showToast(
        `💰 Updated ${matchedCatalog} catalog model(s) & ${matchedNodes} active canvas unit(s)`
      );
      return { matchedCatalog, matchedNodes };
    },
  };
});
