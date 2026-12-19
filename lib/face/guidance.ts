import type { FaceBox, FaceGuidance } from "./types";

// Coordinates refer to the full, uncropped video; the preview uses object-contain.
export function assessFace(boxes: FaceBox[], light: number, previous?: FaceBox): FaceGuidance {
  if (boxes.length > 1) return "multiple";
  if (!boxes.length) return "none";
  const b = boxes[0];
  if (light < 45) return "dark";
  if (b.height > 0.76 || b.width > 0.62) return "close";
  if (b.height < 0.30 || b.width < 0.14) return "far";
  // All four corners must fit inside the rendered oval (rx .34, ry .44).
  for (const x of [b.x, b.x + b.width]) {
    for (const y of [b.y, b.y + b.height]) {
      if (((x - 0.5) / 0.34) ** 2 + ((y - 0.5) / 0.44) ** 2 > 1) return "outside";
    }
  }
  if (previous && Math.max(Math.abs(b.x - previous.x), Math.abs(b.y - previous.y), Math.abs(b.width - previous.width), Math.abs(b.height - previous.height)) > 0.025) return "moving";
  return "steady";
}
