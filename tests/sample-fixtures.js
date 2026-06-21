export function makeFrame(timestampMs, lum, redRatio = 0.1, cellCount = 16) {
  return {
    timestampMs,
    gridWidth: 4,
    gridHeight: 4,
    cells: Array.from({ length: cellCount }, () => ({ lum, redRatio }))
  };
}

export function makeAreaFrame(timestampMs, brightCells, options = {}) {
  const cellCount = options.cellCount || 16;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const active = index < brightCells;
    return {
      lum: active ? options.activeLum ?? 0.95 : options.restLum ?? 0.2,
      redRatio: active ? options.activeRed ?? 0.9 : options.restRed ?? 0.2
    };
  });
  return { timestampMs, gridWidth: 4, gridHeight: 4, cells };
}
