"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowLeft,
  Eraser,
  Play,
  Plus,
  Puzzle,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Row } from "@/shared/types/domain";

export function isFlowSequence(item: Row): boolean {
  return (
    Array.isArray(item.steps) &&
    item.steps.length > 0 &&
    item.steps.every((step: Row) => step.action === "Flujo")
  );
}

type StartNodeData = { label: string };
type FlowNodeData = {
  flowId: string;
  label: string;
  stepsCount: number;
  hasSession: boolean;
  connected: boolean;
  onRemove: (id: string) => void;
};

function StartNode({ data }: NodeProps<Node<StartNodeData>>) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-[0_6px_18px_rgba(0,0,0,0.2)]">
      <Play className="size-3.5 fill-current" />
      <span>{data.label}</span>
      <Handle
        type="source"
        position={Position.Right}
        className="!size-3 !border-2 !border-background !bg-primary"
      />
    </div>
  );
}

function FlowStepNode({ id, data }: NodeProps<Node<FlowNodeData>>) {
  return (
    <div
      className={`group relative flex size-36 flex-col items-center justify-center gap-2 rounded-2xl bg-card p-3 text-center text-card-foreground shadow-[0_4px_20px_rgba(13,27,42,0.14)] transition-opacity dark:bg-popover dark:shadow-[0_6px_24px_rgba(0,0,0,0.5)] ${
        data.connected ? "" : "opacity-55"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!-left-2 !size-4 !border-0 !bg-card dark:!bg-popover"
      />
      {data.hasSession && (
        <span
          className="absolute left-3 top-3 size-2 rounded-full bg-success"
          title="Sesión guardada"
          aria-label="Sesión guardada"
        />
      )}
      <button
        type="button"
        onClick={() => data.onRemove(id)}
        className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-destructive group-hover:opacity-100"
        title="Quitar nodo"
        aria-label={"Quitar " + data.label}
      >
        <X className="size-3.5" />
      </button>
      <span className="grid size-11 place-items-center rounded-xl bg-muted text-foreground">
        <Puzzle className="size-5" />
      </span>
      <div className="w-full px-1">
        <div className="line-clamp-2 break-words text-xs font-semibold leading-tight text-foreground">
          {data.label}
        </div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {data.connected
            ? `${data.stepsCount} ${data.stepsCount === 1 ? "paso" : "pasos"}`
            : "Sin conectar"}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-2 !size-4 !border-0 !bg-card dark:!bg-popover"
      />
    </div>
  );
}

const nodeTypes = {
  start: StartNode,
  flowStep: FlowStepNode,
};

function getConnectedNodeIds(edges: Edge[]): Set<string> {
  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const list = outgoing.get(edge.source) || [];
    list.push(edge.target);
    outgoing.set(edge.source, list);
  }
  const visited = new Set<string>(["start"]);
  const queue = ["start"];
  while (queue.length) {
    const current = queue.shift()!;
    for (const next of outgoing.get(current) || []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

function compileSequence(nodes: Node[], edges: Edge[]): {
  steps: { action: "Flujo"; target: string }[];
  error?: string;
} {
  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const list = outgoing.get(edge.source) || [];
    list.push(edge.target);
    outgoing.set(edge.source, list);
  }

  const ordered: string[] = [];
  const visited = new Set<string>(["start"]);
  let current = "start";

  while (true) {
    const nextList = outgoing.get(current) || [];
    if (nextList.length === 0) break;
    if (nextList.length > 1) {
      return {
        steps: [],
        error: "Conecta cada flujo a un solo siguiente paso (secuencia lineal).",
      };
    }
    const nextId = nextList[0];
    if (visited.has(nextId)) {
      return {
        steps: [],
        error: "Hay un ciclo en las conexiones. Revisa las flechas.",
      };
    }
    visited.add(nextId);
    ordered.push(nextId);
    current = nextId;
  }

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const steps = ordered.flatMap((nodeId) => {
    const node = nodesById.get(nodeId);
    const flowId = (node?.data as FlowNodeData | undefined)?.flowId;
    return flowId ? [{ action: "Flujo" as const, target: flowId }] : [];
  });

  if (!steps.length) {
    return {
      steps: [],
      error: "Conecta al menos un flujo desde el nodo Inicio.",
    };
  }

  return { steps };
}

export function FlowBuilder({
  flows,
  initialFlow,
  savedFlowIds,
  busy,
  onSave,
  onSaveAndRun,
  onClose,
}: {
  flows: Row[];
  initialFlow?: Row;
  savedFlowIds?: string[];
  busy: boolean;
  onSave: (
    name: string,
    steps: { action: "Flujo"; target: string }[],
    existingId?: string,
  ) => void;
  onSaveAndRun?: (
    name: string,
    steps: { action: "Flujo"; target: string }[],
    existingId?: string,
  ) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialFlow?.name || "");
  const [error, setError] = useState("");

  const pieceFlows = useMemo(
    () => flows.filter((flow) => !isFlowSequence(flow) && flow.id !== initialFlow?.id),
    [flows, initialFlow?.id],
  );

  const removeNodeRef = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setError("");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const { initialNodes, initialEdges } = useMemo(() => {
    const startNode: Node = {
      id: "start",
      type: "start",
      position: { x: 40, y: 180 },
      data: { label: "Inicio" },
      deletable: false,
    };
    const builtNodes: Node[] = [startNode];
    const builtEdges: Edge[] = [];
    let prevId = "start";

    if (initialFlow && Array.isArray(initialFlow.steps)) {
      initialFlow.steps.forEach((step: Row, index: number) => {
        const refFlow = flows.find((f) => f.id === step.target);
        if (!refFlow) return;
        const nodeId = `flow-${index}-${refFlow.id.slice(0, 6)}`;
        builtNodes.push({
          id: nodeId,
          type: "flowStep",
          position: { x: 40 + (index + 1) * 280, y: 165 },
          data: {
            flowId: refFlow.id,
            label: refFlow.name,
            stepsCount: refFlow.steps.length,
            hasSession: Boolean(savedFlowIds?.includes(refFlow.id)),
            connected: true,
            onRemove: removeNodeRef,
          },
        });
        builtEdges.push({
          id: `e-${prevId}-${nodeId}`,
          source: prevId,
          target: nodeId,
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { strokeWidth: 2 },
        });
        prevId = nodeId;
      });
    }

    return { initialNodes: builtNodes, initialEdges: builtEdges };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFlow?.id]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);

  const onConnect = useCallback(
    (connection: Connection) => {
      setError("");
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed },
            style: { strokeWidth: 2 },
          },
          eds,
        ),
      );
    },
    [setEdges],
  );

  const addFlowNode = (flow: Row) => {
    setError("");
    const nodeId = "flow-" + crypto.randomUUID().slice(0, 8);
    const lastNode = nodes.at(-1);
    const nextX = lastNode ? lastNode.position.x + 280 : 320;
    const nextY = lastNode ? lastNode.position.y : 165;

    const newNode: Node<FlowNodeData> = {
      id: nodeId,
      type: "flowStep",
      position: { x: nextX, y: Math.max(40, nextY) },
      data: {
        flowId: flow.id,
        label: flow.name,
        stepsCount: flow.steps.length,
        hasSession: Boolean(savedFlowIds?.includes(flow.id)),
        connected: true,
        onRemove: removeNodeRef,
      },
    };

    setNodes((nds) => [...nds, newNode]);
    if (lastNode) {
      setEdges((eds) =>
        addEdge(
          {
            id: `e-${lastNode.id}-${nodeId}`,
            source: lastNode.id,
            target: nodeId,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed },
            style: { strokeWidth: 2 },
          },
          eds,
        ),
      );
    }
  };

  const handleClear = () => {
    setError("");
    setNodes([
      {
        id: "start",
        type: "start",
        position: { x: 40, y: 180 },
        data: { label: "Inicio" },
        deletable: false,
      },
    ]);
    setEdges([]);
  };

  const handleSave = (runAfter = false) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Escribe un nombre para el flujo.");
      return;
    }
    const compiled = compileSequence(nodes, edges);
    if (compiled.error) {
      setError(compiled.error);
      return;
    }
    setError("");
    if (runAfter && onSaveAndRun) {
      onSaveAndRun(trimmed, compiled.steps, initialFlow?.id);
    } else {
      onSave(trimmed, compiled.steps, initialFlow?.id);
    }
  };

  const connectedIds = useMemo(() => getConnectedNodeIds(edges), [edges]);

  const renderedNodes = useMemo(
    () =>
      nodes.map((node) =>
        node.type === "flowStep"
          ? {
              ...node,
              data: {
                ...node.data,
                connected: connectedIds.has(node.id),
                onRemove: removeNodeRef,
              },
            }
          : node,
      ),
    [nodes, connectedIds, removeNodeRef],
  );

  const connectedCount = useMemo(() => {
    const compiled = compileSequence(nodes, edges);
    return compiled.error ? 0 : compiled.steps.length;
  }, [nodes, edges]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 md:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <ArrowLeft />
            Volver
          </Button>
          <Input
            aria-label="Nombre de la secuencia"
            placeholder="Nombre de la secuencia (ej. Flujo completo de productos)"
            className="max-w-sm"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
          />
          {connectedCount > 0 && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {connectedCount}{" "}
              {connectedCount === 1 ? "flujo conectado" : "flujos conectados"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || nodes.length <= 1}
            onClick={handleClear}
          >
            <Eraser />
            Limpiar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => handleSave(false)}
          >
            <Save />
            {initialFlow ? "Guardar cambios" : "Guardar flujo"}
          </Button>
          {onSaveAndRun && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => handleSave(true)}
            >
              <Play />
              Guardar y ejecutar
            </Button>
          )}
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="border-b border-destructive/20 bg-destructive/10 px-6 py-2 text-xs font-medium text-destructive"
        >
          {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex max-h-44 flex-col gap-2 overflow-y-auto border-b border-border bg-card/60 p-4 md:max-h-none md:w-64 md:border-r md:border-b-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Bloques grabados
          </div>
          <p className="text-[11px] text-muted-foreground">
            Pulsa un flujo para añadirlo al lienzo y conéctalos arrastrando de un punto a otro.
          </p>
          <div className="mt-1 flex flex-col gap-2">
            {pieceFlows.map((flow) => (
              <button
                key={flow.id}
                type="button"
                onClick={() => addFlowNode(flow)}
                className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2.5 text-left text-xs shadow-[0_2px_8px_rgba(13,27,42,0.06)] transition-colors hover:bg-muted/60 dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">
                    {flow.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {flow.steps.length}{" "}
                    {flow.steps.length === 1 ? "paso" : "pasos"}
                  </div>
                </div>
                <Plus className="size-4 shrink-0 text-primary" />
              </button>
            ))}
            {!pieceFlows.length && (
              <p className="text-xs text-muted-foreground">
                No hay flujos grabados disponibles.
              </p>
            )}
          </div>
        </aside>

        <div className="relative min-h-[360px] flex-1">
          <ReactFlow
            nodes={renderedNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
            className="bg-muted dark:bg-sidebar [&_.react-flow__controls]:overflow-hidden [&_.react-flow__controls]:rounded-xl [&_.react-flow__controls]:border [&_.react-flow__controls]:border-border [&_.react-flow__controls]:bg-card [&_.react-flow__controls-button]:border-border [&_.react-flow__controls-button]:bg-card [&_.react-flow__controls-button]:text-foreground [&_.react-flow__controls-button]:fill-current hover:[&_.react-flow__controls-button]:bg-muted"
          >
            <Background gap={22} size={1} className="opacity-40" />
            <Controls />
          </ReactFlow>
          {nodes.length <= 1 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="rounded-2xl bg-card/90 px-5 py-3 text-center text-xs text-muted-foreground shadow-card backdrop-blur-sm">
                Haz clic en un flujo de la izquierda para añadirlo y conectarlo desde <strong>Inicio</strong>.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
