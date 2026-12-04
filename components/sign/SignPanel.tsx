"use client";

import { useState } from "react";
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Delete,
  Eraser,
  Hand,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { useSignRecognition } from "@/hooks/use-sign-recognition";
import { SPECIAL, displayForLabel } from "@/lib/sign/vocabulary";
import type { ModelState } from "@/lib/sign/model";
import { cn } from "@/lib/utils";
import { SignPrivacyNote } from "@/components/sign/SignPrivacyNote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";

function modelBadge(model: ModelState) {
  switch (model.status) {
    case "loading":
      return { text: "Loading model…", variant: "secondary" as const };
    case "missing":
      return { text: "Model not trained yet", variant: "destructive" as const };
    case "error":
      return { text: "Model problem", variant: "destructive" as const };
    case "ready": {
      const signs = model.meta.classes.filter((c) => !(SPECIAL as readonly string[]).includes(c)).length;
      return {
        text: `Model ready · ${signs} signs, ${Math.round(model.meta.valAccuracy * 100)}% val accuracy`,
        variant: "default" as const,
      };
    }
  }
}

/**
 * Sign recognition panel for LIVE lectures. Render only while the lecture is LIVE
 * (the API also enforces this). Collapsible so it never covers captions.
 */
export function SignPanel({ lectureId, className }: { lectureId: string; className?: string }) {
  const r = useSignRecognition(lectureId);
  const [open, setOpen] = useState(true);
  const { camera, model, snapshot, settings } = r;
  const active = camera.status === "active";
  const badge = modelBadge(model);
  const guess = snapshot.guess;
  const canAct = model.status === "ready";

  return (
    <Card className={className} aria-label="Sign recognition">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <Hand className="size-5 text-primary" aria-hidden /> Sign recognition
            </CardTitle>
            <CardDescription>ASL fingerspelling and selected signs</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {active && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-destructive/50 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive"
              >
                <span className="size-2 animate-pulse rounded-full bg-destructive" aria-hidden />
                Camera active
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="sign-panel-body"
            >
              {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
              {open ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>
        <Badge variant={badge.variant} className="w-fit">
          {badge.text}
        </Badge>
      </CardHeader>

      {/* Kept mounted (hidden) while collapsed so an active camera keeps working. */}
      <CardContent id="sign-panel-body" className={cn("space-y-4", !open && "hidden")}>
        <SignPrivacyNote />

        {model.status === "missing" && (
          <p role="note" className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            No sign model has been deployed yet, so nothing will be recognized or shared. A teacher can record data,
            import an ASL dataset folder, and train one in the sign trainer (see docs/ASL_RECOGNITION.md).
          </p>
        )}
        {model.status === "error" && (
          <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">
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
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
              <CameraOff className="size-8" aria-hidden />
              {camera.status === "requesting" ? "Waiting for camera permission…" : "Camera is off"}
            </div>
          )}
        </div>

        {camera.error && (
          <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">
            {camera.error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {active ? (
            <Button variant="destructive" onClick={r.stop}>
              <CameraOff aria-hidden /> Stop camera
            </Button>
          ) : (
            <Button onClick={() => void r.start()} disabled={camera.status === "requesting"}>
              <Camera aria-hidden /> {camera.status === "requesting" ? "Starting…" : "Start camera"}
            </Button>
          )}

          {camera.devices.length > 1 && (
            <select
              aria-label="Camera"
              value={camera.deviceId}
              onChange={(e) => void camera.switchDevice(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-2 text-sm [color-scheme:dark]"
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
              <Button variant="outline" aria-label="Recognition settings">
                <SlidersHorizontal aria-hidden /> Settings
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Recognition settings</DialogTitle>
                <DialogDescription>
                  Higher confidence and more frames reduce mistakes but make signing feel slower.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="sign-threshold">Confidence threshold: {Math.round(settings.threshold * 100)}%</Label>
                  <Slider
                    id="sign-threshold"
                    min={0.5}
                    max={0.99}
                    step={0.01}
                    value={[settings.threshold]}
                    onValueChange={([v]) => r.setSettings({ threshold: v })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sign-frames">Hold for: {settings.stableFrames} frames</Label>
                  <Slider
                    id="sign-frames"
                    min={4}
                    max={30}
                    step={1}
                    value={[settings.stableFrames]}
                    onValueChange={([v]) => r.setSettings({ stableFrames: v })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sign-pause">Send word after pause: {(settings.pauseMs / 1000).toFixed(1)} s</Label>
                  <Slider
                    id="sign-pause"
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

        <div className="space-y-2 rounded-lg border bg-card/50 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Current sign</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {guess ? `${Math.round(guess.confidence * 100)}%` : "—"}
            </span>
          </div>
          <p className="font-display text-4xl font-bold leading-tight" aria-hidden>
            {!canAct ? "—" : guess ? displayForLabel(guess.label) : snapshot.handsVisible === 0 && active ? "No hands" : "—"}
          </p>
          <Progress
            value={guess ? guess.confidence * 100 : 0}
            aria-label="Recognition confidence"
            className="h-2"
          />
          <Progress value={snapshot.stability * 100} aria-label="Hold steady to confirm" className="h-1 bg-muted" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sign-pending">Pending word</Label>
          <div
            id="sign-pending"
            className="caption-surface min-h-14 rounded-md border px-3 py-2 font-display text-2xl tracking-widest"
          >
            {snapshot.pendingWord || <span className="text-base tracking-normal text-caption-muted">Nothing yet</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={r.send} disabled={!snapshot.pendingWord} aria-label="Send pending word to the class">
              <Send aria-hidden /> Send
            </Button>
            <Button variant="outline" onClick={r.backspace} disabled={!snapshot.pendingWord} aria-label="Delete last letter">
              <Delete aria-hidden /> Backspace
            </Button>
            <Button variant="outline" onClick={r.clear} disabled={!snapshot.pendingWord} aria-label="Clear pending word">
              <Eraser aria-hidden /> Clear
            </Button>
          </div>
        </div>

        <div role="status" aria-live="polite" className="min-h-5 text-sm">
          {snapshot.lastCommitted && (
            <span className="text-muted-foreground">
              Shared with class: <span className="font-medium text-foreground">{snapshot.lastCommitted.text}</span>
            </span>
          )}
        </div>
        {snapshot.publishError && (
          <p role="alert" className="text-sm text-destructive">
            {snapshot.publishError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
