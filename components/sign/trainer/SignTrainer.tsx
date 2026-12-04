"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, CameraOff, Circle, Download, Eraser, FolderOpen, Square, Trash2, Upload, X } from "lucide-react";
import { useHandLandmarker } from "@/hooks/use-hand-landmarker";
import { drawHands } from "@/lib/sign/draw";
import { CLASSES, NOTHING_LABEL, displayForLabel } from "@/lib/sign/vocabulary";
import { handCount, toFeatureVector } from "@/lib/sign/features";
import {
  MIN_PER_CLASS,
  TARGET_PER_CLASS,
  balanceReport,
  countsByClass,
  loadStoredSamples,
  parseDataset,
  saveStoredSamples,
  serializeDataset,
  type Sample,
} from "@/lib/sign/dataset";
import {
  DEFAULT_MAX_IMAGES_PER_CLASS,
  importImageFolder,
  type ImageImportProgress,
} from "@/lib/sign/image-import";
import type { TrainResult } from "@/lib/sign/training";
import type { HandFrame, Prediction } from "@/lib/sign/types";
import { cn } from "@/lib/utils";
import { SignPrivacyNote } from "@/components/sign/SignPrivacyNote";
import { TrainPanel } from "@/components/sign/trainer/TrainPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const RECORD_INTERVAL_MS = 100;

export function SignTrainer() {
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HandFrame | null>(null);
  const testRef = useRef<{ on: boolean; result: TrainResult | null }>({ on: false, result: null });
  const guessRef = useRef<Prediction | null>(null);

  const [samples, setSamples] = useState<Sample[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string>(CLASSES[0]);
  const [recording, setRecording] = useState(false);
  const [handsNow, setHandsNow] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<TrainResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [testGuess, setTestGuess] = useState<Prediction | null>(null);
  const [importProgress, setImportProgress] = useState<ImageImportProgress | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const importAbortRef = useRef<AbortController | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const onFrame = useCallback((frame: HandFrame | null) => {
    frameRef.current = frame;
    const canvas = overlayRef.current;
    const video = videoElRef.current;
    if (canvas && video && video.videoWidth) {
      if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
      if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    }
    if (canvas) drawHands(canvas, frame);
    const t = testRef.current;
    if (t.on && t.result) {
      guessRef.current = frame ? t.result.classifier.predict(toFeatureVector(frame))[0] : null;
    }
  }, []);

  const cam = useHandLandmarker(onFrame);
  const active = cam.status === "active";

  useEffect(() => {
    videoElRef.current = cam.videoRef.current;
  });

  // Load persisted samples (IndexedDB, this browser only).
  useEffect(() => {
    let cancelled = false;
    void loadStoredSamples().then((s) => {
      if (cancelled) return;
      setSamples(s);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
      importAbortRef.current?.abort();
    };
  }, []);

  // Debounced persistence (fires after recording pauses).
  useEffect(() => {
    if (!loaded) return;
    const id = window.setTimeout(() => void saveStoredSamples(samples), 1500);
    return () => window.clearTimeout(id);
  }, [samples, loaded]);

  // Live "hands visible" readout + test-mode guess (10 Hz).
  useEffect(() => {
    const id = window.setInterval(() => {
      setHandsNow(frameRef.current?.hands.length ?? 0);
      if (testRef.current.on) setTestGuess(guessRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Recording: one sample every ~100 ms.
  useEffect(() => {
    if (!recording || !active) return;
    const id = window.setInterval(() => {
      const frame = frameRef.current;
      if (!frame) return;
      const features = toFeatureVector(frame);
      // NOTHING may legitimately have zero hands; every other class needs at least one.
      if (selected !== NOTHING_LABEL && handCount(features) === 0) return;
      setSamples((prev) => [...prev, { label: selected, features }]);
    }, RECORD_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [recording, active, selected]);

  useEffect(() => {
    if (!active) setRecording(false);
  }, [active]);

  useEffect(() => {
    testRef.current = { on: testing, result };
    if (!testing) {
      guessRef.current = null;
      setTestGuess(null);
    }
  }, [testing, result]);

  const counts = useMemo(() => countsByClass(samples, CLASSES), [samples]);
  const report = useMemo(() => balanceReport(counts), [counts]);

  function onExport() {
    const blob = new Blob([serializeDataset(samples, CLASSES)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `asl-dataset-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const parsed = parseDataset(await file.text(), CLASSES);
    if (!parsed.ok) {
      setNotice(parsed.error);
      return;
    }
    setSamples((prev) => [...prev, ...parsed.samples]);
    setNotice(
      `Imported ${parsed.samples.length} samples${parsed.skipped ? ` (${parsed.skipped} skipped: unknown label or bad vector)` : ""}.`,
    );
  }

  async function onImportFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    importAbortRef.current?.abort();
    const controller = new AbortController();
    importAbortRef.current = controller;
    setNotice(null);
    setImportProgress({ processed: 0, accepted: 0, estimatedTotal: 0, currentLabel: "" });

    try {
      const res = await importImageFolder(files, CLASSES, {
        maxPerClass: DEFAULT_MAX_IMAGES_PER_CLASS,
        signal: controller.signal,
        onProgress: setImportProgress,
      });

      if (res.samples.length > 0) {
        setSamples((prev) => [...prev, ...res.samples]);
      }

      if (res.samples.length === 0 && res.classesImported === 0 && !res.aborted) {
        setNotice(
          "No matching ASL class folders found. Select a root folder containing subfolders named A–Z, space, nothing, or word labels (e.g. YES, HELP).",
        );
      } else {
        const parts = [`Imported ${res.samples.length} samples across ${res.classesImported} classes`];
        if (res.noHandSkipped > 0) parts.push(`${res.noHandSkipped} skipped (no hand detected)`);
        if (res.ignoredFolders.length > 0) parts.push(`ignored folders: ${res.ignoredFolders.join(", ")}`);
        if (res.aborted) parts.push("cancelled early");
        setNotice(`${parts.join("; ")}.`);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Image folder import failed.");
    } finally {
      if (importAbortRef.current === controller) importAbortRef.current = null;
      setImportProgress(null);
    }
  }

  function clearClass() {
    if (!window.confirm(`Delete all ${counts[selected]} samples of ${selected}?`)) return;
    setSamples((prev) => prev.filter((s) => s.label !== selected));
  }
  function clearAll() {
    if (!window.confirm(`Delete ALL ${samples.length} samples? Export first if you want a backup.`)) return;
    setSamples([]);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Before you record</CardTitle>
          <CardDescription>Good data matters more than any setting below.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Verify every sign against a standard ASL reference before recording (for J and Z, hold a consistent end pose).</li>
            <li>Record with several people; include left- and right-handed signers.</li>
            <li>Vary distance, angle and lighting. Keep the signing hand clearly visible inside the frame.</li>
            <li>Or use &ldquo;Import image folder&rdquo; below to extract landmarks from a third-party ASL image dataset (up to {DEFAULT_MAX_IMAGES_PER_CLASS} images/class).</li>
            <li>Record NOTHING too: hands down, and hands moving between signs. It is essential for accuracy.</li>
            <li>
              Aim for {TARGET_PER_CLASS}+ samples per class (minimum {MIN_PER_CLASS}). Several friends can record
              separately and merge by Export/Import.
            </li>
          </ul>
          <SignPrivacyNote />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <CardHeader>
            <CardTitle>1. Camera</CardTitle>
            <CardDescription>Hands visible: {active ? handsNow : "—"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border bg-black">
              <video
                ref={cam.videoRef}
                className="absolute inset-0 h-full w-full -scale-x-100 object-fill"
                muted
                playsInline
                aria-label="Camera preview (mirrored). Video never leaves this device."
              />
              <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" aria-hidden />
              {active && (
                <span
                  role="status"
                  className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white"
                >
                  <span className="size-2 animate-pulse rounded-full bg-red-500" aria-hidden /> Camera active
                  {recording && " · recording"}
                </span>
              )}
              {!active && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                  <CameraOff className="size-8" aria-hidden />
                  {cam.status === "requesting" ? "Waiting for camera permission…" : "Camera is off"}
                </div>
              )}
            </div>
            {cam.error && (
              <p role="alert" className="text-sm text-destructive">
                {cam.error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {active ? (
                <Button variant="destructive" onClick={cam.stop}>
                  <CameraOff aria-hidden /> Stop camera
                </Button>
              ) : (
                <Button onClick={() => void cam.start()} disabled={cam.status === "requesting"}>
                  <Camera aria-hidden /> Start camera
                </Button>
              )}
              {active && <span className="text-xs tabular-nums text-muted-foreground">{cam.fps} fps</span>}
            </div>

            {result && (
              <div className="space-y-2 rounded-lg border bg-card/50 p-3">
                <div className="flex items-center gap-2">
                  <Switch id="test-live" checked={testing} onCheckedChange={setTesting} disabled={!active} />
                  <Label htmlFor="test-live">Test live with the trained model (not saved yet)</Label>
                </div>
                {testing && (
                  <p role="status" aria-live="polite" className="font-display text-3xl font-bold">
                    {testGuess ? displayForLabel(testGuess.label) : "—"}
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      {testGuess ? `${Math.round(testGuess.confidence * 100)}%` : ""}
                    </span>
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Record samples</CardTitle>
            <CardDescription>
              Pick a class, hold the sign, then press Record. One sample is captured about every 100 ms.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              role="group"
              aria-label="Classes"
              className="grid max-h-72 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-4"
            >
              {CLASSES.map((c) => {
                const n = counts[c];
                const tone = n >= TARGET_PER_CLASS ? "border-primary/60" : n >= MIN_PER_CLASS ? "border-amber-400/60" : "border-destructive/50";
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={selected === c}
                    onClick={() => setSelected(c)}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-left text-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      tone,
                      selected === c ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                    )}
                  >
                    <span className="block truncate font-semibold">{c}</span>
                    <span className="tabular-nums opacity-80">
                      {n}/{TARGET_PER_CLASS}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={recording ? "destructive" : "default"}
                onClick={() => setRecording((r) => !r)}
                disabled={!active}
                aria-pressed={recording}
              >
                {recording ? <Square aria-hidden /> : <Circle aria-hidden />}
                {recording ? `Stop recording ${selected}` : `Record ${selected}`}
              </Button>
              <span className="text-sm text-muted-foreground tabular-nums">{counts[selected]} samples</span>
              {!active && <span className="text-xs text-muted-foreground">Start the camera first.</span>}
            </div>

            <div className="space-y-1 text-sm" role="status" aria-live="polite">
              {report.underSampled.length > 0 && samples.length > 0 && (
                <p className="text-amber-300">
                  Under {MIN_PER_CLASS} samples: {report.underSampled.slice(0, 12).join(", ")}
                  {report.underSampled.length > 12 ? ` and ${report.underSampled.length - 12} more` : ""}.
                </p>
              )}
              {report.imbalanced && (
                <p className="text-amber-300">
                  Classes are imbalanced (largest is {report.imbalanceRatio.toFixed(1)}× the smallest). Record more of the
                  small classes.
                </p>
              )}
              {counts[NOTHING_LABEL] < MIN_PER_CLASS && samples.length > 0 && (
                <p className="text-amber-300">NOTHING needs plenty of samples (hands down and moving between signs).</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button variant="outline" onClick={onExport} disabled={samples.length === 0 || Boolean(importProgress)}>
                <Download aria-hidden /> Export dataset
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={Boolean(importProgress)}>
                <Upload aria-hidden /> Import JSON
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                tabIndex={-1}
                aria-label="Import dataset JSON file"
                onChange={(e) => void onImport(e)}
              />
              <Button variant="outline" onClick={() => folderRef.current?.click()} disabled={Boolean(importProgress)}>
                <FolderOpen aria-hidden /> Import image folder
              </Button>
              <input
                ref={folderRef}
                type="file"
                multiple
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-label="Import ASL image dataset folder"
                {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                onChange={(e) => void onImportFolder(e)}
              />
              {importProgress && (
                <Button variant="secondary" onClick={() => importAbortRef.current?.abort()}>
                  <X aria-hidden /> Cancel import ({importProgress.accepted}/{importProgress.estimatedTotal || "?"}
                  {importProgress.currentLabel ? ` · ${importProgress.currentLabel}` : ""})
                </Button>
              )}
              <Button variant="outline" onClick={clearClass} disabled={counts[selected] === 0 || Boolean(importProgress)}>
                <Eraser aria-hidden /> Clear {selected}
              </Button>
              <Button variant="destructive" onClick={clearAll} disabled={samples.length === 0 || Boolean(importProgress)}>
                <Trash2 aria-hidden /> Clear all
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {samples.length} samples total. Saved automatically in this browser; Export is your real backup.
            </p>
            {notice && (
              <p role="status" className="text-sm">
                {notice}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <TrainPanel samples={samples} result={result} onTrained={setResult} />
    </div>
  );
}
