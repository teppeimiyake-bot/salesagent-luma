import { z } from "zod";

export const SALES_SUPPORT = "営業支援";
export const monthlyContractSchema = z.object({
  monthlyFee: z.number().int().min(0).max(2147483647),
  contractMonths: z.number().int().positive().max(2147483647),
  contractStartMonth: z.number().int().min(100001).max(999912).refine(
    (ym) => ym % 100 >= 1 && ym % 100 <= 12, "売上開始月が無効です",
  ),
}).refine((v) => v.monthlyFee * v.contractMonths <= 2147483647, "契約総額が上限を超えています")
  .refine((v) => Math.floor(v.contractStartMonth / 100) * 12 + v.contractStartMonth % 100 - 1 + v.contractMonths <= 120000,
    "契約終了月は9999年12月までで指定してください");

export type MonthlyContract = z.infer<typeof monthlyContractSchema>;
export type SalesPrice = { amount: number | null; monthlyFee: number | null; contractMonths: number | null; contractStartMonth: number | null };
export const emptyTerms = { monthlyFee: null, contractMonths: null, contractStartMonth: null };

export function contractPrice(contract: MonthlyContract): SalesPrice {
  return { ...contract, amount: contract.monthlyFee * contract.contractMonths };
}
