import { ANALYSIS_DEFAULTS } from "./constants.js";
import { redRatio } from "./red-flash-analysis.js";
import { relativeLuminance } from "./luminance-analysis.js";

export function summarizeImageData(imageData, options = {}) {
  const gridWidth = options.gridWidth ?? ANALYSIS_DEFAULTS.gridWidth;
  const gridHeight = options.gridHeight ?? ANALYSIS_DEFAULTS.gridHeight;
  const { width, height, data } = imageData;
  const cells = new Array(gridWidth * gridHeight);
  const cellWidth = width / gridWidth;
  const cellHeight = height / gridHeight;

  for (let gy = 0; gy < gridHeight; gy += 1) {
    for (let gx = 0; gx < gridWidth; gx += 1) {
      const xStart = Math.floor(gx * cellWidth);
      const xEnd = Math.max(xStart + 1, Math.floor((gx + 1) * cellWidth));
      const yStart = Math.floor(gy * cellHeight);
      const yEnd = Math.max(yStart + 1, Math.floor((gy + 1) * cellHeight));
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;

      for (let y = yStart; y < yEnd; y += 1) {
        for (let x = xStart; x < xEnd; x += 1) {
          const index = (y * width + x) * 4;
          r += data[index];
          g += data[index + 1];
          b += data[index + 2];
          count += 1;
        }
      }

      const avgR = r / count;
      const avgG = g / count;
      const avgB = b / count;
      cells[gy * gridWidth + gx] = {
        lum: relativeLuminance(avgR, avgG, avgB),
        redRatio: redRatio(avgR, avgG, avgB)
      };
    }
  }

  return { gridWidth, gridHeight, cells };
}
