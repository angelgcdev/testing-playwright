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
  Save,
  Workflow,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Row } from "@/shared/types/domain";

type StartNodeData = { label: string };
type FlowNodeData = {
  flowId: string;
  label: string;
  stepsCount: number;
  hasSession: boolean;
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
    <div className="min-w-[200px] max-w-[240px] rounded-2xl bg-card px-4 py-3 text-card-foreground shadow-[0_4px_18px_rgba(13,27,42,0.12)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.45)]">
      <Handle
        type="target"
        position={Position.Left}
        className="!size-3 !border-2 !border-background !bg-primary"
      />
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
            <Workflow className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{data.label}</div>
            <div className="text-[11px] text-muted-foreground">
              {data.stepsCount} {data.stepsCount === 1 ? "paso" : "pasos"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => data.onRemove(id)}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
          title="Quitar nodo"
          aria-label={"Quitar " + data.label}
        >
          <X className="size-3.5" />
        </button>
      </div>
      {data.hasSession && (
        <div className="mt-2">
          <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">
            Sesión guardada
          </span>
        </div>
      )}
      <Handle
        type="source"
        position={Position.Right}
        className="!size-3 !border-2 !border-background !bg-primary"
      />
    </div>
  );
}

const nodeTypes = {
  start: StartNode,
  flowStep: FlowStepNode,
};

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
  savedFlowIds,
  busy,
  onSave,
  onClose,
}: {
  flows: Row[];
  savedFlowIds?: string[];
  busy: boolean;
  onSave: (name: string, steps: { action: "Flujo"; target: string }[]) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const initialNodes: Node[] = useMemo(
    () => [
      {
        id: "start",
        type: "start",
        position: { x: 40, y: 180 },
        data: { label: "Inicio" },
        deletable: false,
      },
    ],
    [],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const removeNode = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setError("");
    },
    [setNodes, setEdges],
  );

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
        onRemove: removeNode,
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
    setNodes(initialNodes);
    setEdges([]);
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Escribe un nombre para la secuencia.");
      return;
    }
    const compiled = compileSequence(nodes, edges);
    if (compiled.error) {
      setError(compiled.error);
      return;
    }
    setError("");
    onSave(trimmed, compiled.steps);
  };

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
            placeholder="Nombre del flujo unido (ej. Flujo completo de productos)"
            className="max-w-sm"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
          />
          {connectedCount > 0 && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {connectedCount} {connectedCount === 1 ? "flujo conectado" : "flujos conectados"}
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
          <Button type="button" size="sm" disabled={busy} onClick={handleSave}>
            <Save />
            Guardar flujo
          </Button>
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
            Flujos guardados
          </div>
          <p className="text-[11px] text-muted-foreground">
            Pulsa un flujo para añadirlo al lienzo y conéctalos arrastrando de un punto a otro.
          </p>
          <div className="mt-1 flex flex-col gap-2">
            {flows.map((flow) => (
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
                    {flow.steps.length} {flow.steps.length === 1 ? "paso" : "pasos"}
                  </div>
                </div>
                <Plus className="size-4 shrink-0 text-primary" />
              </button>
            ))}
            {!flows.length && (
              <p className="text-xs text-muted-foreground">
                Aún no hay flujos guardados.
              </p>
            )}
          </div>
        </aside>

        <div className="relative min-h-[360px] flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
          >
            <Background gap={20} size={1} />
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
