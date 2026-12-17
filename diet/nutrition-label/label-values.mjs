export const nutrients = [
  { key: "energy", label: "熱量", names: "熱量|エネルギー|カロリー", unit: "kcal", digits: 1 },
  { key: "protein", label: "たんぱく質", names: "たんぱく質|タンパク質|蛋白質", unit: "g", digits: 3 },
  { key: "fat", label: "脂質", names: "脂質", unit: "g", digits: 3 },
  { key: "carbs", label: "炭水化物", names: "炭水化物", unit: "g", digits: 3 },
  { key: "salt", label: "食塩相当量", names: "食塩相当量", unit: "g", digits: 3 }
];

const decimal = String.raw`(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)`;
const singleNumber = new RegExp(`^${decimal}$`);

export function parseNumber(text) {
  const clean = text.normalize("NFKC").trim();
  if (!singleNumber.test(clean)) return null;
  const value = Number(clean.replaceAll(",", ""));
  return Number.isFinite(value) ? value : null;
}

function basisMatches(text) {
  const start = String.raw`(?<![\d.,])`;
  const per = String.raw`\s*(?:当たり|当り|あたり|につき)`;
  const patterns = [
    [new RegExp(`${start}(${decimal})\\s*(ml|g)${per}`, "gi"), null],
    [new RegExp(`${start}(${decimal})\\s*(?:袋|食|個|本|枚|包装|パック|人前)(?:分)?(?:\\s*\\((${decimal})\\s*(ml|g)\\))?${per}`, "gi"), "serving"]
  ];
  const unique = new Map();
  for (const [pattern, serving] of patterns) {
    for (const match of text.matchAll(pattern)) {
      const unit = (match[3] ?? serving ?? match[2]).toLowerCase();
      const quantity = parseNumber(serving && match[2] ? match[2] : match[1]);
      const before = text.slice(0, match.index);
      if (!(quantity > 0) || /[-−–—〜～~]\s*$/.test(before)) continue;
      unique.set(`${quantity}:${unit}`, { unit, quantity });
    }
  }
  return [...unique.values()];
}

export function readNutritionLabel(label) {
  const text = label.normalize("NFKC");
  const bases = basisMatches(text);
  if (bases.length > 1) return { values: {}, basis: null, ambiguous: true };

  const values = {};
  let ambiguous = false;
  for (const { key, names, unit } of nutrients) {
    const pattern = new RegExp(
      `(?:${names})\\s*(?:\\(\\s*${unit}\\s*\\)\\s*:?[ \\t]*(${decimal})(?![\\d.,])|:?\\s*(${decimal})\\s*${unit}(?![a-z]))`,
      "gi"
    );
    const multiple = new RegExp(`^\\s*(?:[-−–—〜～~]|以上|以下|未満|超|[（(]?\\s*${decimal}\\s*${unit}(?![a-z]))`, "i");
    const matches = [...text.matchAll(pattern)];
    const numbers = new Set(matches.map(match => parseNumber(match[1] ?? match[2])));
    if (numbers.size > 1 || matches.some(match => multiple.test(text.slice(match.index + match[0].length)))) {
      ambiguous = true;
      continue;
    }
    const value = numbers.values().next().value;
    if (value != null) values[key] = value;
  }
  return { values, basis: bases[0] ?? null, ambiguous };
}

export function scaleLabel(values, basis, consumed) {
  if (!(basis > 0) || !(consumed >= 0)) return null;
  const ratio = consumed / basis;
  const scaled = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value * ratio]));
  return Object.values(scaled).every(Number.isFinite) ? scaled : null;
}
