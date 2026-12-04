// Prints every entry in lib/site-links.ts with what visitors see: live,
// disabled (greyed button) or hidden. It reads .env.local when present, so
// it shows your local state; production uses the env set where it is deployed.
//
// Usage: npm run links

import { LINKS, linkState } from "../lib/site-links.ts";

const rows = Object.entries(LINKS).map(([key, link]) => ({
  link: key,
  state: linkState(link),
  href: link.href ?? "",
  note: link.enabled === false ? `switched off. ${link.note ?? ""}`.trim() : (link.note ?? ""),
}));

console.table(rows);

const counts = rows.reduce((acc, row) => ({ ...acc, [row.state]: (acc[row.state] ?? 0) + 1 }), {});
console.log(Object.entries(counts).map(([state, count]) => `${count} ${state}`).join(", "));
