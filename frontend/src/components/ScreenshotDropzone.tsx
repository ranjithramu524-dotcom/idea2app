"use client";

import React, { useState } from "react";
import { Eye, Image as ImageIcon, Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface ScreenshotUploadItem {
  filename: string;
  data_url: string;
}

interface ScreenshotDropzoneProps {
  screenshots: ScreenshotUploadItem[];
  onScreenshotsChange: (items: ScreenshotUploadItem[]) => void;
  prompt: string;
  appType: string;
  designStyle: string;
  onVisionAnalyzed?: (analysis: any) => void;
}

export default function ScreenshotDropzone({
  screenshots,
  onScreenshotsChange,
  prompt,
  appType,
  designStyle,
  onVisionAnalyzed,
}: ScreenshotDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<any>(null);

  function processFiles(fileList: FileList | null) {
    if (!fileList) return;
    setError(null);
    const files = Array.from(fileList).slice(0, 4 - screenshots.length);

    files.forEach((file) => {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        setError(`Unsupported file '${file.name}'. Upload PNG, JPEG, or WEBP.`);
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`'${file.name}' exceeds 5 MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        onScreenshotsChange([...screenshots, { filename: file.name, data_url: dataUrl }].slice(0, 4));
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleRunVisionAnalysis() {
    if (screenshots.length === 0) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiFetch<any>("/api/multimodal/analyze-screenshot", {
        method: "POST",
        body: JSON.stringify({
          screenshots,
          prompt,
          app_type: appType,
          design_style: designStyle,
        }),
      });
      setVisionResult(res);
      onVisionAnalyzed?.(res);
    } catch (err: any) {
      setError(err.message || "Screenshot analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="rounded-2xl border border-violet-500/30 bg-[#05070d]/90 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-violet-400" />
            Screenshot-to-App Reference Studio
          </h3>
          <p className="text-xs text-slate-400">
            Drag &amp; drop up to 4 UI screenshots, wireframes, or dashboard designs (PNG/JPEG/WEBP, max 5 MB).
          </p>
        </div>

        {screenshots.length > 0 && (
          <button
            type="button"
            onClick={handleRunVisionAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
            Analyze Visual Layout
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 cursor-pointer transition ${
          dragging
            ? "border-cyan-400 bg-cyan-500/10"
            : "border-white/15 bg-[#080d1a] hover:border-violet-400/60"
        }`}
      >
        <UploadCloud className="h-8 w-8 text-violet-400" />
        <span className="mt-2 text-xs font-semibold text-white">
          Drop UI screenshots here or click to browse
        </span>
        <span className="mt-1 text-[11px] text-slate-400">
          Analyzes navigation, cards, forms, tables, palette, typography &amp; responsive layout
        </span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={(e) => processFiles(e.target.files)}
          className="hidden"
        />
      </label>

      {screenshots.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {screenshots.map((shot, idx) => (
            <div key={idx} className="group relative rounded-xl border border-white/10 bg-black/50 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shot.data_url}
                alt={shot.filename}
                className="h-28 w-full object-cover"
              />
              <div className="flex items-center justify-between px-2 py-1.5 text-[10px] text-slate-300 bg-[#070b14]">
                <span className="truncate">{shot.filename}</span>
                <button
                  type="button"
                  onClick={() => onScreenshotsChange(screenshots.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {visionResult && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-cyan-200 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Vision UI Extraction ({visionResult.vision_mode})
            </span>
            <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] text-violet-200">
              Layout: {visionResult.layout_type}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            <div>
              <p className="text-slate-300 font-semibold">Detected Sections</p>
              <p className="text-slate-400 mt-0.5">{(visionResult.detected_sections || []).join(" • ")}</p>
            </div>
            <div>
              <p className="text-slate-300 font-semibold">Detected UI Components</p>
              <p className="text-slate-400 mt-0.5">{(visionResult.detected_components || []).join(", ")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
