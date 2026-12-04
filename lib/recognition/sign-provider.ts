import type { CaptionSourceProvider, RecognitionContext, RecognitionSegment } from "@/lib/recognition/types";
import { HandTrackingSession, type CameraStatus } from "@/lib/sign/landmarker";
import { drawHands } from "@/lib/sign/draw";
import {
  SignRecognitionEngine,
  type EngineSnapshot,
  type SignSettings,
} from "@/lib/sign/engine";
import { loadAslModel, type ModelState } from "@/lib/sign/model";

export type SignProviderStartOptions = {
  lectureId: string;
  /** The (mirrored-by-CSS) preview element the camera stream is attached to. */
  video: HTMLVideoElement;
  /** Optional overlay canvas for the hand skeleton. */
  overlay?: HTMLCanvasElement | null;
  settings?: Partial<SignSettings>;
  onUpdate?: (s: EngineSnapshot) => void;
  onStatus?: (status: CameraStatus, error: string | null) => void;
  onModelState?: (m: ModelState) => void;
};

function isRecognitionContext(x: SignProviderStartOptions | RecognitionContext): x is RecognitionContext {
  return "getOffsetMs" in x;
}

/**
 * Imperative caption-source provider for sign recognition (id "asl-mediapipe", source "SIGN").
 * It is a thin wrapper over the same framework-free classes the React hooks use
 * (HandTrackingSession + SignRecognitionEngine), so it can live in the provider registry.
 * Captions are published by the SERVER route (/api/lectures/[lectureId]/sign-caption);
 * this class never talks to Ably and never sends video anywhere.
 */
export class SignRecognitionProvider implements CaptionSourceProvider {
  readonly id = "asl-mediapipe" as const;
  readonly source = "SIGN" as const;

  private session: HandTrackingSession | null = null;
  private engine: SignRecognitionEngine | null = null;
  private disposeModel: (() => void) | null = null;
  private modelState: ModelState = { status: "loading" };
  private segmentCbs = new Set<(seg: RecognitionSegment) => void>();

  get model(): ModelState {
    return this.modelState;
  }

  onSegment(cb: (seg: RecognitionSegment) => void): void {
    this.segmentCbs.add(cb);
  }

  async start(opts: SignProviderStartOptions | RecognitionContext): Promise<void> {
    await this.stop();

    let lastEmittedAt: number | null = null;
    const onUpdate = (snap: EngineSnapshot) => {
      if (!isRecognitionContext(opts)) opts.onUpdate?.(snap);
      const committed = snap.lastCommitted;
      if (committed && committed.at !== lastEmittedAt) {
        lastEmittedAt = committed.at;
        const offsetMs = isRecognitionContext(opts) ? opts.getOffsetMs() : 0;
        const seg: RecognitionSegment = {
          text: committed.text,
          offsetMs,
          confidence: snap.guess?.confidence,
          isFinal: true,
        };
        for (const cb of this.segmentCbs) cb(seg);
      }
    };

    const engine = new SignRecognitionEngine({ lectureId: opts.lectureId, onUpdate });
    if (!isRecognitionContext(opts) && opts.settings) engine.configure(opts.settings);
    this.engine = engine;

    const { state, classifier } = await loadAslModel();
    this.modelState = state;
    if (!isRecognitionContext(opts)) opts.onModelState?.(state);
    engine.setClassifier(classifier);
    this.disposeModel = classifier ? () => classifier.dispose() : null;

    if (isRecognitionContext(opts)) return;

    const session = new HandTrackingSession({
      onFrame: (frame) => {
        if (opts.overlay) drawHands(opts.overlay, frame);
        engine.processFrame(frame, frame?.timestamp ?? performance.now());
      },
      onStatus: opts.onStatus,
    });
    session.setVideo(opts.video);
    this.session = session;
    await session.start();
  }

  /** Commit the pending word now. */
  send(): void {
    this.engine?.send();
  }

  /** Stops the camera (all tracks) and releases the model. */
  async stop(): Promise<void> {
    this.session?.dispose();
    this.session = null;
    this.engine?.dispose();
    this.engine = null;
    this.disposeModel?.();
    this.disposeModel = null;
  }
}
