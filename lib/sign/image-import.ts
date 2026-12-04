import { createHandLandmarker, resultToHands } from "./landmarker";
import { handCount, toFeatureVector } from "./features";
import { createRng, shuffleInPlace } from "./random";
import { NOTHING_LABEL } from "./vocabulary";
import type { Sample } from "./dataset";

export const DEFAULT_MAX_IMAGES_PER_CLASS = 250;

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|gif)$/i;

export type ImageFileLike = {
  name: string;
  type?: string;
  webkitRelativePath?: string;
};

export type ImageImportProgress = {
  processed: number;
  accepted: number;
  estimatedTotal: number;
  currentLabel: string;
};

export type ImageImportResult = {
  samples: Sample[];
  classesImported: number;
  noHandSkipped: number;
  ignoredFolders: string[];
  aborted: boolean;
};

/** Normalizes a subfolder name (e.g. "space", "thank-you", "A") against `classes`. */
export function mapFolderToLabel(folderName: string, classes: readonly string[]): string | null {
  const normalized = folderName.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!normalized) return null;
  for (const label of classes) {
    if (label.toUpperCase() === normalized) return label;
  }
  return null;
}

/** Returns the folder immediately containing the file in a webkitRelativePath. */
export function extractParentFolderName(relativePath: string): string | null {
  const parts = relativePath.split(/[/\\]+/).filter(Boolean);
  if (parts.length < 2) return null;
  return parts[parts.length - 2];
}

export function isImageFile(file: ImageFileLike): boolean {
  if (file.type && file.type.startsWith("image/")) return true;
  return IMAGE_EXT_RE.test(file.name);
}

/** Groups selected folder images by matched class label; tracks unrecognized folder names. */
export function groupImageFilesByClass<T extends ImageFileLike>(
  files: Iterable<T>,
  classes: readonly string[],
): { byClass: Map<string, T[]>; ignoredFolders: string[]; totalImages: number } {
  const byClass = new Map<string, T[]>();
  const ignored = new Set<string>();
  let totalImages = 0;

  for (const file of files) {
    if (!isImageFile(file)) continue;
    totalImages++;
    const folder = extractParentFolderName(file.webkitRelativePath || "");
    if (!folder) continue;
    const label = mapFolderToLabel(folder, classes);
    if (!label) {
      ignored.add(folder);
      continue;
    }
    const list = byClass.get(label);
    if (list) list.push(file);
    else byClass.set(label, [file]);
  }

  return { byClass, ignoredFolders: [...ignored].sort(), totalImages };
}

/**
 * Extracts MediaPipe hand-landmark feature vectors from an image dataset folder
 * structured as `<root>/<CLASS_NAME>/*.jpg` (e.g. Kaggle ASL Alphabet `A/`..`Z/`, `space/`, `nothing/`).
 */
export async function importImageFolder(
  files: Iterable<File>,
  classes: readonly string[],
  options: {
    maxPerClass?: number;
    signal?: AbortSignal;
    onProgress?: (progress: ImageImportProgress) => void;
  } = {},
): Promise<ImageImportResult> {
  const maxPerClass = Math.max(1, options.maxPerClass ?? DEFAULT_MAX_IMAGES_PER_CLASS);
  const { signal, onProgress } = options;
  const { byClass, ignoredFolders } = groupImageFilesByClass(files, classes);

  if (byClass.size === 0) {
    return { samples: [], classesImported: 0, noHandSkipped: 0, ignoredFolders, aborted: false };
  }

  const orderedEntries = [...byClass.entries()];
  const estimatedTotal = orderedEntries.reduce(
    (sum, [, list]) => sum + Math.min(list.length, maxPerClass),
    0,
  );

  const landmarker = await createHandLandmarker("IMAGE");
  const rng = createRng(42);
  const samples: Sample[] = [];
  const classesSeen = new Set<string>();
  let noHandSkipped = 0;
  let processed = 0;

  try {
    for (const [label, classFiles] of orderedEntries) {
      if (signal?.aborted) break;

      const shuffled = [...classFiles];
      shuffleInPlace(shuffled, rng);
      let acceptedForClass = 0;

      for (const file of shuffled) {
        if (signal?.aborted || acceptedForClass >= maxPerClass) break;

        let bitmap: ImageBitmap | null = null;
        try {
          bitmap = await createImageBitmap(file);
          const detected = landmarker.detect(bitmap);
          const features = toFeatureVector({ timestamp: 0, hands: resultToHands(detected) });

          if (label !== NOTHING_LABEL && handCount(features) === 0) {
            noHandSkipped++;
          } else {
            samples.push({ label, features });
            classesSeen.add(label);
            acceptedForClass++;
          }
        } catch {
          noHandSkipped++;
        } finally {
          bitmap?.close();
        }

        processed++;
        if (processed % 8 === 0) {
          onProgress?.({
            processed,
            accepted: samples.length,
            estimatedTotal,
            currentLabel: label,
          });
          // Yield to keep the browser responsive and allow cancel clicks.
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }

      onProgress?.({
        processed,
        accepted: samples.length,
        estimatedTotal,
        currentLabel: label,
      });
    }
  } finally {
    landmarker.close();
  }

  return {
    samples,
    classesImported: classesSeen.size,
    noHandSkipped,
    ignoredFolders,
    aborted: Boolean(signal?.aborted),
  };
}
