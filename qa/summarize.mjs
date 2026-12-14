// Summarise qa-report/results.json: group violations by kind and selector so they can be fixed by cause, not by page.
import { readFileSync } from "node:fs";
const j = JSON.parse(readFileSync("qa-report/results.json", "utf8"));
const groups = new Map();
let tests = 0, failed = 0;
(function walk(s) {
  for (const sp of s.specs ?? []) for (const t of sp.tests) for (const r of t.results) {
    if (process.env.ONLY_PROJECT && t.projectName !== process.env.ONLY_PROJECT) continue;
    tests++;
    if (r.status === "passed" || r.status === "skipped") continue;
    failed++;
    const msg = (r.error?.message ?? "").replace(/\u001b\[[0-9;]*m/g, "");
    for (const line of msg.split("\n")) {
      const m = line.match(/^\s*\[([^\]]+)\] (\w+): (.*)$/);
      if (!m) continue;
      const key = `${m[2]}: ${m[3].replace(/\d+(\.\d+)?/g, "N").slice(0, 110)}`;
      const g = groups.get(key) ?? { n: 0, tests: new Set(), widths: new Set() };
      g.n++; g.tests.add(sp.title); g.widths.add(m[1]);
      groups.set(key, g);
    }
    if (!/\[\d/.test(msg)) console.log("OTHER FAIL:", sp.title, msg.split("\n").slice(0, 3).join(" | "));
  }
  for (const c of s.suites ?? []) walk(c);
})(j);
console.log(`${tests} results, ${failed} failed\n`);
for (const [k, g] of [...groups].sort((a, b) => b[1].n - a[1].n).slice(0, Number(process.argv[2] ?? 60))) console.log(`${String(g.n).padStart(5)}  x${g.tests.size} tests  widths ${[...g.widths].slice(0, 6).join(",")}  ${k}`);
