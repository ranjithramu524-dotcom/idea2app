"use client";

import React, { useEffect, useState } from "react";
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
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Database, Globe, Layout, RefreshCw, Shield } from "lucide-react";

const LAYER_STYLES: Record<string, { border: string; badge: string; icon: any; title: string }> = {
  auth: { border: "border-emerald-500/45", badge: "bg-emerald-500/15 text-emerald-300", icon: Shield, title: "Auth & RBAC" },
  page: { border: "border-cyan-500/45", badge: "bg-cyan-500/15 text-cyan-300", icon: Layout, title: "Frontend Page" },
  api: { border: "border-violet-500/45", badge: "bg-violet-500/15 text-violet-300", icon: Globe, title: "API Route" },
  entity: { border: "border-pink-500/45", badge: "bg-pink-500/15 text-pink-300", icon: Database, title: "DB Entity" },
};

function BlueprintNodeCard({ data }: NodeProps) {
  const item = data as any;
  const st = LAYER_STYLES[item.layer] || LAYER_STYLES.page;
  const Icon = st.icon;
  return (
    <div className={`w-56 rounded-xl border ${st.border} bg-[#0a0f1d]/95 p-3 shadow-lg text-left`}>
      <Handle type="target" position={Position.Left} className="!bg-cyan-400 !w-2 !h-2" />
      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${st.badge}`}>
        <Icon className="h-3 w-3" />
        {st.title}
      </span>
      <p className="mt-1.5 text-xs font-bold text-white truncate">{item.label}</p>
      <p className="mt-0.5 text-[10px] font-mono text-slate-400 truncate">{item.subtitle}</p>
      <Handle type="source" position={Position.Right} className="!bg-violet-400 !w-2 !h-2" />
    </div>
  );
}

const nodeTypes = { blueprintNode: BlueprintNodeCard };

export default function ApplicationBlueprintGraph({
  specification,
  schemaData,
  endpoints,
  dependencyMatrix,
  onRegenerateComponent,
  busySection,
}: {
  specification: any;
  schemaData: any;
  endpoints: any[];
  dependencyMatrix?: any[];
  onRegenerateComponent?: (section: string, instruction: string) => void;
  busySection?: string | null;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selected, setSelected] = useState<any>(null);

  useEffect(() => {
    const builtNodes: Node[] = [];
    const builtEdges: Edge[] = [];

    // Column 0: Authentication Flow
    builtNodes.push({
      id: "auth-flow",
      type: "blueprintNode",
      position: { x: 20, y: 120 },
      data: {
        id: "auth-flow",
        layer: "auth",
        label: "Auth & RBAC Security",
        subtitle: "bcrypt -> JWT Bearer -> Roles",
        detail: "Verifies credentials, issues scoped JWT access tokens, and enforces role-based access control on all generated routes.",
        section: "auth",
        regenInstruction: "Ensure role-based access permissions and auth flow cover all roles cleanly",
      },
    });

    // Column 1: Frontend Pages
    const pages = specification?.pages || [];
    pages.slice(0, 7).forEach((p: any, i: number) => {
      const nid = `page-${p.id || i}`;
      builtNodes.push({
        id: nid,
        type: "blueprintNode",
        position: { x: 300, y: 20 + i * 105 },
        data: {
          id: nid,
          layer: "page",
          label: p.name,
          subtitle: p.route,
          detail: p.description || `Page type: ${p.type}. Roles: ${(p.role_access || []).join(", ")}`,
          entity: p.entity,
          section: p.type === "dashboard" ? "hero" : "tables",
          regenInstruction: `Refine ${p.name} UI component and improve layout clarity`,
        },
      });
      builtEdges.push({
        id: `e-auth-${nid}`,
        source: "auth-flow",
        target: nid,
        style: { stroke: "#334155" },
      });
    });

    // Column 2: REST API Routes
    const entities = schemaData?.entities || [];
    const shownEps = endpoints.slice(0, 7);
    shownEps.forEach((ep: any, i: number) => {
      const nid = `api-${i}`;
      const entName = ep.specification?.entity || "";
      builtNodes.push({
        id: nid,
        type: "blueprintNode",
        position: { x: 600, y: 20 + i * 105 },
        data: {
          id: nid,
          layer: "api",
          label: `${ep.method} ${ep.endpoint}`,
          subtitle: entName ? `Entity: ${entName}` : "FastAPI Endpoint",
          detail: ep.specification?.description || "Authenticated REST API handler.",
          section: "apis",
          regenInstruction: `Verify API validation rules for ${ep.endpoint}`,
        },
      });

      const matchingPage = pages.find((p: any) => p.entity && p.entity === entName);
      if (matchingPage) {
        const pid = `page-${matchingPage.id || pages.indexOf(matchingPage)}`;
        builtEdges.push({
          id: `e-${pid}-${nid}`,
          source: pid,
          target: nid,
          animated: true,
          style: { stroke: "#06b6d4" },
        });
      }
      if (entName && entities.some((e: any) => e.name === entName)) {
        builtEdges.push({
          id: `e-${nid}-ent-${entName}`,
          source: nid,
          target: `ent-${entName}`,
          style: { stroke: "#8b5cf6" },
        });
      }
    });

    // Column 3: Database Entities
    entities.slice(0, 6).forEach((ent: any, i: number) => {
      const nid = `ent-${ent.name}`;
      builtNodes.push({
        id: nid,
        type: "blueprintNode",
        position: { x: 900, y: 40 + i * 115 },
        data: {
          id: nid,
          layer: "entity",
          label: ent.label || ent.name,
          subtitle: `${(ent.fields || []).length} columns`,
          detail: `Fields: ${(ent.fields || []).map((f: any) => f.name).join(", ")}`,
          section: "tables",
          regenInstruction: `Optimize searchable table & schema display for ${ent.name}`,
        },
      });
    });

    setNodes(builtNodes);
    setEdges(builtEdges);
  }, [specification, schemaData, endpoints, dependencyMatrix, setNodes, setEdges]);

  return (
    <div className="space-y-3">
      <div className="h-[360px] rounded-xl border border-white/10 bg-[#04060c] overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) => setSelected(node.data)}
          nodeTypes={nodeTypes}
          fitView
        >
          <Background color="#1e293b" gap={20} />
          <Controls />
          <MiniMap nodeColor="#8b5cf6" />
        </ReactFlow>
      </div>

      {selected && (
        <div className="rounded-xl border border-cyan-500/30 bg-[#05070d] p-3.5 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-2xl">
            <p className="font-bold text-white">
              {selected.label} <span className="ml-2 font-mono text-[11px] text-cyan-300">{selected.subtitle}</span>
            </p>
            <p className="text-[11px] text-slate-300">{selected.detail}</p>
          </div>
          {onRegenerateComponent && selected.regenInstruction && (
            <button
              onClick={() => onRegenerateComponent(selected.section || "ui", selected.regenInstruction)}
              disabled={busySection !== null && busySection !== undefined}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${busySection === selected.section ? "animate-spin" : ""}`} />
              Regenerate Component
            </button>
          )}
        </div>
      )}
    </div>
  );
}
