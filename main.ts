// Fastest Nested JSON Flattener to Dotted CSV — make.fun entry.
// Contract: read the only file in /input, write /output/<id>.out.
// Flatten nested plain objects with "." keys; arrays stay compact JSON;
// null/missing are empty cells; columns sorted by JS default string
// order (UTF-16 code units); CSV quotes only on comma/quote/LF/CR,
// quotes doubled, LF after every line including the last.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const inDir = "/input";
const name = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + "/" + name, "utf8"));

const colSet = new Set();
const flatRows = new Array(rows.length);

// Revised after first draft: explicit stack instead of recursion, and
// each row kept as [column, text] pairs so __proto__/constructor keys
// and dotted keys colliding with nested paths are handled exactly.
for (let r = 0; r < rows.length; r++) {
  const pairs = [];
  const stack = [[rows[r], ""]];
  while (stack.length) {
    const [obj, prefix] = stack.pop();
    for (const k in obj) {
      const v = obj[k];
      const col = prefix ? prefix + "." + k : k;
      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
        stack.push([v, col]);
      } else {
        colSet.add(col);
        pairs.push(col, v === null ? "" : typeof v === "string" ? v
          : Array.isArray(v) ? JSON.stringify(v) : String(v));
      }
    }
  }
  flatRows[r] = pairs;
}

const cols = [...colSet].sort();
const index = new Map();
for (let i = 0; i < cols.length; i++) index.set(cols[i], i);

const NEEDS_QUOTE = /[",\n\r]/;
function field(s) {
  return NEEDS_QUOTE.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

const out = [cols.map(field).join(",")];
const cells = new Array(cols.length);
for (const pairs of flatRows) {
  cells.fill("");
  // Revised after timing the practice case: quote each cell as it is
  // placed, so the row needs no second map pass over every column.
  for (let i = 0; i < pairs.length; i += 2) cells[index.get(pairs[i])] = field(pairs[i + 1]);
  out.push(cells.join(","));
}
mkdirSync("/output", { recursive: true });
const outName = name.replace(/\.in$/, ".out");
writeFileSync("/output/" + outName, out.join("\n") + "\n");
