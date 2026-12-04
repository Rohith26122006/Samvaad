import type { Classifier } from "./model";
import type { HandFrame, Prediction } from "./types";
import { toFeatureVector } from "./features";
import { StablePredictor, DEFAULT_STABLE_OPTIONS, type StablePredictorOptions } from "./smoothing";
import { WordBuilder, DEFAULT_WORD_OPTIONS, type WordBuilderOptions } from "./word-builder";

export type SignSettings = {
  threshold: number;
  stableFrames: number;
  pauseMs: number;
};

export const DEFAULT_SIGN_SETTINGS: SignSettings = {
  threshold: DEFAULT_STABLE_OPTIONS.threshold,
  stableFrames: DEFAULT_STABLE_OPTIONS.stableFrames,
  pauseMs: DEFAULT_WORD_OPTIONS.pauseMs,
};

export type EngineSnapshot = {
  /** Live top prediction (display only). null = no hands / no model. */
  guess: Prediction | null;
  handsVisible: number;
  /** 0..1 progress toward accepting the current candidate. */
  stability: number;
  pendingWord: string;
  lastCommitted: { text: string; at: number } | null;
  sending: boolean;
  publishError: string | null;
};

export type EngineDeps = {
  lectureId: string;
  /** Defaults to global fetch. Only recognized TEXT is ever sent. */
  fetchImpl?: typeof fetch;
  uuid?: () => string;
  sleep?: (ms: number) => Promise<void>;
  onUpdate?: (s: EngineSnapshot) => void;
  /** Called when text is committed and queued (before delivery). */
  onCommit?: (text: string, clientSegmentId: string) => void;
  /** Minimum ms between onUpdate calls for per-frame changes. */
  emitIntervalMs?: number;
};

type QueueItem = { id: string; text: string };

/** Same timebase as camera frame timestamps (performance.now). */
const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

const RETRY_DELAYS_MS = [500, 1000, 2000, 4000];

export function errorMessageForStatus(status: number): string {
  switch (status) {
    case 401:
      return "Your session expired. Sign in again.";
    case 403:
      return "You are not allowed to share signs in this lecture.";
    case 404:
      return "Lecture not found.";
    case 409:
      return "The lecture is not live, so signs are not being shared.";
    case 422:
      return "That text can't be shared.";
    default:
      return "Could not share the caption.";
  }
}

/**
 * Recognition core, no React: frames -> features -> classifier -> StablePredictor
 * -> WordBuilder -> serialized, retrying delivery to the sign-caption API route.
 * Without a classifier it produces NOTHING (never placeholder output).
 */
export class SignRecognitionEngine {
  private classifier: Classifier | null = null;
  private predictor = new StablePredictor();
  private builder = new WordBuilder();
  private queue: QueueItem[] = [];
  private draining = false;
  private disposed = false;
  private abort = new AbortController();
  private lastEmit = 0;
  private snap: EngineSnapshot = {
    guess: null,
    handsVisible: 0,
    stability: 0,
    pendingWord: "",
    lastCommitted: null,
    sending: false,
    publishError: null,
  };

  constructor(private deps: EngineDeps) {}

  setClassifier(c: Classifier | null): void {
    this.classifier = c;
    this.predictor.reset();
  }

  configure(s: Partial<SignSettings>): void {
    const p: Partial<StablePredictorOptions> = {};
    if (s.threshold !== undefined) p.threshold = s.threshold;
    if (s.stableFrames !== undefined) p.stableFrames = s.stableFrames;
    this.predictor.configure(p);
    const b: Partial<WordBuilderOptions> = {};
    if (s.pauseMs !== undefined) b.pauseMs = s.pauseMs;
    this.builder.configure(b);
  }

  get snapshot(): EngineSnapshot {
    return this.snap;
  }

  /** Feed one camera frame (or null when the camera stops). */
  processFrame(frame: HandFrame | null, now: number): void {
    if (this.disposed) return;
    const hands = frame?.hands.length ?? 0;
    let guess: Prediction | null = null;
    let committed = false;

    if (this.classifier && frame && hands > 0) {
      guess = this.classifier.predict(toFeatureVector(frame))[0] ?? null;
    }
    // No model => predictor always sees null => nothing is ever accepted.
    const accepted = this.classifier ? this.predictor.update(guess) : null;
    if (accepted) {
      const texts = this.builder.push(accepted, now);
      for (const t of texts) this.enqueue(t);
      committed = texts.length > 0;
    }

    this.snap = {
      ...this.snap,
      guess,
      handsVisible: hands,
      stability: this.predictor.progress,
      pendingWord: this.builder.buffer,
    };
    this.emit(now, committed || accepted !== null);
  }

  /** Call ~4x/second: commits the buffer after the pause. */
  tick(now: number): void {
    if (this.disposed) return;
    const texts = this.builder.tick(now);
    for (const t of texts) this.enqueue(t);
    if (texts.length) {
      this.snap = { ...this.snap, pendingWord: this.builder.buffer };
      this.emit(now, true);
    }
  }

  send(now = nowMs()): void {
    for (const t of this.builder.send()) this.enqueue(t);
    this.snap = { ...this.snap, pendingWord: this.builder.buffer };
    this.emit(now, true);
  }

  backspace(now = nowMs()): void {
    this.builder.backspace(now);
    this.snap = { ...this.snap, pendingWord: this.builder.buffer };
    this.emit(now, true);
  }

  clear(now = nowMs()): void {
    this.builder.clear();
    this.snap = { ...this.snap, pendingWord: "", publishError: null };
    this.emit(now, true);
  }

  dispose(): void {
    this.disposed = true;
    this.abort.abort();
    this.queue = [];
  }

  /* ------------------------------ delivery ------------------------------ */

  private enqueue(text: string): void {
    const id = (this.deps.uuid ?? (() => crypto.randomUUID()))();
    this.queue.push({ id, text });
    this.deps.onCommit?.(text, id);
    void this.drain();
  }

  private emit(now: number, force: boolean): void {
    const interval = this.deps.emitIntervalMs ?? 100;
    if (!force && now - this.lastEmit < interval) return;
    this.lastEmit = now;
    this.deps.onUpdate?.(this.snap);
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    this.snap = { ...this.snap, sending: true };
    this.deps.onUpdate?.(this.snap);
    try {
      while (this.queue.length && !this.disposed) {
        const item = this.queue[0];
        await this.deliver(item);
        this.queue.shift();
      }
    } finally {
      this.draining = false;
      this.snap = { ...this.snap, sending: false };
      if (!this.disposed) this.deps.onUpdate?.(this.snap);
    }
  }

  /** Retries network/5xx/429 failures re-using the SAME clientSegmentId (server dedupes). */
  private async deliver(item: QueueItem): Promise<void> {
    const sleep = this.deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      if (this.disposed) return;
      const outcome = await this.postOnce(item);
      if (outcome === "ok" || outcome === "drop") return;
      if (attempt < RETRY_DELAYS_MS.length) await sleep(RETRY_DELAYS_MS[attempt]);
    }
    this.snap = { ...this.snap, publishError: "Could not reach the server. A caption was not shared." };
  }

  private async postOnce(item: QueueItem): Promise<"ok" | "retry" | "drop"> {
    const doFetch = this.deps.fetchImpl ?? fetch;
    try {
      const res = await doFetch(`/api/lectures/${encodeURIComponent(this.deps.lectureId)}/sign-caption`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientSegmentId: item.id, text: item.text }),
        signal: this.abort.signal,
      });
      if (res.ok) {
        this.snap = {
          ...this.snap,
          lastCommitted: { text: item.text, at: Date.now() },
          publishError: null,
        };
        return "ok";
      }
      if (res.status === 429 || res.status >= 500) return "retry";
      this.snap = { ...this.snap, publishError: errorMessageForStatus(res.status) };
      return "drop";
    } catch {
      return this.disposed ? "drop" : "retry";
    }
  }
}
