"use client";

import { useRef, useState } from "react";
import { Download, Loader2, Play, Square } from "lucide-react";
import { CLASSES } from "@/lib/sign/vocabulary";
import type { Sample } from "@/lib/sign/dataset";
import { trainModel, DEFAULT_TRAIN_OPTIONS, type EpochStat, type TrainResult } from "@/lib/sign/training";
import { LossChart } from "@/components/sign/trainer/LossChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TrainPanel({
  samples,
  result,
  onTrained,
}: {
  samples: Sample[];
  result: TrainResult | null;
  onTrained: (r: TrainResult) => void;
}) {
  const [epochs, setEpochs] = useState(DEFAULT_TRAIN_OPTIONS.epochs);
  const [augment, setAugment] = useState(true);
  const [training, setTraining] = useState(false);
  const [history, setHistory] = useState<EpochStat[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const cancel = useRef({ cancelled: false });

  async function onTrain() {
    setError(null);
    setSaveNote(null);
    setHistory([]);
    cancel.current = { cancelled: false };
    setTraining(true);
    try {
      result?.classifier.dispose();
      const r = await trainModel(samples, CLASSES, {
        epochs,
        augment,
        signal: cancel.current,
        onEpoch: (s) => setHistory((h) => [...h, s]),
      });
      onTrained(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Training failed.");
    } finally {
      setTraining(false);
    }
  }

  async function onSave() {
    if (!result) return;
    setSaveNote(null);
    // tfjs writes model.json + model.weights.bin; meta.json is ours.
    await result.model.save("downloads://model");
    downloadBlob("meta.json", new Blob([JSON.stringify(result.meta, null, 2)], { type: "application/json" }));
    setSaveNote(
      "Downloaded model.json, model.weights.bin and meta.json. Put all three in public/models/asl/ and redeploy. " +
        "If your browser asked to allow multiple downloads, allow it.",
    );
  }

  const shownHistory = history.length ? history : result?.history ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>4. Train</CardTitle>
        <CardDescription>
          Trains a small neural network in this browser (no Python, no uploads). Uses an 80/20 train/validation split.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="epochs">Epochs</Label>
            <Input
              id="epochs"
              type="number"
              min={5}
              max={200}
              value={epochs}
              disabled={training}
              onChange={(e) => setEpochs(Math.max(5, Math.min(200, Number(e.target.value) || 40)))}
              className="w-24"
            />
          </div>
          <div className="flex items-center gap-2 pb-1.5">
            <Switch id="augment" checked={augment} onCheckedChange={setAugment} disabled={training} />
            <Label htmlFor="augment">Augmentation (rotation, scale, jitter)</Label>
          </div>
          {training ? (
            <Button variant="destructive" onClick={() => (cancel.current.cancelled = true)}>
              <Square aria-hidden /> Stop
            </Button>
          ) : (
            <Button onClick={() => void onTrain()} disabled={samples.length === 0}>
              <Play aria-hidden /> Train
            </Button>
          )}
          {training && (
            <span role="status" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Epoch {history.length}/{epochs}
            </span>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <LossChart history={shownHistory} />

        {result && !training && (
          <div className="space-y-4">
            <p className="text-lg">
              Validation accuracy:{" "}
              <strong className="font-display text-2xl text-primary">{(result.meta.valAccuracy * 100).toFixed(1)}%</strong>
              <span className="ml-2 text-sm text-muted-foreground">
                ({result.meta.numSamples} samples, held-out 20%)
              </span>
            </p>

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Per-class accuracy (worst first)</h3>
                <div className="max-h-64 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Class</TableHead>
                        <TableHead>Correct</TableHead>
                        <TableHead>Accuracy</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.perClass.map((c) => (
                        <TableRow key={c.label}>
                          <TableCell className="font-medium">{c.label}</TableCell>
                          <TableCell className="tabular-nums">
                            {c.correct}/{c.total}
                          </TableCell>
                          <TableCell className="tabular-nums">{(c.accuracy * 100).toFixed(0)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Worst 5 confusions</h3>
                {result.worstConfusions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No validation mistakes.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {result.worstConfusions.map((c) => (
                      <li key={`${c.actual}-${c.predicted}`}>
                        <strong>{c.actual}</strong> was predicted as <strong>{c.predicted}</strong> × {c.count}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  Validation samples come from the same recording sessions as training samples, so real-world accuracy
                  with new people, lighting and cameras will be lower. Record with several signers.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">5. Save</h3>
              <Button onClick={() => void onSave()}>
                <Download aria-hidden /> Download model files
              </Button>
              {saveNote && (
                <p role="status" className="text-sm text-muted-foreground">
                  {saveNote}
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
