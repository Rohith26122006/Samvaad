import type { HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Hand, HandFrame } from "./types";

export type CameraStatus = "idle" | "requesting" | "active" | "denied" | "error";

export type HandTrackingHandlers = {
  onFrame?: (frame: HandFrame | null) => void;
  onStatus?: (status: CameraStatus, error: string | null) => void;
  onFps?: (fps: number) => void;
  onDevices?: (devices: { deviceId: string; label: string }[]) => void;
};

export type HandTrackingOptions = {
  /** Folder (served from public/) containing the MediaPipe wasm files. */
  wasmPath: string;
  /** hand_landmarker.task location (served from public/, never a third-party CDN). */
  modelPath: string;
};

export const DEFAULT_TRACKING_OPTIONS: HandTrackingOptions = {
  wasmPath: "/mediapipe",
  modelPath: "/mediapipe/hand_landmarker.task",
};

/** Converts MediaPipe's landmark/handedness arrays into our Hand[] representation. */
export function resultToHands(result: HandLandmarkerResult): Hand[] {
  return result.landmarks.map((lms, i) => {
    const cat = result.handedness[i]?.[0];
    return {
      landmarks: lms.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      handedness: cat?.categoryName === "Left" ? "Left" : "Right",
      score: cat?.score ?? 0,
    };
  });
}

/**
 * Loads MediaPipe HandLandmarker from local public/ assets (GPU with CPU fallback).
 * Shared between live webcam tracking ("VIDEO") and offline image-dataset import ("IMAGE").
 */
export async function createHandLandmarker(
  runningMode: "VIDEO" | "IMAGE",
  options: HandTrackingOptions = DEFAULT_TRACKING_OPTIONS,
): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(options.wasmPath);
  const create = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: options.modelPath, delegate },
      runningMode,
      numHands: 2,
    });
  try {
    return await create("GPU");
  } catch {
    return await create("CPU");
  }
}

/**
 * Camera + MediaPipe Hand Landmarker session (framework-agnostic).
 * PRIVACY: frames are only ever passed to the on-device landmarker. Nothing here
 * uploads, stores or sends video. All tracks are stopped in stop()/dispose().
 */
export class HandTrackingSession {
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private raf = 0;
  private token = 0;
  private lastVideoTime = -1;
  private frameCount = 0;
  private fpsStarted = 0;
  private disposed = false;
  private _status: CameraStatus = "idle";
  private _error: string | null = null;

  constructor(
    private handlers: HandTrackingHandlers = {},
    private options: HandTrackingOptions = DEFAULT_TRACKING_OPTIONS,
  ) {}

  get status(): CameraStatus {
    return this._status;
  }
  get error(): string | null {
    return this._error;
  }

  setHandlers(h: HandTrackingHandlers): void {
    this.handlers = h;
  }

  setVideo(el: HTMLVideoElement | null): void {
    this.video = el;
  }

  private setStatus(status: CameraStatus, error: string | null = null): void {
    this._status = status;
    this._error = error;
    this.handlers.onStatus?.(status, error);
  }

  private async ensureLandmarker(): Promise<void> {
    if (this.landmarker) return;
    this.landmarker = await createHandLandmarker("VIDEO", this.options);
  }

  async start(deviceId?: string): Promise<void> {
    if (this.disposed || this._status === "requesting" || this._status === "active") return;
    const token = ++this.token;
    this.setStatus("requesting");

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.setStatus("error", "Camera is not available in this browser. Use HTTPS (or localhost) and a modern browser.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }),
        },
      });
    } catch (e) {
      if (token !== this.token) return;
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        this.setStatus("denied", "Camera permission was denied. Allow camera access in your browser settings, then try again.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        this.setStatus("error", "No camera was found. Connect a camera and try again.");
      } else if (name === "NotReadableError") {
        this.setStatus("error", "The camera is in use by another application.");
      } else {
        this.setStatus("error", "Could not start the camera.");
      }
      return;
    }

    if (token !== this.token || this.disposed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    try {
      await this.ensureLandmarker();
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      if (token !== this.token) return;
      this.setStatus(
        "error",
        "Hand tracking files are missing. Run `npm run setup:mediapipe` once (see docs/ASL_RECOGNITION.md).",
      );
      return;
    }
    if (token !== this.token || this.disposed || !this.video) {
      stream.getTracks().forEach((t) => t.stop());
      if (token === this.token) this.setStatus("idle");
      return;
    }

    this.stream = stream;
    stream.getVideoTracks().forEach((t) => {
      t.onended = () => {
        if (this.stream === stream) {
          this.stop();
          this.setStatus("error", "The camera was disconnected.");
        }
      };
    });
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.playsInline = true;
    try {
      await this.video.play();
    } catch {
      /* autoplay edge cases: the loop still waits for readyState */
    }
    if (token !== this.token) return;

    try {
      const devices = (await navigator.mediaDevices.enumerateDevices())
        .filter((d) => d.kind === "videoinput")
        .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}` }));
      this.handlers.onDevices?.(devices);
    } catch {
      /* optional */
    }

    this.lastVideoTime = -1;
    this.frameCount = 0;
    this.fpsStarted = performance.now();
    this.setStatus("active");
    this.loop();
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const v = this.video;
    const lm = this.landmarker;
    if (!v || !lm || v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = v.currentTime;
    const now = performance.now();

    let result: ReturnType<HandLandmarker["detectForVideo"]>;
    try {
      result = lm.detectForVideo(v, now);
    } catch {
      return;
    }

    const hands = resultToHands(result);
    this.handlers.onFrame?.({ timestamp: now, hands });

    this.frameCount++;
    if (now - this.fpsStarted >= 1000) {
      this.handlers.onFps?.(Math.round((this.frameCount * 1000) / (now - this.fpsStarted)));
      this.frameCount = 0;
      this.fpsStarted = now;
    }
  };

  /** Stops the camera (all tracks) and the detection loop. */
  stop(): void {
    this.token++;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.handlers.onFrame?.(null);
    this.handlers.onFps?.(0);
    if (this._status !== "idle") this.setStatus("idle");
  }

  dispose(): void {
    this.stop();
    this.disposed = true;
    this.landmarker?.close();
    this.landmarker = null;
  }
}
