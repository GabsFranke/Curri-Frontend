// Checks every locale's message files against the English ones: the same keys and array lengths, each
// message valid ICU, with the same placeholders, tags and plural or select branches as the English, and
// no em dash. Usage: node scripts/check-messages.mjs [locale ...] (default: every folder in messages/).
import fs from "node:fs";
import path from "node:path";
import { parse, TYPE } from "@formatjs/icu-messageformat-parser";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "messages");
const SOURCE = "en";
const EM_DASH = String.fromCharCode(0x2014);

const locales = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(ROOT).filter((name) => name !== SOURCE && fs.statSync(path.join(ROOT, name)).isDirectory());
const files = fs.readdirSync(path.join(ROOT, SOURCE)).filter((name) => name.endsWith(".json"));

/** Placeholders, tags and plural/select branches of a parsed message, as a sorted signature. */
function shape(elements, out = new Set()) {
  for (const el of elements) {
    if (el.type === TYPE.argument || el.type === TYPE.number || el.type === TYPE.date || el.type === TYPE.time) {
      out.add(`arg:${el.value}`);
    } else if (el.type === TYPE.plural || el.type === TYPE.select) {
      out.add(`${el.type === TYPE.plural ? "plural" : "select"}:${el.value}`);
      for (const [key, option] of Object.entries(el.options)) {
        // A plural's categories differ between languages (one, few, many); its `other` must be there.
        if (el.type === TYPE.select || key === "other" || key.startsWith("=")) out.add(`option:${el.value}:${key}`);
        shape(option.value, out);
      }
    } else if (el.type === TYPE.tag) {
      out.add(`tag:${el.value}`);
      shape(el.children, out);
    }
  }
  return out;
}

const problems = [];
const walk = (en, other, where) => {
  if (typeof en === "string") {
    if (typeof other !== "string") return problems.push(`${where}: missing or not a string`);
    if (other.includes(EM_DASH)) problems.push(`${where}: em dash`);
    let a;
    let b;
    try {
      a = shape(parse(en, { ignoreTag: false }));
    } catch {
      // Not ICU: text read with t.raw, such as the home page scene's `{key:text}` keyword marks.
      // The translation keeps the same marks.
      const marks = (text) => [...text.matchAll(/\{([A-Za-z0-9_]+):/g)].map((m) => m[1]).sort().join(",");
      if (marks(en) !== marks(other)) problems.push(`${where}: raw marks differ (${marks(en)} vs ${marks(other)})`);
      return;
    }
    try {
      b = shape(parse(other, { ignoreTag: false }));
    } catch (error) {
      return problems.push(`${where}: does not parse (${error.message})`);
    }
    // A language may need a plural or select where English has a plain placeholder ("{count}m ago" vs
    // "hace {count, plural, one {# mes} other {# meses}}"): that variable counts as present either way.
    const usesVar = (set, name) => set.has(`arg:${name}`) || set.has(`plural:${name}`) || set.has(`select:${name}`);
    const missing = [...a].filter((x) => !b.has(x) && !(x.startsWith("arg:") && usesVar(b, x.slice(4))));
    const extra = [...b].filter(
      (x) =>
        !a.has(x) &&
        !x.startsWith("option:") &&
        !(/^(arg|plural|select):/.test(x) && usesVar(a, x.slice(x.indexOf(":") + 1))),
    );
    if (missing.length || extra.length) problems.push(`${where}: missing [${missing.join(", ")}] extra [${extra.join(", ")}]`);
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(other) || other.length !== en.length) return problems.push(`${where}: array length differs`);
    en.forEach((item, i) => walk(item, other[i], `${where}[${i}]`));
    return;
  }
  if (en && typeof en === "object") {
    if (!other || typeof other !== "object") return problems.push(`${where}: missing`);
    for (const key of Object.keys(en)) walk(en[key], other[key], `${where}.${key}`);
    for (const key of Object.keys(other)) if (!(key in en)) problems.push(`${where}.${key}: not in English`);
  }
};

for (const locale of locales) {
  for (const file of files) {
    const target = path.join(ROOT, locale, file);
    if (!fs.existsSync(target)) {
      problems.push(`${locale}/${file}: file missing`);
      continue;
    }
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, SOURCE, file), "utf8"));
    let other;
    try {
      other = JSON.parse(fs.readFileSync(target, "utf8"));
    } catch (error) {
      problems.push(`${locale}/${file}: invalid JSON (${error.message})`);
      continue;
    }
    walk(en, other, `${locale}/${file.replace(/\.json$/, "")}`);
  }
}

if (problems.length) {
  console.log(problems.join("\n"));
  console.log(`\n${problems.length} problem(s) in ${locales.join(", ")}`);
  process.exit(1);
}
console.log(`OK: ${locales.join(", ")} match the English in ${files.length} files`);
