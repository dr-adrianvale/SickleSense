/** Draw the alpha-carbon backbone of sickle hemoglobin, from the published crystal structure. */
const COLOURS = {
  alpha: "#7aa6c2",
  beta: "#c2708a",
  neighbour: "#9c8aa8",
  contact: "#e0b341",
};

const rotate = ([x, y, z], yaw, pitch) => {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [rx, rz] = [x * cy - z * sy, x * sy + z * cy];
  return [rx, y * cp - rz * sp, y * sp + rz * cp];
};

export function drawStructure(canvas, structure, { yaw = 0, pitch = 0, highlight = true } = {}) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const scale = Math.min(width, height) / 95;
  const project = (point) => {
    const [x, y, z] = rotate(point, yaw, pitch);
    return [width / 2 + x * scale, height / 2 - y * scale, z];
  };

  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";

  // Draw back to front so the molecule reads as solid.
  const strokes = [];
  for (const [id, chain] of Object.entries(structure.chains)) {
    const points = chain.ca.map(project);
    const colour = chain.neighbour ? COLOURS.neighbour : COLOURS[chain.kind];
    for (let i = 1; i < points.length; i += 1) {
      strokes.push({ from: points[i - 1], to: points[i], colour, depth: points[i][2], id });
    }
  }
  for (const { from, to, colour, depth } of strokes.sort((a, b) => a.depth - b.depth)) {
    const front = (depth + 48) / 96;
    context.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.min(1, front));
    context.lineWidth = 1.4 + 1.8 * front;
    context.strokeStyle = colour;
    context.beginPath();
    context.moveTo(from[0], from[1]);
    context.lineTo(to[0], to[1]);
    context.stroke();
  }
  context.globalAlpha = 1;

  if (!highlight) return;
  const { donor, acceptor } = structure.contact;
  const spot = (point, radius, fill) => {
    const [x, y] = project(point);
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
    return [x, y];
  };
  context.setLineDash([4, 4]);
  context.strokeStyle = COLOURS.contact;
  context.lineWidth = 1.5;
  for (const site of acceptor) {
    context.beginPath();
    const [dx, dy] = project(donor.xyz);
    const [ax, ay] = project(site.xyz);
    context.moveTo(dx, dy);
    context.lineTo(ax, ay);
    context.stroke();
    spot(site.xyz, 4, "#f0e2b4");
  }
  context.setLineDash([]);
  const [x, y] = spot(donor.xyz, 6, COLOURS.contact);
  context.fillStyle = "#2a1f22";
  context.font = "600 12px system-ui, sans-serif";
  context.fillText("β6 Val", x + 10, y + 4);
}

/**
 * A red cell: a round disc, or a crescent once fibres have stretched it.
 * The crescent is the part of the cell's circle left outside a second circle that
 * bites into it; the deeper the bite, the thinner and sharper the sickle.
 */
export function drawCell(canvas, polymerFraction) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const bend = Math.max(0, Math.min(1, polymerFraction));
  const r = Math.min(width, height) * 0.36;
  const biteRadius = r * 1.2;
  const biteCentre = r + biteRadius - bend * r * 1.6;
  const tip = Math.acos(Math.min(1, (r ** 2 + biteCentre ** 2 - biteRadius ** 2) / (2 * r * biteCentre)));

  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(width / 2 + bend * r * 0.3, height / 2);
  context.rotate(-0.7);

  context.beginPath();
  if (tip < 0.001) {
    // No bite taken: the cell is a full disc.
    context.arc(0, 0, r, 0, 2 * Math.PI);
  } else {
    context.arc(0, 0, r, tip, -tip);
    const angleTo = (sign) => Math.atan2(sign * r * Math.sin(tip), r * Math.cos(tip) - biteCentre);
    context.arc(biteCentre, 0, biteRadius, angleTo(-1), angleTo(1), true);
  }
  context.closePath();
  context.fillStyle = bend > 0.02 ? "#b6294a" : "#d0506a";
  context.fill();

  context.clip();
  context.strokeStyle = "rgba(255,255,255,.45)";
  context.lineWidth = 2;
  if (bend <= 0.02) {
    // A healthy cell is a dimpled disc, pale in the middle.
    context.beginPath();
    context.arc(0, 0, r * 0.45, 0, 2 * Math.PI);
    context.stroke();
  } else {
    // Fibre bundles run the length of a sickled cell.
    for (let line = -3; line <= 3; line += 1) {
      const across = (line / 7) * 2 * r;
      context.beginPath();
      context.moveTo(across, -r * 1.1);
      context.lineTo(across, r * 1.1);
      context.stroke();
    }
  }
  context.restore();
}
