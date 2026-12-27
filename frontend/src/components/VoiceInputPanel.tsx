"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Pause, Play, Sparkles, Trash2, Upload } from "lucide-react";
import { API_BASE_URL, apiFetch, getStoredToken } from "@/lib/api";

interface VoiceInputPanelProps {
  transcript: string;
  onTranscriptChange: (val: string) => void;
  onVoiceAnalyzed?: (analysis: any) => void;
}

export default function VoiceInputPanel({
  transcript,
  onTranscriptChange,
  onVoiceAnalyzed,
}: VoiceInputPanelProps) {
  const [supported, setSupported] = useState(false);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [transcribingFile, setTranscribingFile] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [analysisSummary, setAnalysisSummary] = useState<any>(null);

  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef(transcript);
  transcriptRef.current = transcript;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setSupported(Boolean(SR));
    }
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  function startRecording() {
    setNotice(null);
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setNotice("Browser SpeechRecognition is unavailable here. Type or paste your spoken requirements below, or upload an audio file if an OpenAI Whisper key is configured.");
      return;
    }

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: any) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += chunk + " ";
        } else {
          interimChunk += chunk;
        }
      }
      setInterimText(interimChunk);
      if (finalChunk.trim()) {
        const next = `${transcriptRef.current} ${finalChunk}`.replace(/\s+/g, " ").trim();
        onTranscriptChange(next);
      }
    };

    recognition.onerror = (event: any) => {
      setNotice(`Microphone recognition notice: ${event.error}. You can edit the transcript manually anytime.`);
      setRecording(false);
      setPaused(false);
    };

    recognition.onend = () => {
      setInterimText("");
      setRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
    setPaused(false);
  }

  function pauseRecording() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setRecording(false);
    setPaused(true);
  }

  function stopRecording() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setRecording(false);
    setPaused(false);
    setInterimText("");
  }

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscribingFile(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const token = getStoredToken();
      const res = await fetch(`${API_BASE_URL}/api/multimodal/transcribe`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (data.transcript) {
        onTranscriptChange(`${transcript} ${data.transcript}`.trim());
        setNotice(data.message || "Audio transcribed.");
      } else {
        setNotice(data.message || "Audio transcription unavailable without OpenAI API key.");
      }
    } catch (err: any) {
      setNotice(err.message || "Audio upload failed.");
    } finally {
      setTranscribingFile(false);
    }
  }

  async function handleAnalyzeVoice() {
    if (transcript.trim().length < 5) {
      setNotice("Speak or enter at least a short sentence describing your app first.");
      return;
    }
    setAnalyzing(true);
    setNotice(null);
    try {
      const res = await apiFetch<any>("/api/multimodal/analyze-voice", {
        method: "POST",
        body: JSON.stringify({ transcript: transcript.trim() }),
      });
      setAnalysisSummary(res.summary);
      onVoiceAnalyzed?.(res);
    } catch (err: any) {
      setNotice(err.message || "Voice analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-[#05070d]/90 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Mic className="h-4 w-4 text-cyan-400" />
            Voice-to-App Studio &amp; Live Transcript
          </h3>
          <p className="text-xs text-slate-400">
            {supported
              ? "Click Record to dictate your idea, or edit the transcript manually."
              : "Browser speech recognition not detected — type your voice script or upload audio if Whisper is configured."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Mic className="h-3.5 w-3.5" />
              {paused ? "Resume Recording" : "Start Microphone"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={pauseRecording}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200"
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-200 animate-pulse"
              >
                <MicOff className="h-3.5 w-3.5" /> Stop
              </button>
            </>
          )}

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200 cursor-pointer hover:bg-white/10">
            {transcribingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>Upload Audio</span>
            <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
          </label>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {notice}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] text-slate-400">
            Editable Voice Transcript {recording ? "• Listening..." : ""}
          </span>
          {transcript && (
            <button
              type="button"
              onClick={() => onTranscriptChange("")}
              className="text-[11px] text-slate-400 hover:text-red-300 inline-flex items-center gap-1"
            >
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          )}
        </div>
        <textarea
          rows={3}
          value={interimText ? `${transcript} ${interimText}`.trim() : transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder='Example: "Create a student management application with login, attendance, marks, faculty dashboard, student profile, database storage, and report generation."'
          className="w-full rounded-xl border border-white/10 bg-[#080d1a] p-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              onTranscriptChange(
                "Create a student management application with login, attendance, marks, faculty dashboard, student profile, database storage, and report generation."
              )
            }
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-white/10"
          >
            <Play className="inline h-3 w-3 mr-1" /> Load Sample Voice Prompt
          </button>
        </div>
        <button
          type="button"
          onClick={handleAnalyzeVoice}
          disabled={analyzing || transcript.trim().length < 5}
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-50"
        >
          {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          Extract Entities &amp; Roles from Voice
        </button>
      </div>

      {analysisSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px]">
          <div>
            <p className="text-slate-400 font-semibold">Roles Detected</p>
            <p className="text-cyan-300 mt-0.5">{analysisSummary.roles_detected?.join(", ") || "-"}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold">Pages Planned</p>
            <p className="text-violet-300 mt-0.5">{analysisSummary.pages_detected?.join(", ") || "-"}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold">DB Entities</p>
            <p className="text-pink-300 mt-0.5">{analysisSummary.entities_detected?.join(", ") || "-"}</p>
          </div>
        </div>
      )}
    </div>
  );
}
