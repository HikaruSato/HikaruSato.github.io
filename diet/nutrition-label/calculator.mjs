import { nutrients, parseNumber, readNutritionLabel, scaleLabel } from "./label-values.mjs";

const byId = id => document.getElementById(id);
const form = byId("calculator-form");
const unit = byId("unit");
const basis = byId("basis");
const consumed = byId("consumed");
const source = byId("label-source");
const pasteStatus = byId("paste-status");
const formError = byId("form-error");
const results = byId("results");
const resultContext = byId("result-context");
const copyButton = byId("copy-result");
const copyStatus = byId("copy-status");
const units = {
  g: { label: "g", help: "100gあたりの表示なら、基準量は100です。", example: "例 40" },
  ml: { label: "mL", help: "100mLあたりの表示なら、基準量は100です。", example: "例 150" },
  serving: { label: "表示単位", help: "1袋あたりの表示で半分食べた場合、基準量は1、食べた量は0.5です。", example: "例 0.5" }
};
const initialResult = resultContext.textContent;
const values = new Map(nutrients.map(nutrient => [nutrient.key, byId(nutrient.key)]));
const formatters = Object.fromEntries(nutrients.map(({ key, digits }) => [
  key, new Intl.NumberFormat("ja-JP", { maximumFractionDigits: digits })
]));
let copyText = "";

function notice(element, message = "") {
  element.textContent = message;
  element.hidden = !message;
}

function updateUnit() {
  const selected = units[unit.value];
  for (const label of document.querySelectorAll("[data-unit]")) label.textContent = selected.label;
  consumed.placeholder = selected.example;
  byId("basis-help").textContent = selected.help;
}

function clearOutput() {
  copyText = "";
  copyButton.hidden = true;
  resultContext.textContent = initialResult;
  notice(copyStatus);
  for (const { key } of nutrients) byId(`${key}-result`).value = "—";
}

function error(message, field) {
  field?.setAttribute("aria-invalid", "true");
  field?.focus();
  notice(formError, message);
}

byId("read-label").addEventListener("click", () => {
  clearOutput();
  const label = readNutritionLabel(source.value);
  const count = Object.keys(label.values).length;
  if (!count) {
    notice(pasteStatus, label.ambiguous
      ? "表示に複数の基準や値があります。今回使う基準量と数値を入力してください。"
      : "数値を読み取れませんでした。「熱量 200kcal」「脂質 5g」のように項目名と単位を含めて貼り付けるか、下の欄に入力してください。");
    return;
  }

  notice(formError);
  form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  for (const [key, field] of values) field.value = label.values[key] ?? "";
  if (label.basis) unit.value = label.basis.unit;
  basis.value = label.basis?.quantity ?? "";
  consumed.value = "";
  updateUnit();

  const instructions = label.basis
    ? "表示と照らし合わせて、食べた量を入力してください。"
    : "表示と照らし合わせて、単位と基準量、食べた量を入力してください。";
  const ambiguous = label.ambiguous ? " 範囲や複数の値がある項目は空欄にしました。" : "";
  notice(pasteStatus, `${count}項目を読み取りました。${instructions}${ambiguous}`);
});

unit.addEventListener("change", () => {
  basis.value = "";
  consumed.value = "";
  updateUnit();
});

form.addEventListener("input", ({ target }) => {
  if (target === source) return;
  target.removeAttribute("aria-invalid");
  notice(formError);
  if (copyText) clearOutput();
});

form.addEventListener("reset", () => {
  clearOutput();
  notice(pasteStatus);
  notice(formError);
  form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  setTimeout(updateUnit, 0);
});

form.addEventListener("submit", event => {
  event.preventDefault();
  clearOutput();
  notice(formError);
  const reference = parseNumber(basis.value);
  const eaten = parseNumber(consumed.value);
  if (!(reference > 0)) return error("表示の基準量に0より大きい数を入力してください。", basis);
  if (eaten === null) return error("食べた量に0以上の数を入力してください。", consumed);

  const label = {};
  for (const nutrient of nutrients) {
    const field = values.get(nutrient.key);
    if (!field.value.trim()) continue;
    const value = parseNumber(field.value);
    if (value === null) return error(`${nutrient.label}に0以上の数を入力してください。`, field);
    label[nutrient.key] = value;
  }
  if (!Object.keys(label).length) return error("栄養成分を1項目以上入力してください。", values.get("energy"));

  const scaled = scaleLabel(label, reference, eaten);
  if (!scaled) return error("換算できる数値の範囲を超えています。量と単位を確認してください。", consumed);

  const amountText = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 8 }).format(eaten);
  resultContext.textContent = unit.value === "serving"
    ? `${amountText}単位分`
    : `${amountText} ${units[unit.value].label}を食べた分`;
  const lines = [resultContext.textContent];
  for (const { key, label: name, unit: measure, digits } of nutrients) {
    const value = scaled[key];
    if (value == null) continue;
    const minimum = 10 ** -digits;
    const display = value > 0 && value < minimum ? `<${minimum}` : formatters[key].format(value);
    byId(`${key}-result`).value = display;
    lines.push(`${name} ${display} ${measure}`);
  }
  copyText = lines.join("\n");
  copyButton.hidden = false;
  results.focus();
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(copyText);
    notice(copyStatus, "結果をコピーしました。");
  } catch {
    notice(copyStatus, "コピーできませんでした。表示された結果を選択してコピーできます。");
  }
});

updateUnit();
