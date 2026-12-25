/**
 * Draw a synthetic blood smear: round cells, and sickled ones of a known count.
 *
 * These are simple geometric stand-ins, not microscope images, so they are only good for
 * demonstrating and testing the shape detector. A detector tuned on real smears would need
 * real, ethically sourced, expert-labelled images.
 */

/** Deterministic pseudo-random numbers, so a seed always gives the same smear. */
function random(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

/**
 * @returns {{data: Uint8ClampedArray, width, height, truth: {sickled: number, round: number}}}
 */
export function syntheticSmear({ width = 420, height = 300, cells = 26, sickledShare = 0.3, seed = 7, noise = 0 } = {}) {
  const next = random(seed);
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const paint = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const at = ((y | 0) * width + (x | 0)) * 4;
    const shade = 1 + (next() - 0.5) * noise;
    data[at] = 190 * shade; data[at + 1] = 60 * shade; data[at + 2] = 90 * shade;
  };

  const placed = [];
  const truth = { sickled: 0, round: 0 };
  for (let attempt = 0; attempt < cells * 40 && placed.length < cells; attempt += 1) {
    const radius = 9 + next() * 4;
    const sickled = next() < sickledShare;
    const reach = sickled ? radius * 2.1 : radius * 1.25;
    const [cx, cy] = [reach + next() * (width - 2 * reach), reach + next() * (height - 2 * reach)];
    if (placed.some(([px, py, pr]) => Math.hypot(px - cx, py - cy) < pr + reach + 4)) continue;
    placed.push([cx, cy, reach]);

    const turn = next() * Math.PI;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    if (sickled) {
      truth.sickled += 1;
      // A crescent: the part of one disc left outside another that bites into it.
      const bite = radius * 1.2;
      const centre = radius * 0.62;
      for (let x = -radius * 1.2; x <= radius * 1.2; x += 0.5) {
        for (let y = -radius * 1.2; y <= radius * 1.2; y += 0.5) {
          if (x * x + y * y > radius * radius) continue;
          if ((x - centre) ** 2 + y * y < bite * bite) continue;
          paint(cx + x * cos - y * sin, cy + x * sin + y * cos);
        }
      }
    } else {
      truth.round += 1;
      for (let x = -radius; x <= radius; x += 0.5) {
        for (let y = -radius; y <= radius; y += 0.5) {
          if (x * x + y * y <= radius * radius) paint(cx + x, cy + y);
        }
      }
    }
  }
  if (noise > 0) {
    // Speckle and uneven lighting, as a real stained slide has.
    for (let i = 0; i < data.length; i += 4) {
      const grain = (next() - 0.5) * 90 * noise;
      for (let channel = 0; channel < 3; channel += 1) data[i + channel] += grain;
    }
  }
  return { data, width, height, truth };
}
