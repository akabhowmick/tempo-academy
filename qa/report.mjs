// `npm run qa:report`: a results table for the last `npm run qa` run, plus triage of axe's "needs review" (incomplete) items.
import { readFileSync, existsSync } from "node:fs";
const j = JSON.parse(readFileSync("qa-report/results.json", "utf8"));
const rows = new Map();
(function walk(s) {
  for (const sp of s.specs ?? []) for (const t of sp.tests) {
    const r = t.results.at(-1);
    const group = sp.file.replace(/^.*\//, "").replace(".spec.mjs", "");
    const key = `${group} [${t.projectName}]`;
    const row = rows.get(key) ?? { passed: 0, failed: 0, skipped: 0, ms: 0 };
    row[r.status === "passed" ? "passed" : r.status === "skipped" ? "skipped" : "failed"]++;
    row.ms += r.duration;
    rows.set(key, row);
  }
  for (const c of s.suites ?? []) walk(c);
})(j);
console.log("spec [browser]".padEnd(26), "passed failed skipped");
for (const [k, r] of [...rows].sort()) console.log(k.padEnd(26), String(r.passed).padStart(6), String(r.failed).padStart(6), String(r.skipped).padStart(7));

if (existsSync("qa-report/axe-incomplete.ndjson")) {
  const inc = readFileSync("qa-report/axe-incomplete.ndjson", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const groups = new Map();
  for (const i of inc) for (const n of i.nodes.length ? i.nodes : [{ target: "(page)", why: "" }]) {
    const overPhoto = /\.hero|site-header|hero-/.test(n.target);
    const triage = i.rule === "color-contrast" && overPhoto
      ? "COVERED: text over the hero photo. axe cannot compute a colour for a photo; scripts/contrast-pixels.mjs measures the rendered pixels (npm run check:contrast)."
      : i.rule === "color-contrast" && /bgOverlap|overlap/i.test(n.why)
        ? "REVIEW: element overlap prevents axe from reading the background; check on screen."
        : "NEEDS HUMAN REVIEW";
    const key = `${i.rule} | ${triage}`;
    const g = groups.get(key) ?? { n: 0, targets: new Set(), why: n.why };
    g.n++; g.targets.add(n.target.slice(0, 60));
    groups.set(key, g);
  }
  console.log(`\naxe "needs review" items: ${inc.length} results`);
  for (const [k, g] of [...groups].sort((a, b) => b[1].n - a[1].n)) console.log(`  ${String(g.n).padStart(5)}  ${k}\n         e.g. ${[...g.targets].slice(0, 3).join("; ")}  (${g.why.slice(0, 90)})`);
}
