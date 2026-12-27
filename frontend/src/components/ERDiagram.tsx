"use client";

import React, { useEffect } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Database, Key, Link2 } from "lucide-react";

function TableNode({ data }: NodeProps) {
  const table = data as any;
  return (
    <div className="w-64 rounded-xl border border-cyan-500/40 bg-[#0b1120]/95 shadow-xl overflow-hidden">
      <Handle type="target" position={Position.Left} className="!bg-cyan-400" />
      <div className="flex items-center gap-2 border-b border-white/10 bg-gradient-to-r from-violet-900/50 to-cyan-900/40 px-3 py-2">
        <Database className="h-3.5 w-3.5 text-cyan-300" />
        <span className="text-xs font-bold text-white">{table.label || table.id}</span>
        <span className="ml-auto text-[10px] font-mono text-slate-400">{table.id}</span>
      </div>
      <div className="divide-y divide-white/5 p-2 text-[11px]">
        {(table.fields || []).map((f: any) => (
          <div key={f.name} className="flex items-center justify-between py-1 px-1">
            <span className="flex items-center gap-1.5 text-slate-200 font-mono">
              {f.primary_key && <Key className="h-3 w-3 text-amber-400" />}
              {f.foreign_key && <Link2 className="h-3 w-3 text-cyan-400" />}
              {f.name}
            </span>
            <span className="text-slate-400">{f.type}</span>
          </div>
        ))}
      </div>
      <Handle type="source" position={Position.Right} className="!bg-violet-400" />
    </div>
  );
}

const nodeTypes = { erTable: TableNode };

export default function ERDiagram({ schemaData }: { schemaData: any }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    const erNodes = (schemaData?.er_nodes || []).map((n: any, idx: number) => ({
      id: n.id,
      type: "erTable",
      position: n.position || { x: 50 + (idx % 3) * 310, y: 50 + Math.floor(idx / 3) * 260 },
      data: n,
    }));
    const erEdges = (schemaData?.er_edges || []).map((e: any) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: true,
      style: { stroke: "#06b6d4", strokeWidth: 2 },
      labelStyle: { fill: "#cbd5e1", fontSize: 10 },
      labelBgStyle: { fill: "#090d1a" },
    }));
    setNodes(erNodes);
    setEdges(erEdges);
  }, [schemaData, setNodes, setEdges]);

  return (
    <div className="h-[460px] w-full rounded-2xl border border-white/10 bg-[#05070d] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background color="rgba(148,163,184,0.12)" gap={20} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
