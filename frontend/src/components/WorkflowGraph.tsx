"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AlertTriangle, CheckCircle2, Plus, RefreshCw, Shield, Database, Globe, Layout, CheckSquare } from "lucide-react";

export interface WorkflowNodeData {
  node_id: string;
  node_type: string;
  label: string;
  action: string;
  inputs?: string[];
  outputs?: string[];
  dependencies?: string[];
  api_connection?: string | null;
  database_operation?: string | null;
  error_handling?: string;
  position?: { x: number; y: number };
}

export interface WorkflowSpec {
  workflow_name?: string;
  nodes: WorkflowNodeData[];
  edges: Array<{ id: string; source: string; target: string; animated?: boolean }>;
}

const NODE_STYLE: Record<string, { border: string; badge: string; icon: any }> = {
  ui_page: { border: "border-cyan-500/50", badge: "bg-cyan-500/15 text-cyan-300", icon: Layout },
  validation: { border: "border-amber-500/50", badge: "bg-amber-500/15 text-amber-300", icon: CheckSquare },
  api_call: { border: "border-violet-500/50", badge: "bg-violet-500/15 text-violet-300", icon: Globe },
  security: { border: "border-emerald-500/50", badge: "bg-emerald-500/15 text-emerald-300", icon: Shield },
  db_operation: { border: "border-pink-500/50", badge: "bg-pink-500/15 text-pink-300", icon: Database },
  integration: { border: "border-blue-500/50", badge: "bg-blue-500/15 text-blue-300", icon: Globe },
};

function CustomWorkflowNode({ data }: NodeProps) {
  const wf = data as unknown as WorkflowNodeData;
  const style = NODE_STYLE[wf.node_type] || NODE_STYLE.api_call;
  const Icon = style.icon;

  return (
    <div className={`w-60 rounded-xl border ${style.border} bg-[#0b1120]/95 p-3 shadow-xl text-left`}>
      <Handle type="target" position={Position.Left} className="!bg-cyan-400 !w-2.5 !h-2.5" />
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${style.badge}`}>
          <Icon className="h-3 w-3" />
          {wf.node_type}
        </span>
        <span className="text-[10px] font-mono text-slate-500 truncate max-w-[85px]">{wf.node_id}</span>
      </div>
      <p className="mt-2 text-xs font-bold text-white leading-snug">{wf.label}</p>
      <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{wf.action}</p>
      {(wf.api_connection || wf.database_operation) && (
        <div className="mt-2 pt-2 border-t border-white/10 space-y-0.5 text-[10px] font-mono">
          {wf.api_connection && <p className="text-violet-300 truncate">API: {wf.api_connection}</p>}
          {wf.database_operation && <p className="text-pink-300 truncate">DB: {wf.database_operation}</p>}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-violet-400 !w-2.5 !h-2.5" />
    </div>
  );
}

const nodeTypes = { workflowNode: CustomWorkflowNode };

export default function WorkflowGraph({
  workflow,
  validationReport,
  editable = true,
  onSaveWorkflow,
  onValidate,
}: {
  workflow: WorkflowSpec;
  validationReport?: any;
  editable?: boolean;
  onSaveWorkflow?: (wf: WorkflowSpec) => Promise<void> | void;
  onValidate?: (wf: WorkflowSpec) => Promise<void> | void;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNode, setSelectedNode] = useState<WorkflowNodeData | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const mappedNodes: Node[] = (workflow?.nodes || []).map((n, idx) => ({
      id: n.node_id,
      type: "workflowNode",
      position: n.position || { x: 60 + (idx % 4) * 280, y: 60 + Math.floor(idx / 4) * 180 },
      data: n as any,
    }));
    const mappedEdges: Edge[] = (workflow?.edges || []).map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: true,
      style: { stroke: "#8b5cf6", strokeWidth: 2 },
    }));
    setNodes(mappedNodes);
    setEdges(mappedEdges);
  }, [workflow, setNodes, setEdges]);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!editable) return;
      setEdges((eds) =>
        addEdge({ ...connection, animated: true, style: { stroke: "#06b6d4", strokeWidth: 2 } }, eds)
      );
    },
    [editable, setEdges]
  );

  function buildUpdatedWorkflow(): WorkflowSpec {
    const updatedNodes: WorkflowNodeData[] = nodes.map((n) => {
      const d = n.data as unknown as WorkflowNodeData;
      const incomingDeps = edges.filter((e) => e.target === n.id).map((e) => e.source);
      return {
        ...d,
        dependencies: Array.from(new Set(incomingDeps)),
        position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      };
    });
    const updatedEdges = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: true,
    }));
    return {
      workflow_name: workflow?.workflow_name || "Application Workflow",
      nodes: updatedNodes,
      edges: updatedEdges,
    };
  }

  function handleAddNode() {
    const id = `node_custom_${nodes.length + 1}`;
    const newNodeData: WorkflowNodeData = {
      node_id: id,
      node_type: "api_call",
      label: `Custom Step #${nodes.length + 1}`,
      action: "Custom workflow action",
      inputs: ["authorized_context"],
      outputs: ["custom_result"],
      dependencies: [],
      position: { x: 120, y: 80 + nodes.length * 40 },
    };
    setNodes((nds) => [
      ...nds,
      { id, type: "workflowNode", position: newNodeData.position!, data: newNodeData as any },
    ]);
    setSelectedNode(newNodeData);
  }

  async function handleSave() {
    if (!onSaveWorkflow) return;
    setSaving(true);
    try {
      await onSaveWorkflow(buildUpdatedWorkflow());
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {validationReport?.valid ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Workflow Valid ({validationReport.checks_passed}/{validationReport.total_checks} checks)
            </span>
          ) : validationReport ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              {validationReport.errors?.length || 0} Error(s), {validationReport.warnings?.length || 0} Warning(s)
            </span>
          ) : null}
        </div>

        {editable && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddNode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" /> Add Node
            </button>
            {onValidate && (
              <button
                type="button"
                onClick={() => onValidate(buildUpdatedWorkflow())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/20"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Validate DAG
              </button>
            )}
            {onSaveWorkflow && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="gradient-btn rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                {saving ? "Saving..." : "Save Workflow"}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="h-[480px] w-full rounded-2xl border border-white/10 bg-[#05070d] overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => setSelectedNode(node.data as unknown as WorkflowNodeData)}
          nodeTypes={nodeTypes}
          fitView
        >
          <Background color="rgba(148,163,184,0.12)" gap={20} />
          <Controls />
          <MiniMap nodeColor="#8b5cf6" maskColor="rgba(6,8,15,0.8)" />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="glass-panel rounded-xl p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              Node Inspector: {selectedNode.label} ({selectedNode.node_id})
            </span>
            <button onClick={() => setSelectedNode(null)} className="text-slate-400 hover:text-white">
              Close
            </button>
          </div>
          {editable ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                value={selectedNode.label}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedNode({ ...selectedNode, label: val });
                  setNodes((nds) =>
                    nds.map((n) =>
                      n.id === selectedNode.node_id ? { ...n, data: { ...n.data, label: val } } : n
                    )
                  );
                }}
                className="rounded-lg border border-white/10 bg-[#05070d] px-2.5 py-1.5 text-white"
                placeholder="Node Label"
              />
              <input
                value={selectedNode.action}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedNode({ ...selectedNode, action: val });
                  setNodes((nds) =>
                    nds.map((n) =>
                      n.id === selectedNode.node_id ? { ...n, data: { ...n.data, action: val } } : n
                    )
                  );
                }}
                className="rounded-lg border border-white/10 bg-[#05070d] px-2.5 py-1.5 text-white"
                placeholder="Node Action"
              />
            </div>
          ) : (
            <p className="text-slate-300">{selectedNode.action}</p>
          )}
        </div>
      )}
    </div>
  );
}
