// One-time setup: puts MediaPipe's wasm runtime and the Hand Landmarker model into public/mediapipe/
// so the app never loads them from a third-party CDN at runtime.
//   npm run setup:mediapipe
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "mediapipe");
const wasmSrc = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const modelPath = join(outDir, "hand_landmarker.task");

mkdirSync(outDir, { recursive: true });

if (!existsSync(wasmSrc)) {
  console.error("Missing node_modules/@mediapipe/tasks-vision. Run `npm install` first.");
  process.exit(1);
}
for (const f of readdirSync(wasmSrc)) cpSync(join(wasmSrc, f), join(outDir, f));
console.log(`Copied ${readdirSync(wasmSrc).length} wasm files to public/mediapipe/`);

if (existsSync(modelPath) && statSync(modelPath).size > 1_000_000) {
  console.log("hand_landmarker.task already present, skipping download.");
} else {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log(`Downloaded hand_landmarker.task (${(statSync(modelPath).size / 1e6).toFixed(1)} MB)`);
  } catch (e) {
    console.error(`\nCould not download hand_landmarker.task: ${e instanceof Error ? e.message : e}`);
    console.error(`Download it manually from:\n  ${MODEL_URL}\nand save it as public/mediapipe/hand_landmarker.task`);
    process.exit(1);
  }
}
