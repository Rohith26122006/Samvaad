import type { CaptionSource } from "@/lib/realtime/types";
import type { CaptionSourceProvider } from "@/lib/recognition/types";
import { SignRecognitionProvider } from "@/lib/recognition/sign-provider";

/**
 * Registry of caption sources known to the live room.
 *
 * The Deepgram speech provider is registered here. Its runtime is the React hook
 * `hooks/use-deepgram-transcription.ts` (it needs React state for status/interim text), so
 * the registration is descriptive. Future providers that implement CaptionSourceProvider
 * directly can supply `create`.
 */

export interface ProviderRegistration {
  id: string;
  source: CaptionSource;
  label: string;
  status: "active" | "planned";
  /** Where the active implementation lives (for hook-driven providers) */
  implementation?: string;
  create?: () => CaptionSourceProvider;
}

const registrations: ProviderRegistration[] = [
  {
    id: "deepgram-speech",
    source: "SPEECH",
    label: "Live speech captions (Deepgram nova-3)",
    status: "active",
    implementation: "hooks/use-deepgram-transcription.ts",
  },
  {
    id: "asl-mediapipe",
    source: "SIGN",
    label: "ASL sign recognition (MediaPipe + TF.js)",
    status: "active",
    implementation: "hooks/use-sign-recognition.ts",
    create: () => new SignRecognitionProvider(),
  },
];

export function listProviders(): readonly ProviderRegistration[] {
  return registrations;
}

export function getProvidersBySource(source: CaptionSource): ProviderRegistration[] {
  return registrations.filter((p) => p.source === source);
}

export function registerProvider(registration: ProviderRegistration): void {
  if (registrations.some((p) => p.id === registration.id)) {
    throw new Error(`Caption provider "${registration.id}" is already registered`);
  }
  registrations.push(registration);
}
