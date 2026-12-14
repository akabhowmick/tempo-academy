// Print the failure messages from qa-report/results.json, grouped by message so a repeated cause appears once.
// Usage: node qa/errors.mjs <title-prefix> [maxGroups]
import { readFileSync } from "node:fs";
const prefix = process.argv[2] ?? "";
const max = Number(process.argv[3] ?? 12);
const j = JSON.parse(readFileSync("qa-report/results.json", "utf8"));
const groups = new Map();
(function walk(s) {
  for (const sp of s.specs ?? []) for (const t of sp.tests) {
    if (process.env.ONLY_PROJECT && t.projectName !== process.env.ONLY_PROJECT) continue;
    const r = t.results[0];
    if (!sp.title.startsWith(prefix) || r.status === "passed" || r.status === "skipped") continue;
    const msg = (r.error?.message ?? r.status).replace(/\u001b\[[0-9;]*m/g, "");
    for (const line of msg.split("\n")) {
      const l = line.trim();
      if (!l || /^(expect|Expected|Received|Error:|at |\d+ \||>|\|)/.test(l) || /^[|\s^]+$/.test(l)) continue;
      const key = l.replace(/\d+(\.\d+)?/g, "N").slice(0, 170);
      const g = groups.get(key) ?? { n: 0, ex: l.slice(0, 220), titles: new Set() };
      g.n++; g.titles.add(sp.title);
      groups.set(key, g);
    }
  }
  for (const c of s.suites ?? []) walk(c);
})(j);
for (const [, g] of [...groups].sort((a, b) => b[1].n - a[1].n).slice(0, max)) console.log(`${String(g.n).padStart(4)} x${g.titles.size}  ${g.ex}   e.g. ${[...g.titles][0]}`);
