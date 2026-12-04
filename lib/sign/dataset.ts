import type { FeatureVector } from "./types";
import { FEATURE_LENGTH } from "./features";
import { createRng, shuffleInPlace } from "./random";

export type Sample = { label: string; features: FeatureVector };

export const DATASET_VERSION = 1;
export const TARGET_PER_CLASS = 200;
export const MIN_PER_CLASS = 100;

export type DatasetFile = {
  version: number;
  featureLength: number;
  classes: string[];
  createdAt: string;
  samples: Sample[];
};

const round4 = (n: number) => Math.round(n * 10000) / 10000;

export function countsByClass(samples: readonly Sample[], classes: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of classes) counts[c] = 0;
  for (const s of samples) if (s.label in counts) counts[s.label]++;
  return counts;
}

export type BalanceReport = {
  /** Classes with fewer than MIN_PER_CLASS samples (including zero). */
  underSampled: string[];
  /** Classes below TARGET_PER_CLASS but at least MIN_PER_CLASS. */
  belowTarget: string[];
  /** max/min ratio across classes that have data. */
  imbalanceRatio: number;
  imbalanced: boolean;
};

export function balanceReport(counts: Record<string, number>): BalanceReport {
  const entries = Object.entries(counts);
  const underSampled = entries.filter(([, n]) => n < MIN_PER_CLASS).map(([c]) => c);
  const belowTarget = entries
    .filter(([, n]) => n >= MIN_PER_CLASS && n < TARGET_PER_CLASS)
    .map(([c]) => c);
  const withData = entries.map(([, n]) => n).filter((n) => n > 0);
  const ratio = withData.length > 1 ? Math.max(...withData) / Math.min(...withData) : 1;
  return { underSampled, belowTarget, imbalanceRatio: ratio, imbalanced: ratio > 3 };
}

/** Stratified train/validation split with a fixed seed (reproducible). */
export function splitDataset(
  samples: readonly Sample[],
  valFraction = 0.2,
  seed = 1337,
): { train: Sample[]; val: Sample[] } {
  const rng = createRng(seed);
  const byClass = new Map<string, Sample[]>();
  for (const s of samples) {
    const arr = byClass.get(s.label);
    if (arr) arr.push(s);
    else byClass.set(s.label, [s]);
  }
  const train: Sample[] = [];
  const val: Sample[] = [];
  for (const label of [...byClass.keys()].sort()) {
    const arr = shuffleInPlace([...(byClass.get(label) as Sample[])], rng);
    const nVal = arr.length >= 5 ? Math.max(1, Math.round(arr.length * valFraction)) : 0;
    val.push(...arr.slice(0, nVal));
    train.push(...arr.slice(nVal));
  }
  shuffleInPlace(train, rng);
  shuffleInPlace(val, rng);
  return { train, val };
}

export function serializeDataset(samples: readonly Sample[], classes: readonly string[]): string {
  const file: DatasetFile = {
    version: DATASET_VERSION,
    featureLength: FEATURE_LENGTH,
    classes: [...classes],
    createdAt: new Date().toISOString(),
    samples: samples.map((s) => ({ label: s.label, features: s.features.map(round4) })),
  };
  return JSON.stringify(file);
}

export type ParseResult =
  | { ok: true; samples: Sample[]; skipped: number }
  | { ok: false; error: string };

/** Validates an imported dataset file. Unknown labels / bad vectors are skipped and counted. */
export function parseDataset(text: string, classes: readonly string[]): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "File is not valid JSON." };
  }
  if (!json || typeof json !== "object") return { ok: false, error: "Unexpected file format." };
  const f = json as Partial<DatasetFile>;
  if (f.featureLength !== FEATURE_LENGTH) {
    return {
      ok: false,
      error: `Feature length mismatch (file: ${String(f.featureLength)}, app: ${FEATURE_LENGTH}). The file was recorded with a different version.`,
    };
  }
  if (!Array.isArray(f.samples)) return { ok: false, error: "No samples found in file." };

  const allowed = new Set(classes);
  const samples: Sample[] = [];
  let skipped = 0;
  for (const raw of f.samples as unknown[]) {
    const s = raw as Partial<Sample> | null;
    if (
      !s ||
      typeof s.label !== "string" ||
      !allowed.has(s.label) ||
      !Array.isArray(s.features) ||
      s.features.length !== FEATURE_LENGTH ||
      !s.features.every((n) => typeof n === "number" && Number.isFinite(n))
    ) {
      skipped++;
      continue;
    }
    samples.push({ label: s.label, features: s.features });
  }
  return { ok: true, samples, skipped };
}

/* ---------------- Optional persistence (IndexedDB, browser only) ---------------- */

const DB_NAME = "asl-trainer";
const STORE = "kv";
const KEY = "samples";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadStoredSamples(): Promise<Sample[]> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const db = await openDb();
    return await new Promise<Sample[]>((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as Sample[]) : []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveStoredSamples(samples: readonly Sample[]): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(samples, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    /* persistence is best-effort; export JSON is the real backup */
  }
}
