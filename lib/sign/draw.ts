import type { HandFrame } from "./types";

/** MediaPipe hand skeleton edges (21 landmarks). */
export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/**
 * Draws the skeleton on an overlay canvas using the RAW (un-mirrored) coordinates.
 * The preview <video> and the canvas are mirrored together with CSS, so they stay aligned.
 */
export function drawHands(canvas: HTMLCanvasElement, frame: HandFrame | null): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  if (!frame) return;

  const colors = ["#bef264", "#c4b5fd"];
  frame.hands.forEach((hand, idx) => {
    const color = colors[idx % colors.length];
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const [a, b] of HAND_CONNECTIONS) {
      const p = hand.landmarks[a];
      const q = hand.landmarks[b];
      if (!p || !q) continue;
      ctx.beginPath();
      ctx.moveTo(p.x * width, p.y * height);
      ctx.lineTo(q.x * width, q.y * height);
      ctx.stroke();
    }
    for (const p of hand.landmarks) {
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
