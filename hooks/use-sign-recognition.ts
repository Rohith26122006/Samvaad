"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useHandLandmarker } from "@/hooks/use-hand-landmarker";
import { drawHands } from "@/lib/sign/draw";
import {
  DEFAULT_SIGN_SETTINGS,
  SignRecognitionEngine,
  type EngineSnapshot,
  type SignSettings,
} from "@/lib/sign/engine";
import { loadAslModel, type ModelState } from "@/lib/sign/model";
import type { HandFrame } from "@/lib/sign/types";

const EMPTY_SNAPSHOT: EngineSnapshot = {
  guess: null,
  handsVisible: 0,
  stability: 0,
  pendingWord: "",
  lastCommitted: null,
  sending: false,
  publishError: null,
};

/**
 * Ties camera + landmarker + model + StablePredictor + WordBuilder together and publishes
 * committed text to /api/lectures/[lectureId]/sign-caption. Only TEXT leaves the browser.
 * With no trained model it never produces any output.
 */
export function useSignRecognition(lectureId: string) {
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SignRecognitionEngine | null>(null);
  const [model, setModel] = useState<ModelState>({ status: "loading" });
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(EMPTY_SNAPSHOT);
  const [settings, setSettingsState] = useState<SignSettings>(DEFAULT_SIGN_SETTINGS);
  const settingsRef = useRef(settings);

  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const onFrame = useCallback((frame: HandFrame | null) => {
    const canvas = overlayRef.current;
    const video = videoElRef.current;
    if (canvas && video && video.videoWidth) {
      if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
      if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    }
    if (canvas) drawHands(canvas, frame);
    engineRef.current?.processFrame(frame, frame?.timestamp ?? performance.now());
  }, []);

  const hand = useHandLandmarker(onFrame);
  const { videoRef, status } = hand;

  useEffect(() => {
    videoElRef.current = videoRef.current;
  });

  // Engine lifecycle (per lecture).
  useEffect(() => {
    const engine = new SignRecognitionEngine({ lectureId, onUpdate: setSnapshot });
    engine.configure(settingsRef.current);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [lectureId]);

  // Model lifecycle: load once (static files from /models/asl).
  useEffect(() => {
    let cancelled = false;
    let disposeModel: (() => void) | null = null;
    void loadAslModel().then(({ state, classifier }) => {
      if (cancelled) {
        classifier?.dispose();
        return;
      }
      setModel(state);
      engineRef.current?.setClassifier(classifier);
      if (classifier) disposeModel = () => classifier.dispose();
    });
    return () => {
      cancelled = true;
      engineRef.current?.setClassifier(null);
      disposeModel?.();
    };
  }, []);

  // Pause-based commits.
  useEffect(() => {
    if (status !== "active") return;
    const id = window.setInterval(() => engineRef.current?.tick(performance.now()), 250);
    return () => window.clearInterval(id);
  }, [status]);

  const setSettings = useCallback((patch: Partial<SignSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      settingsRef.current = next;
      engineRef.current?.configure(next);
      return next;
    });
  }, []);

  const send = useCallback(() => engineRef.current?.send(), []);
  const clear = useCallback(() => engineRef.current?.clear(), []);
  const backspace = useCallback(() => engineRef.current?.backspace(), []);

  return {
    videoRef,
    overlayRef,
    camera: hand,
    status,
    model,
    snapshot,
    currentGuess: snapshot.guess,
    pendingWord: snapshot.pendingWord,
    lastCommitted: snapshot.lastCommitted,
    settings,
    setSettings,
    start: hand.start,
    stop: hand.stop,
    send,
    clear,
    backspace,
  };
}
