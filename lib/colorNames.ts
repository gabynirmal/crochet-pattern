// Gives each yarn color a friendly name by finding the nearest named color.

type RGB = [number, number, number];

const NAMED: [string, string][] = [
  ["Black", "#1a1a1a"],
  ["Charcoal", "#444444"],
  ["Gray", "#808080"],
  ["Light gray", "#c4c4c4"],
  ["White", "#ffffff"],
  ["Cream", "#f5eedf"],
  ["Beige", "#d8c3a5"],
  ["Tan", "#b08d57"],
  ["Brown", "#6b4423"],
  ["Dark brown", "#3b2417"],
  ["Red", "#c0262d"],
  ["Burgundy", "#6d1a36"],
  ["Rose", "#d4778f"],
  ["Pink", "#f4a6c0"],
  ["Coral", "#f26b5b"],
  ["Orange", "#e8832a"],
  ["Mustard", "#c9a227"],
  ["Yellow", "#f2d13b"],
  ["Lime", "#9dc23b"],
  ["Olive", "#6b7d2f"],
  ["Green", "#2f8a46"],
  ["Forest", "#1f4d2e"],
  ["Sage", "#9aab7a"],
  ["Mint", "#a8d8c0"],
  ["Teal", "#1f8a8a"],
  ["Sky blue", "#86b8e0"],
  ["Blue", "#2f6fd0"],
  ["Navy", "#1c2a5c"],
  ["Lavender", "#b6a4d8"],
  ["Purple", "#6b3fa0"],
  ["Plum", "#5a2a50"],
  ["Magenta", "#b0287a"],
];

const parse = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const TABLE = NAMED.map(([name, hex]) => ({ name, rgb: parse(hex) }));

// "Redmean" distance: closer to how people see color difference than plain RGB.
function dist(a: RGB, b: RGB) {
  const rm = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0],
    dg = a[1] - b[1],
    db = a[2] - b[2];
  return (
    (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db
  );
}

export function nearestColorName(hex: string): string {
  const rgb = parse(hex);
  let best = TABLE[0],
    bestD = Infinity;
  for (const t of TABLE) {
    const d = dist(rgb, t.rgb);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best.name;
}

// Names every color, adding " 2", " 3"... when two colors share a name.
export function uniqueColorNames(hexes: string[]): string[] {
  const seen = new Map<string, number>();
  return hexes.map((hex) => {
    const base = nearestColorName(hex);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} ${n}`;
  });
}
