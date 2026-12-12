import assert from "node:assert/strict";
import { test } from "node:test";
import { revenueEntries } from "./revenue-recognition";
import { contractPrice, monthlyContractSchema } from "./sales-support-pricing";

const booked = new Date("2026-08-31T00:00:00Z");
const source = { id: "support", productName: "営業支援", amount: 600000 };
const terms = { monthlyFee: 200000, contractMonths: 6, contractStartMonth: 202609 };

test("営業支援は受注翌月から指定期間の6か月に月額を計上し、初期費用を含めない", () => {
  const price = contractPrice(monthlyContractSchema.parse(terms));
  const entries = revenueEntries({ ...source, ...price }, booked);
  assert.equal(price.amount, 1200000);
  assert.deepEqual(entries.map(e => e.yearMonth), [202609, 202610, 202611, 202612, 202701, 202702]);
  assert.ok(entries.every(e => e.amount === 200000 && e.kind === "recurring" && !e.includesInitialFee));
});

test("固定額の営業支援とSNSの既存の初期費用・月額計算を維持する", () => {
  assert.deepEqual(revenueEntries(source, booked).map(e => [e.yearMonth, e.amount]), [[202608, 600000]]);
  const sns = revenueEntries({ ...source, productName: "SNS", amount: 1300000 }, booked);
  assert.equal(sns.length, 6);
  assert.deepEqual(sns.map(e => e.amount), [300000, 200000, 200000, 200000, 200000, 200000]);
  assert.ok(sns[0].includesInitialFee);
});

test("無効な開始月・契約月数や保存上限を超える総額を弾く", () => {
  for (const invalid of [{ contractStartMonth: 202613 }, { contractStartMonth: 202600 },
    { contractMonths: 0 }, { monthlyFee: -1 }, { monthlyFee: 1000000000 }, { contractStartMonth: 999912 }]) {
    assert.equal(monthlyContractSchema.safeParse({ ...terms, ...invalid }).success, false);
  }
});
