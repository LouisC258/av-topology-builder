import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type OnConnectStartParams,
  useReactFlow,
} from '@xyflow/react';
import {
  Activity,
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyStart,
  CheckCircle2,
  Columns3,
  Hand,
  Hash,
  HelpCircle,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  PlusSquare,
  Rows3,
  Tag,
  Wand2,
  X,
} from 'lucide-react';
import { SIGNAL_TYPES } from '../../data/signals';
import { estimateNodeHeight, NODE_WIDTH } from '../../engine/layout';
import { computeRoomCableRoutes } from '../../engine/wireRouter';
import { getUiText } from '../../i18n/ui';
import { useAVStore } from '../../store/useAVStore';
import type { SignalLayer, SignalType } from '../../types/av';
import { AVEquipmentNode } from './AVEquipmentNode';
import { AVZoneNode } from './AVZoneNode';
import { AVCableEdge } from './AVCableEdge';
import {
  CanvasContextMenu,
  QuickAddSpotlight,
  QuickStartHelpModal,
  type ContextMenuState,
} from './CanvasOverlays';

const nodeTypes = {
  avEquipment: AVEquipmentNode,
  avZone: AVZoneNode,
};

const edgeTypes = {
  avCable: AVCableEdge,
};

function TopologyCanvasInner() {
  const {
    project,
    uiLang,
    theme,
    cadStyle,
    signalFilter,
    traceMode,
    tracedNodeId,
    tracedNodes,
    tracedCables,
    testMode,
    showCableTags,
    selectedItem,
    leftSidebarOpen,
    rightSidebarOpen,
    focusRequest,
    pendingWire,
    setSignalFilter,
    toggleTraceMode,
    setTracedNode,
    toggleTestMode,
    toggleCableTags,
    setSelectedItem,
    openInspectorFor,
    updateNode,
    cloneNode,
    toggleLeftSidebar,
    toggleRightSidebar,
    toggleFocusCanvas,
    toggleCadStyle,
    setPendingWire,
    updateNodePositions,
    updateZone,
    moveZoneWithNodes,
    connectPorts,
    updateCable,
    addZone,
    autoAssignIPs,
    autoLayoutActiveRoom,
    addNodeFromCatalog,
    alignSelectedNodes,
    copyNodesToClipboard,
    pasteClipboardToActiveRoom,
    deleteNodesBatch,
    deleteNode,
    deleteCable,
    deleteZone,
  } = useAVStore();

  const t = getUiText(uiLang);
  const { screenToFlowPosition, fitView, setCenter } = useReactFlow();
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [canvasMode, setCanvasMode] = useState<'pan' | 'select'>('pan');
  const [dragWire, setDragWire] = useState<{
    nodeId: string;
    portId: string;
    signalType: SignalType;
  } | null>(null);
  const [quickAdd, setQuickAdd] = useState<{
    open: boolean;
    flowPos: { x: number; y: number } | null;
  }>({ open: false, flowPos: null });
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const activeRoom = useMemo(
    () => project.rooms.find((r) => r.id === project.activeRoomId) || project.rooms[0],
    [project.rooms, project.activeRoomId]
  );

  const layerTabs: Array<{ id: SignalLayer; label: string; dot: string }> = [
    { id: 'ALL', label: t.layerAll, dot: 'bg-slate-300' },
    { id: 'VIDEO', label: t.layerVideo, dot: 'bg-pink-400' },
    { id: 'AUDIO', label: t.layerAudio, dot: 'bg-emerald-400' },
    { id: 'NET', label: t.layerNet, dot: 'bg-blue-400' },
    { id: 'CTRL', label: t.layerCtrl, dot: 'bg-slate-400' },
  ];

  // Fit view when room changes OR when sidebars collapse/expand so big diagram fills the viewport!
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.08, duration: 240 });
    }, 60);
    return () => clearTimeout(timer);
  }, [activeRoom?.id, project.metadata.id, leftSidebarOpen, rightSidebarOpen, fitView]);

  // Smooth Camera Fly-To when user clicks a Smart Engineering Warning
  useEffect(() => {
    if (!focusRequest || !activeRoom) return;
    if (focusRequest.kind === 'node') {
      const n = activeRoom.nodes.find((x) => x.id === focusRequest.id);
      if (n) setCenter(n.x + 124, n.y + 70, { zoom: 1.05, duration: 420 });
    } else if (focusRequest.kind === 'cable') {
      const c = activeRoom.cables.find((x) => x.id === focusRequest.id);
      if (c) {
        const s = activeRoom.nodes.find((x) => x.id === c.fromNode);
        const target = activeRoom.nodes.find((x) => x.id === c.toNode);
        if (s && target) {
          setCenter((s.x + target.x) / 2 + 124, (s.y + target.y) / 2 + 60, {
            zoom: 0.95,
            duration: 420,
          });
        }
      }
    } else if (focusRequest.kind === 'zone') {
      const z = activeRoom.zones.find((x) => x.id === focusRequest.id);
      if (z) setCenter(z.x + z.width / 2, z.y + z.height / 2, { zoom: 0.85, duration: 420 });
    }
  }, [focusRequest, activeRoom, setCenter]);

  // Keyboard shortcuts: Delete, Escape, Ctrl+C/V/D (cross-room copy/paste), [ / ] (sidebars), F (focus)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (pendingWire) setPendingWire(null);
        if (contextMenu) setContextMenu(null);
        return;
      }
      if (inInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const targets =
          selectedNodeIds.length > 0
            ? selectedNodeIds
            : selectedItem?.kind === 'node'
              ? [selectedItem.id]
              : [];
        if (targets.length > 0) {
          e.preventDefault();
          copyNodesToClipboard(targets);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipboardToActiveRoom();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        const targets =
          selectedNodeIds.length > 0
            ? selectedNodeIds
            : selectedItem?.kind === 'node'
              ? [selectedItem.id]
              : [];
        if (targets.length > 0) {
          e.preventDefault();
          copyNodesToClipboard(targets);
          pasteClipboardToActiveRoom();
        }
        return;
      }

      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setQuickAdd({ open: true, flowPos: null });
      } else if (e.key === '[') {
        e.preventDefault();
        toggleLeftSidebar();
      } else if (e.key === ']') {
        e.preventDefault();
        toggleRightSidebar();
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleFocusCanvas();
      } else if (e.key === '?') {
        setHelpOpen((v) => !v);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 1) {
          deleteNodesBatch(selectedNodeIds);
          setSelectedNodeIds([]);
          return;
        }
        if (!selectedItem) return;
        if (selectedItem.kind === 'node') deleteNode(selectedItem.id);
        else if (selectedItem.kind === 'cable') deleteCable(selectedItem.id);
        else if (selectedItem.kind === 'zone') deleteZone(selectedItem.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedItem,
    selectedNodeIds,
    pendingWire,
    contextMenu,
    copyNodesToClipboard,
    pasteClipboardToActiveRoom,
    deleteNodesBatch,
    deleteNode,
    deleteCable,
    deleteZone,
    setPendingWire,
    toggleLeftSidebar,
    toggleRightSidebar,
    toggleFocusCanvas,
  ]);

  const activeWire = dragWire || pendingWire;

  const handlePortClick = useCallback(
    (
      nodeId: string,
      portId: string,
      dir: 'inputs' | 'outputs',
      signalType: SignalType
    ) => {
      if (dir === 'outputs') {
        // Start or toggle click-wiring from this output port
        if (pendingWire && pendingWire.nodeId === nodeId && pendingWire.portId === portId) {
          setPendingWire(null);
        } else {
          setPendingWire({ nodeId, portId, signalType });
        }
      } else if (dir === 'inputs' && pendingWire) {
        if (pendingWire.nodeId !== nodeId) {
          connectPorts(pendingWire.nodeId, pendingWire.portId, nodeId, portId);
        }
        setPendingWire(null);
      }
    },
    [pendingWire, setPendingWire, connectPorts]
  );

  const handleNodeContextMenu = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      setSelectedItem({ kind: 'node', id: nodeId });
      setContextMenu({ kind: 'node', id: nodeId, x: e.clientX, y: e.clientY });
    },
    [setSelectedItem]
  );

  const handleCableContextMenu = useCallback(
    (e: React.MouseEvent, cableId: string) => {
      setSelectedItem({ kind: 'cable', id: cableId });
      setContextMenu({ kind: 'cable', id: cableId, x: e.clientX, y: e.clientY });
    },
    [setSelectedItem]
  );

  const handleZoneContextMenu = useCallback(
    (e: React.MouseEvent, zoneId: string) => {
      setSelectedItem({ kind: 'zone', id: zoneId });
      setContextMenu({ kind: 'zone', id: zoneId, x: e.clientX, y: e.clientY });
    },
    [setSelectedItem]
  );

  const handlePaneContextMenu = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      e.preventDefault();
      const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setContextMenu({ kind: 'pane', x: e.clientX, y: e.clientY, flowPos });
    },
    [screenToFlowPosition]
  );

  const handleAutoFitZone = useCallback(
    (zoneId: string) => {
      if (!activeRoom) return;
      const z = activeRoom.zones.find((x) => x.id === zoneId);
      if (!z) return;

      // Include any node overlapping or inside the zone (even overflowing out bottom/right!)
      const contained = activeRoom.nodes.filter((n) => {
        const nh = estimateNodeHeight(n);
        const cx = n.x + NODE_WIDTH / 2;
        const cy = n.y + nh / 2;
        return (
          (cx >= z.x - 40 && cx <= z.x + z.width + 60 && cy >= z.y - 20 && cy <= z.y + z.height + 240) ||
          (n.x < z.x + z.width && n.x + NODE_WIDTH > z.x && n.y < z.y + z.height && n.y + nh > z.y)
        );
      });

      if (contained.length === 0) return;

      const padX = 28;
      const padTop = 48;
      const padBottom = 30;
      const minX = Math.min(...contained.map((n) => n.x)) - padX;
      const minY = Math.min(...contained.map((n) => n.y)) - padTop;
      const maxX = Math.max(...contained.map((n) => n.x + NODE_WIDTH)) + padX;
      const maxY = Math.max(...contained.map((n) => n.y + estimateNodeHeight(n))) + padBottom;

      updateZone(
        zoneId,
        {
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.max(280, Math.round(maxX - minX)),
          height: Math.max(220, Math.round(maxY - minY)),
        },
        true
      );
    },
    [activeRoom, updateZone]
  );

  const rfNodes = useMemo<Node[]>(() => {
    if (!activeRoom) return [];

    const zNodes: Node[] = activeRoom.zones.map((z) => ({
      id: `zone__${z.id}`,
      type: 'avZone',
      position: { x: z.x, y: z.y },
      style: { width: z.width, height: z.height },
      zIndex: -10,
      selected: selectedItem?.kind === 'zone' && selectedItem.id === z.id,
      data: {
        zone: z,
        cadStyle,
        isZh: uiLang === 'zh',
        isSelected: selectedItem?.kind === 'zone' && selectedItem.id === z.id,
        onSelect: (id: string) => setSelectedItem({ kind: 'zone', id }),
        onOpenInspector: (id: string) => openInspectorFor('zone', id),
        onRenameZone: (id: string, name: string) => updateZone(id, { name }, true),
        onResize: (
          id: string,
          x: number,
          y: number,
          width: number,
          height: number,
          recordHistory: boolean
        ) =>
          updateZone(
            id,
            { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) },
            recordHistory
          ),
        onAutoFitZone: handleAutoFitZone,
        onColorZone: (id: string, color: string) => updateZone(id, { color }, true),
        onDeleteZone: (id: string) => deleteZone(id),
        onZoneContextMenu: handleZoneContextMenu,
      },
    }));

    const eNodes: Node[] = activeRoom.nodes.map((n) => {
      const isTraced = traceMode && tracedNodeId ? tracedNodes.has(n.id) : false;
      const isDimmedByTrace = Boolean(traceMode && tracedNodeId && !isTraced);
      return {
        id: n.id,
        type: 'avEquipment',
        position: { x: n.x, y: n.y },
        zIndex: 10,
        selected: selectedItem?.kind === 'node' && selectedItem.id === n.id,
        data: {
          node: n,
          cadStyle,
          isZh: uiLang === 'zh',
          dimmed: isDimmedByTrace,
          traced: isTraced,
          isSelected: selectedItem?.kind === 'node' && selectedItem.id === n.id,
          traceMode,
          connectingSignal: activeWire?.signalType || null,
          connectingFromNodeId: activeWire?.nodeId || null,
          connectingFromPortId: activeWire?.portId || null,
          onSelect: (id: string) => setSelectedItem({ kind: 'node', id }),
          onOpenInspector: (id: string) => openInspectorFor('node', id),
          onRenameNode: (id: string, label: string) => updateNode(id, { label }, true),
          onClone: (id: string) => cloneNode(id),
          onDelete: (id: string) => deleteNode(id),
          onTrace: (id: string) => setTracedNode(id),
          onPortClick: handlePortClick,
          onNodeContextMenu: handleNodeContextMenu,
        },
      };
    });

    return [...zNodes, ...eNodes];
  }, [
    activeRoom,
    cadStyle,
    uiLang,
    selectedItem,
    traceMode,
    tracedNodeId,
    tracedNodes,
    activeWire,
    setSelectedItem,
    openInspectorFor,
    updateNode,
    cloneNode,
    deleteNode,
    deleteZone,
    setTracedNode,
    updateZone,
    handleAutoFitZone,
    handleZoneContextMenu,
    handlePortClick,
    handleNodeContextMenu,
  ]);

  const cableRoutes = useMemo(() => {
    if (!activeRoom) return new Map();
    return computeRoomCableRoutes(activeRoom.nodes, activeRoom.cables, activeRoom.zones, {
      cornerRadius: cadStyle ? 2 : 8,
    });
  }, [activeRoom, cadStyle]);

  const rfEdges = useMemo<Edge[]>(() => {
    if (!activeRoom) return [];
    return activeRoom.cables.map((cab, idx) => {
      const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.LAN;
      const dimmedByLayer = signalFilter !== 'ALL' && spec.layer !== signalFilter;
      const isTraced = traceMode && tracedNodeId ? tracedCables.has(cab.id) : false;
      const dimmedByTrace = Boolean(traceMode && tracedNodeId && !isTraced);
      const route = cableRoutes.get(cab.id);
      return {
        id: cab.id,
        type: 'avCable',
        source: cab.fromNode,
        sourceHandle: cab.fromPort,
        target: cab.toNode,
        targetHandle: cab.toPort,
        animated: isTraced,
        selected: selectedItem?.kind === 'cable' && selectedItem.id === cab.id,
        data: {
          cable: cab,
          cableIndex: idx,
          routedPoints: route?.points,
          routedLabelX: route?.labelX,
          routedLabelY: route?.labelY,
          jumpCrossings: route?.jumpCrossings || [],
          cadStyle,
          dimmed: dimmedByLayer || dimmedByTrace,
          traced: isTraced,
          showTag: showCableTags,
          testMode,
          isSelected: selectedItem?.kind === 'cable' && selectedItem.id === cab.id,
          onSelect: (id: string) => setSelectedItem({ kind: 'cable', id }),
          onToggleVerify: (id: string) => updateCable(id, { verified: !cab.verified }),
          onUpdateLength: (id: string, length: number) => updateCable(id, { length }),
          onNudgeLane: (id: string, deltaPx: number | 'reset') =>
            updateCable(id, {
              customOffset: deltaPx === 'reset' ? 0 : (cab.customOffset || 0) + deltaPx,
            }),
          onCableContextMenu: handleCableContextMenu,
        },
      };
    });
  }, [
    activeRoom,
    cableRoutes,
    cadStyle,
    signalFilter,
    traceMode,
    tracedNodeId,
    tracedCables,
    showCableTags,
    testMode,
    selectedItem,
    setSelectedItem,
    updateCable,
    handleCableContextMenu,
  ]);

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const equipPosUpdates: Array<{ id: string; x: number; y: number }> = [];
      let draggingEnded = false;

      changes.forEach((ch) => {
        if (ch.type === 'position' && ch.position) {
          if (ch.id.startsWith('zone__')) {
            const zId = ch.id.replace('zone__', '');
            moveZoneWithNodes(
              zId,
              Math.round(ch.position.x),
              Math.round(ch.position.y),
              ch.dragging === false
            );
          } else {
            equipPosUpdates.push({
              id: ch.id,
              x: ch.position.x,
              y: ch.position.y,
            });
            if (ch.dragging === false) draggingEnded = true;
          }
        }
      });

      if (equipPosUpdates.length > 0) {
        updateNodePositions(equipPosUpdates, draggingEnded);
      }
    },
    [updateNodePositions, moveZoneWithNodes]
  );

  const handleConnectStart = useCallback(
    (_e: MouseEvent | TouchEvent, params: OnConnectStartParams) => {
      if (!params.nodeId || !params.handleId || !activeRoom) return;
      const n = activeRoom.nodes.find((x) => x.id === params.nodeId);
      const port = n?.outputs.find((p) => p.id === params.handleId);
      if (port) {
        setDragWire({ nodeId: params.nodeId, portId: params.handleId, signalType: port.type });
      }
    },
    [activeRoom]
  );

  const handleConnectEnd = useCallback(() => {
    setDragWire(null);
  }, []);

  const handleConnect = useCallback(
    (conn: Connection) => {
      setDragWire(null);
      setPendingWire(null);
      if (conn.source && conn.sourceHandle && conn.target && conn.targetHandle) {
        connectPorts(conn.source, conn.sourceHandle, conn.target, conn.targetHandle);
      }
    },
    [connectPorts, setPendingWire]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const typeId = e.dataTransfer.getData('application/av-catalog-type');
      if (!typeId) return;
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNodeFromCatalog(typeId, Math.round(pos.x - 110), Math.round(pos.y - 40));
    },
    [screenToFlowPosition, addNodeFromCatalog]
  );

  const handleSelectionChange = useCallback(({ nodes }: { nodes: Node[] }) => {
    const next = nodes.filter((n) => n.type === 'avEquipment').map((n) => n.id);
    setSelectedNodeIds((prev) =>
      prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next
    );
  }, []);

  const contextNode =
    contextMenu?.kind === 'node' && contextMenu.id
      ? activeRoom?.nodes.find((n) => n.id === contextMenu.id)
      : undefined;
  const contextCable =
    contextMenu?.kind === 'cable' && contextMenu.id
      ? activeRoom?.cables.find((c) => c.id === contextMenu.id)
      : undefined;
  const contextZone =
    contextMenu?.kind === 'zone' && contextMenu.id
      ? activeRoom?.zones.find((z) => z.id === contextMenu.id)
      : undefined;

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Main React Flow Full-Bleed Viewport (Maximum Canvas Space!) */}
      <div
        className="flex-1 relative"
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={handleDrop}
        onDoubleClick={(e) => {
          // Only trigger Quick-Add when double-clicking empty background pane
          const target = e.target as HTMLElement;
          if (target.classList.contains('react-flow__pane')) {
            const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
            setQuickAdd({ open: true, flowPos: pos });
          }
        }}
      >
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={handleNodesChange}
          onConnectStart={handleConnectStart}
          onConnectEnd={handleConnectEnd}
          onConnect={handleConnect}
          onPaneClick={() => {
            setSelectedItem(null);
            if (pendingWire) setPendingWire(null);
            if (traceMode && tracedNodeId) setTracedNode(null);
          }}
          onPaneContextMenu={handlePaneContextMenu}
          onSelectionChange={handleSelectionChange}
          snapToGrid
          snapGrid={[10, 10]}
          selectionOnDrag={canvasMode === 'select'}
          panOnDrag={canvasMode === 'pan' ? true : [1, 2]}
          minZoom={0.25}
          maxZoom={2}
          defaultEdgeOptions={{ type: 'avCable' }}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.2}
            color={theme === 'light' ? '#cbd5e1' : '#1e293b'}
          />
          <Controls position="bottom-left" style={{ marginBottom: 60 }} />
          <MiniMap
            position="bottom-right"
            bgColor={theme === 'light' ? '#ffffff' : '#0f172a'}
            nodeColor={(n) =>
              n.type === 'avZone'
                ? theme === 'light'
                  ? '#cbd5e1'
                  : '#334155'
                : '#0ea5e9'
            }
            nodeStrokeColor={(n) => (n.type === 'avZone' ? '#64748b' : '#38bdf8')}
            nodeStrokeWidth={2}
            maskColor={theme === 'light' ? 'rgba(226, 232, 240, 0.55)' : 'rgba(15, 23, 42, 0.55)'}
            style={{ width: 145, height: 88, marginBottom: 60 }}
          />
        </ReactFlow>

        {/* TOP-LEFT FLOATING PILL: Collapse Catalog + Signal Layer Filter */}
        <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 flex-wrap">
          <button
            onClick={toggleLeftSidebar}
            className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 shadow-lg backdrop-blur"
            title={`${leftSidebarOpen ? t.hideCatalog : t.showCatalog} ([)`}
          >
            {leftSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4 text-cyan-400" />
            )}
          </button>

          <div className="flex items-center gap-0.5 bg-slate-900/90 backdrop-blur p-1 rounded-xl border border-slate-700/80 shadow-lg">
            <Layers className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 shrink-0" />
            {layerTabs.map((lt) => (
              <button
                key={lt.id}
                onClick={() => setSignalFilter(lt.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap transition ${
                  signalFilter === lt.id
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${lt.dot}`} />
                <span>{lt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* TOP-RIGHT FLOATING PILL: Collapse Inspector */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
          {selectedNodeIds.length >= 2 && (
            <div className="flex items-center gap-1 bg-cyan-950/90 backdrop-blur border border-cyan-500/50 px-2 py-1 rounded-xl shadow-lg">
              <span className="text-[10px] text-cyan-300 font-semibold px-1">
                {selectedNodeIds.length}x
              </span>
              <button
                onClick={() => alignSelectedNodes(selectedNodeIds, 'left')}
                className="p-1 hover:bg-cyan-500/20 rounded text-cyan-200"
                title="Align Left"
              >
                <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => alignSelectedNodes(selectedNodeIds, 'top')}
                className="p-1 hover:bg-cyan-500/20 rounded text-cyan-200"
                title="Align Top"
              >
                <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => alignSelectedNodes(selectedNodeIds, 'distributeH')}
                className="p-1 hover:bg-cyan-500/20 rounded text-cyan-200"
                title="Distribute Horizontally"
              >
                <Columns3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => alignSelectedNodes(selectedNodeIds, 'distributeV')}
                className="p-1 hover:bg-cyan-500/20 rounded text-cyan-200"
                title="Distribute Vertically"
              >
                <Rows3 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={toggleCadStyle}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold shadow-lg backdrop-blur transition ${
              cadStyle
                ? 'bg-slate-900/90 text-emerald-400 border-emerald-500/50'
                : 'bg-slate-900/90 text-slate-400 border-slate-700/80'
            }`}
            title="Toggle CAD Schematic Style vs Rounded Studio Style"
          >
            {cadStyle ? '📐 CAD' : 'Studio'}
          </button>

          <button
            onClick={toggleFocusCanvas}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 shadow-lg backdrop-blur transition ${
              !leftSidebarOpen && !rightSidebarOpen
                ? 'bg-cyan-600 text-white border-cyan-500'
                : 'bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border-slate-700/80'
            }`}
            title={
              uiLang === 'zh'
                ? '一鍵收合/展開左右兩欄（快捷鍵 F）'
                : 'Toggle Full Canvas Focus Mode (Hotkey F)'
            }
          >
            {!leftSidebarOpen && !rightSidebarOpen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>
              {!leftSidebarOpen && !rightSidebarOpen
                ? uiLang === 'zh'
                  ? '還原雙欄 (F)'
                  : 'Panels (F)'
                : uiLang === 'zh'
                  ? '全圖模式 (F)'
                  : 'Full Map (F)'}
            </span>
          </button>

          <button
            onClick={toggleRightSidebar}
            className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 shadow-lg backdrop-blur"
            title={`${rightSidebarOpen ? t.hideInspector : t.showInspector} (])`}
          >
            {rightSidebarOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4 text-cyan-400" />
            )}
          </button>
        </div>

        {/* CLICK-TO-WIRE FLOATING BANNER */}
        {pendingWire && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-xl bg-emerald-950/95 border border-emerald-400/70 text-emerald-200 text-xs font-semibold shadow-2xl flex items-center gap-2.5 backdrop-blur">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>
              [{SIGNAL_TYPES[pendingWire.signalType]?.label}] {t.clickWireHint}
            </span>
            <button
              onClick={() => setPendingWire(null)}
              className="p-0.5 rounded hover:bg-emerald-800/60 text-emerald-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* FIGMA-STYLE BOTTOM-CENTER FLOATING DOCK */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-2xl px-2 py-1.5 shadow-2xl">
          {/* Pan vs Select */}
          <div className="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800">
            <button
              onClick={() => setCanvasMode('pan')}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition ${
                canvasMode === 'pan' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title="Pan Mode (Left-click drag moves canvas)"
            >
              <Hand className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.panMode}</span>
            </button>
            <button
              onClick={() => setCanvasMode('select')}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition ${
                canvasMode === 'select' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title="Box-Select Mode (Drag rectangle to multi-select)"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.selectMode}</span>
            </button>
          </div>

          <div className="w-px h-5 bg-slate-700/70 mx-0.5" />

          <button
            onClick={() => setQuickAdd({ open: true, flowPos: null })}
            className="px-2.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shadow"
            title="Quick-Add Equipment (Ctrl+K or Double-Click Canvas)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Quick Add</span>
          </button>

          <button
            onClick={() => {
              autoLayoutActiveRoom();
              setTimeout(() => fitView({ padding: 0.1, duration: 250 }), 60);
            }}
            className="px-2 py-1.5 rounded-xl hover:bg-slate-800 text-cyan-300 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
            title="Auto-Layout: Arrange zones & nodes cleanly with zero overlaps"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{t.autoLayout}</span>
          </button>

          <button
            onClick={() => addZone(`Zone ${(activeRoom?.zones.length || 0) + 1}`, '#0ea5e9')}
            className="px-2 py-1.5 rounded-xl hover:bg-slate-800 text-slate-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap"
            title="Add new location zone"
          >
            <PlusSquare className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden xl:inline">{t.addZone}</span>
          </button>

          <button
            onClick={() => autoAssignIPs()}
            className="px-2 py-1.5 rounded-xl hover:bg-slate-800 text-slate-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap"
            title="Auto-Assign non-conflicting VLAN IPs"
          >
            <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden xl:inline">{t.autoIp}</span>
          </button>

          <div className="w-px h-5 bg-slate-700/70 mx-0.5" />

          <button
            onClick={toggleTraceMode}
            className={`px-2 py-1.5 rounded-xl text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition ${
              traceMode
                ? 'bg-amber-500/25 text-amber-300 border border-amber-500/50'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title={t.signalTrace}
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">{t.signalTrace}</span>
          </button>

          <button
            onClick={toggleTestMode}
            className={`px-2 py-1.5 rounded-xl text-[11px] font-medium flex items-center gap-1 whitespace-nowrap transition ${
              testMode
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title={t.tcCheck}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">{t.tcCheck}</span>
          </button>

          <button
            onClick={toggleCableTags}
            className={`p-1.5 rounded-xl transition ${
              showCableTags ? 'text-cyan-300 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-800'
            }`}
            title="Toggle Cable ID & Length Tags"
          >
            <Tag className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setHelpOpen(true)}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-cyan-300"
            title="Quick-Start Guide & Shortcuts (?)"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Drawing Ref Chip (bottom-left above controls) */}
        <div className="pointer-events-none absolute bottom-3 left-14 bg-slate-900/85 backdrop-blur border border-slate-800 rounded-lg px-2.5 py-1 shadow hidden 2xl:flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
          <Hash className="w-3 h-3 text-cyan-400" />
          <span className="text-cyan-300">{project.metadata.dwg}</span>
          <span>•</span>
          <span>{activeRoom?.code}</span>
          <span>•</span>
          <span className="text-emerald-400">{project.metadata.rev}</span>
        </div>
      </div>

      {/* Overlays */}
      <QuickAddSpotlight
        open={quickAdd.open}
        flowPos={quickAdd.flowPos}
        onClose={() => setQuickAdd({ open: false, flowPos: null })}
      />
      <CanvasContextMenu
        menu={contextMenu}
        node={contextNode}
        cable={contextCable}
        zone={contextZone}
        onQuickAddHere={(flowPos) => setQuickAdd({ open: true, flowPos: flowPos || null })}
        onAutoFitZone={handleAutoFitZone}
        onFitView={() => fitView({ padding: 0.08, duration: 250 })}
        onClose={() => setContextMenu(null)}
      />
      <QuickStartHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export function TopologyCanvas() {
  return (
    <ReactFlowProvider>
      <TopologyCanvasInner />
    </ReactFlowProvider>
  );
}
