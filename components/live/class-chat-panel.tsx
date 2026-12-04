"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Delete,
  Eraser,
  Hand,
  Keyboard,
  Loader2,
  MessageSquare,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { useSignRecognition } from "@/hooks/use-sign-recognition";
import type { ChatMessagePayload } from "@/lib/realtime/types";
import { CHAT_TEXT_MAX } from "@/lib/chat/lecture-chat";
import { displayForLabel } from "@/lib/sign/vocabulary";
import { cn } from "@/lib/utils";
import { formatOffset } from "@/components/transcript/format";
import { SignPrivacyNote } from "@/components/sign/SignPrivacyNote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";

type InputMode = "TEXT" | "SIGN";

export function ClassChatPanel({
  lectureId,
  messages,
}: {
  lectureId: string;
  messages: ChatMessagePayload[];
}) {
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState<InputMode>("TEXT");
  const [draft, setDraft] = useState("");
  const [sendingText, setSendingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const r = useSignRecognition(lectureId);
  const { camera, model, snapshot, settings, status } = r;
  const active = status === "active";
  const canAct = model.status === "ready";
  const guess = snapshot.guess;

  // Auto-scroll temporary chat feed when new messages arrive.
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  function switchMode(next: InputMode) {
    if (next === mode) return;
    if (mode === "SIGN" && active) r.stop();
    setMode(next);
  }

  async function submitText(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sendingText) return;
    setSendingText(true);
    setTextError(null);
    try {
      const res = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientMessageId: crypto.randomUUID(),
          text,
          inputMode: "TEXT",
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.status === 409) setTextError("This lecture is not live anymore.");
        else if (res.status === 429) setTextError("You're sending messages too quickly. Wait a moment.");
        else if (res.status === 401) setTextError("Session expired. Sign in again.");
        else setTextError(body?.error === "INVALID_BODY" ? "Please enter a valid message." : "Could not send message.");
        return;
      }
      setDraft("");
    } catch {
      setTextError("Network error while sending message.");
    } finally {
      setSendingText(false);
    }
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-4 text-primary" aria-hidden />
            <CardTitle className="text-base">Class chat &amp; doubts</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {active && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-destructive/50 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive"
              >
                <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-hidden />
                Cam on
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="class-chat-body"
            >
              {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
              {open ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[11px]">
            Temporary · This lecture only
          </Badge>
          <span className="text-xs text-muted-foreground">Not added to the lecture transcript</span>
        </div>
      </CardHeader>

      <CardContent id="class-chat-body" className={cn("space-y-4", !open && "hidden")}>
        {/* All-chat feed */}
        <div
          role="log"
          aria-live="polite"
          aria-label="Temporary class chat messages"
          className="h-60 space-y-2.5 overflow-y-auto rounded-lg border bg-black/30 p-3"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-3 text-center text-xs text-muted-foreground">
              <p className="font-medium text-foreground/80">No questions or messages yet</p>
              <p className="mt-1">Students and teachers can ask or answer doubts below by typing or using ASL.</p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-zinc-100">{m.authorName}</span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      m.authorRole === "TEACHER"
                        ? "bg-primary/15 text-primary"
                        : "bg-white/10 text-zinc-300",
                    )}
                  >
                    {m.authorRole === "TEACHER" ? "Teacher" : "Student"}
                  </span>
                  {m.inputMode === "SIGN" && (
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-300">
                      ASL Sign
                    </span>
                  )}
                  <span className="ml-auto font-mono text-[11px] tabular-nums text-zinc-400">
                    {formatOffset(m.offsetMs)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-zinc-100">{m.text}</p>
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>

        {/* Input mode switcher: Type vs ASL Sign */}
        <div role="tablist" aria-label="Chat input mode" className="grid grid-cols-2 gap-1.5 rounded-lg border bg-muted/40 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "TEXT"}
            onClick={() => switchMode("TEXT")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              mode === "TEXT" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Keyboard className="size-3.5" aria-hidden />
            Type question
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "SIGN"}
            onClick={() => switchMode("SIGN")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              mode === "SIGN" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Hand className="size-3.5" aria-hidden />
            ASL Sign language
          </button>
        </div>

        {/* Typed Q&A composer */}
        {mode === "TEXT" && (
          <form onSubmit={(e) => void submitText(e)} className="space-y-2">
            <div className="flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask a doubt or send a message…"
                maxLength={CHAT_TEXT_MAX}
                disabled={sendingText}
                aria-label="Class chat message"
              />
              <Button type="submit" disabled={sendingText || draft.trim().length === 0}>
                {sendingText ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
                Send
              </Button>
            </div>
            {textError && (
              <p role="alert" className="text-xs text-destructive">
                {textError}
              </p>
            )}
          </form>
        )}

        {/* ASL sign-to-text composer (always mounted when SIGN tab active) */}
        <div className={cn("space-y-3", mode !== "SIGN" && "hidden")}>
          <SignPrivacyNote />

          {model.status === "missing" && (
            <p role="note" className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              No ASL model has been deployed yet, so signing cannot produce text. Switch to &ldquo;Type question&rdquo; or
              add trained model files to <code className="text-foreground">public/models/asl/</code>.
            </p>
          )}
          {model.status === "error" && (
            <p role="alert" className="rounded-md border border-destructive/40 p-3 text-xs text-destructive">
              {model.message}
            </p>
          )}

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border bg-black">
            <video
              ref={r.videoRef}
              className="absolute inset-0 h-full w-full -scale-x-100 object-fill"
              muted
              playsInline
              aria-label="Your camera preview (mirrored). Video never leaves this device."
            />
            <canvas ref={r.overlayRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" aria-hidden />
            {!active && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted-foreground">
                <CameraOff className="size-7" aria-hidden />
                {camera.status === "requesting" ? "Waiting for camera permission…" : "Camera is off"}
              </div>
            )}
          </div>

          {camera.error && (
            <p role="alert" className="rounded-md border border-destructive/40 p-2.5 text-xs text-destructive">
              {camera.error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {active ? (
              <Button size="sm" variant="destructive" onClick={r.stop}>
                <CameraOff aria-hidden /> Stop camera
              </Button>
            ) : (
              <Button size="sm" onClick={() => void r.start()} disabled={camera.status === "requesting"}>
                <Camera aria-hidden /> {camera.status === "requesting" ? "Starting…" : "Start camera"}
              </Button>
            )}

            {camera.devices.length > 1 && (
              <select
                aria-label="Camera"
                value={camera.deviceId}
                onChange={(e) => void camera.switchDevice(e.target.value)}
                className="h-8 rounded-md border border-input bg-transparent px-2 text-xs [color-scheme:dark]"
              >
                <option value="">Default camera</option>
                {camera.devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}

            <Dialog>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" aria-label="Recognition settings">
                  <SlidersHorizontal aria-hidden /> Settings
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>ASL recognition settings</DialogTitle>
                  <DialogDescription>
                    Higher confidence and more frames reduce mistakes but require holding each sign slightly longer.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="chat-sign-threshold">
                      Confidence threshold: {Math.round(settings.threshold * 100)}%
                    </Label>
                    <Slider
                      id="chat-sign-threshold"
                      min={0.5}
                      max={0.99}
                      step={0.01}
                      value={[settings.threshold]}
                      onValueChange={([v]) => r.setSettings({ threshold: v })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="chat-sign-frames">Hold for: {settings.stableFrames} frames</Label>
                    <Slider
                      id="chat-sign-frames"
                      min={4}
                      max={30}
                      step={1}
                      value={[settings.stableFrames]}
                      onValueChange={([v]) => r.setSettings({ stableFrames: v })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="chat-sign-pause">Send word after pause: {(settings.pauseMs / 1000).toFixed(1)} s</Label>
                    <Slider
                      id="chat-sign-pause"
                      min={500}
                      max={4000}
                      step={100}
                      value={[settings.pauseMs]}
                      onValueChange={([v]) => r.setSettings({ pauseMs: v })}
                    />
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            {active && <span className="ml-auto text-xs text-muted-foreground tabular-nums">{camera.fps} fps</span>}
          </div>

          <div className="space-y-1.5 rounded-lg border bg-card/50 p-3">
            <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
              <span className="uppercase tracking-wide">Detected sign</span>
              <span className="tabular-nums">{guess ? `${Math.round(guess.confidence * 100)}%` : "—"}</span>
            </div>
            <p className="font-display text-3xl font-bold leading-tight" aria-hidden>
              {!canAct ? "—" : guess ? displayForLabel(guess.label) : snapshot.handsVisible === 0 && active ? "No hands" : "—"}
            </p>
            <Progress value={guess ? guess.confidence * 100 : 0} aria-label="Recognition confidence" className="h-1.5" />
            <Progress value={snapshot.stability * 100} aria-label="Hold steady to confirm" className="h-1 bg-muted" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="chat-sign-pending" className="text-xs">
              Signing buffer (auto-sends to chat on Space or pause)
            </Label>
            <div
              id="chat-sign-pending"
              className="caption-surface min-h-11 rounded-md border px-3 py-2 font-display text-lg tracking-widest"
            >
              {snapshot.pendingWord || <span className="text-xs tracking-normal text-caption-muted">Nothing signed yet</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={r.send} disabled={!snapshot.pendingWord}>
                <Send aria-hidden /> Send to chat
              </Button>
              <Button size="sm" variant="outline" onClick={r.backspace} disabled={!snapshot.pendingWord}>
                <Delete aria-hidden /> Backspace
              </Button>
              <Button size="sm" variant="outline" onClick={r.clear} disabled={!snapshot.pendingWord}>
                <Eraser aria-hidden /> Clear
              </Button>
            </div>
          </div>

          {snapshot.publishError && (
            <p role="alert" className="text-xs text-destructive">
              {snapshot.publishError}
            </p>
          )}
        </div>

        <CardDescription className="text-[11px]">
          {model.status === "ready"
            ? "Switch freely between typing and ASL anytime; only text messages are shared with the class."
            : "Only text messages are shared with the class."}
        </CardDescription>
      </CardContent>
    </Card>
  );
}
