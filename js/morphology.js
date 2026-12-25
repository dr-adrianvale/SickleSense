/**
 * Find red cells in a blood smear image and measure their shape.
 *
 * No training data is involved. Each cell is measured the way a haematologist describes one:
 * how elongated it is, and how much of its enclosing ellipse it actually fills. A sickled cell
 * is long and thin, and a crescent fills far less of its ellipse than a disc does.
 *
 * Shape metrics are geometry, so they transfer between microscopes. What they cannot do is
 * tell a sickled cell from any other elongated cell, so the result is a flag for review.
 */

/** A cell must look at least this long and thin to count as sickled. */
export const ELONGATION_LIMIT = 1.9;
/** Or fill at most this much of its enclosing ellipse (a crescent fills little of it). */
export const FILL_LIMIT = 0.74;

/** Otsu's method: the grey level that best separates cells from background. */
export function threshold(grey) {
  const histogram = new Array(256).fill(0);
  for (const value of grey) histogram[value] += 1;
  const total = grey.length;
  const sum = histogram.reduce((acc, count, value) => acc + count * value, 0);
  let [below, weight, best, cut] = [0, 0, -1, 128];
  for (let value = 0; value < 256; value += 1) {
    weight += histogram[value];
    if (weight === 0) continue;
    const above = total - weight;
    if (above === 0) break;
    below += value * histogram[value];
    const variance = weight * above * ((below / weight) - ((sum - below) / above)) ** 2;
    if (variance > best) [best, cut] = [variance, value];
  }
  return cut;
}

/** Grey levels from RGBA pixels, as a plain array. */
export function toGrey({ data, width, height }) {
  const grey = new Uint8Array(width * height);
  for (let i = 0; i < grey.length; i += 1) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    grey[i] = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
  }
  return grey;
}

/** Measure one blob: where it sits, how big, how elongated, and how fully it fills its ellipse. */
export function measure(pixels, width) {
  const n = pixels.length;
  const xs = pixels.map((i) => i % width);
  const ys = pixels.map((i) => Math.floor(i / width));
  const [mx, my] = [xs.reduce((a, b) => a + b, 0) / n, ys.reduce((a, b) => a + b, 0) / n];
  let [xx, yy, xy] = [0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const [dx, dy] = [xs[i] - mx, ys[i] - my];
    xx += dx * dx; yy += dy * dy; xy += dx * dy;
  }
  [xx, yy, xy] = [xx / n, yy / n, xy / n];
  // Eigenvalues of the covariance matrix give the two axes of the best-fit ellipse.
  const middle = (xx + yy) / 2;
  const spread = Math.sqrt(Math.max(0, ((xx - yy) / 2) ** 2 + xy ** 2));
  const [major, minor] = [Math.sqrt(Math.max(middle + spread, 1e-9)), Math.sqrt(Math.max(middle - spread, 1e-9))];
  const ellipseArea = 4 * Math.PI * major * minor; // 2-sigma ellipse
  return {
    area: n,
    centre: [mx, my],
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    elongation: major / minor,
    fill: Math.min(1, n / ellipseArea),
    angle: 0.5 * Math.atan2(2 * xy, xx - yy),
  };
}

/** Is this shape sickled, and why? */
export function classify(shape) {
  const reasons = [];
  if (shape.elongation >= ELONGATION_LIMIT) reasons.push(`${shape.elongation.toFixed(1)}× longer than wide`);
  if (shape.fill <= FILL_LIMIT) reasons.push("curved, like a crescent");
  return { ...shape, sickled: reasons.length > 0, reasons };
}

/**
 * Find and classify every cell in an image.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} image - RGBA pixels.
 * @param {{minArea?: number, maxArea?: number, cut?: number}} options
 */
export function analyseSmear(image, { minArea = 60, maxArea = Infinity, cut } = {}) {
  const { width, height } = image;
  if (!(width > 0 && height > 0) || image.data.length < width * height * 4) {
    throw new RangeError("Need an RGBA image with a width and a height");
  }
  const grey = toGrey(image);
  const level = cut ?? threshold(grey);
  const seen = new Uint8Array(width * height);
  const cells = [];
  let touchingEdge = 0;

  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] || grey[start] > level) continue;
    // Flood fill this blob, four-connected.
    const blob = [];
    const queue = [start];
    seen[start] = 1;
    let edge = false;
    while (queue.length) {
      const at = queue.pop();
      blob.push(at);
      const [x, y] = [at % width, Math.floor(at / width)];
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * width + nx;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[next] || grey[next] > level) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    if (blob.length < minArea || blob.length > maxArea) continue;
    // A cell cut off by the edge has a false shape, so count it but do not judge it.
    if (edge) { touchingEdge += 1; continue; }
    cells.push(classify(measure(blob, width)));
  }

  const sickled = cells.filter((cell) => cell.sickled);
  return {
    cells,
    touchingEdge,
    counted: cells.length,
    sickledCount: sickled.length,
    sickledShare: cells.length ? sickled.length / cells.length : 0,
    threshold: level,
  };
}
