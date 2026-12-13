import { z } from "zod";

export const caseNumber = z
  .number()
  .int()
  .min(1, "案件番号は1以上で入力してください。")
  .max(2147483647, "案件番号が大きすぎます。");
export const normalizeOffice = (name: string) =>
  name
    .trim()
    .replace(/(?:\s*様)+$/u, "")
    .trim();
export const officeName = z
  .string()
  .transform(normalizeOffice)
  .pipe(
    z
      .string()
      .min(1, "事業所名を入力してください。")
      .max(100, "事業所名は100文字以内です。"),
  );
const day = z.string().date("日付を確認してください。").nullable();
const count = z.number().int().min(0).max(2147483647).nullable();

export const caseFields = z
  .object({
    number: caseNumber,
    kind: z
      .string()
      .trim()
      .min(1, "案件種類を選択または入力してください。")
      .max(2000),
    office: officeName.nullable(),
    requested: day,
    delivery: day,
    quantity: count,
    sent: count,
    sheet: z
      .string()
      .url("シートURLを確認してください。")
      .max(2000)
      .regex(/^https?:\/\//i, "http または https のURLを入力してください。")
      .nullable(),
    delivered: z.boolean(),
    invoiced: z.boolean(),
    notes: z.string().max(2000, "備考は2000文字以内で入力してください。"),
  })
  .strict();

export const caseTarget = z.object({
  id: z.string().uuid(),
  version: z.number().int().positive(),
});
export type CaseFields = z.infer<typeof caseFields>;
export type MsCase = CaseFields & z.infer<typeof caseTarget>;
export const formatCaseNumber = (n: number) => "MS-CASE-" + n;
export const todayInJapan = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(
    new Date(),
  );
export const caseFilters = z.object({
  number: z
    .string()
    .trim()
    .regex(
      /^(?:(?:MS-CASE-)?\d{1,10})?$/i,
      "案件番号は MS-CASE-638 または 638 の形式で入力してください。",
    )
    .refine(
      (s) =>
        !s || caseNumber.safeParse(Number(s.replace(/^MS-CASE-/i, ""))).success,
      "案件番号を確認してください。",
    )
    .default(""),
  office: z.string().max(100).default(""),
  month: z
    .string()
    .regex(/^(?:[1-9]\d{3}-(?:0[1-9]|1[0-2]))?$/, "納品月を確認してください。")
    .default(""),
  status: z.enum(["", "open", "delivered", "unchecked", "checked"]).default(""),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
export type CaseFilters = z.infer<typeof caseFilters>;
