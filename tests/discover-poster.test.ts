import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../app/components/discover-poster.tsx", import.meta.url), "utf8");
const match = source.match(/export function formatAiringProgress\(([^)]*)\): string \{([\s\S]*?)\n\}/);
assert.ok(match);
const args = match[1].replaceAll(/:\s*(?:string|number)\s*\|\s*null/g, "");
const formatAiringProgress = Function("statusLabels", `return function(${args}) {${match[2]}}`)({
  RELEASING: "กำลังฉาย", FINISHED: "จบแล้ว", NOT_YET_RELEASED: "ยังไม่ฉาย",
  HIATUS: "พักการฉาย", CANCELLED: "ยกเลิกแล้ว",
}) as (status: string | null, total: number | null, next: number | null) => string;

test("formatAiringProgress uses next episode as next-to-air", () => {
  assert.equal(formatAiringProgress("RELEASING", 12, 12), "กำลังฉาย · ออกแล้ว 11/12 ตอน");
  assert.equal(formatAiringProgress("RELEASING", 12, null), "กำลังฉาย");
});

test("formatAiringProgress formats terminal and non-airing statuses without guessing", () => {
  assert.equal(formatAiringProgress("FINISHED", 12, null), "จบแล้ว · 12/12 ตอน");
  assert.equal(formatAiringProgress("NOT_YET_RELEASED", 12, null), "ยังไม่ฉาย");
  assert.equal(formatAiringProgress("HIATUS", null, null), "พักการฉาย");
  assert.equal(formatAiringProgress("CANCELLED", 12, null), "ยกเลิกแล้ว");
});
