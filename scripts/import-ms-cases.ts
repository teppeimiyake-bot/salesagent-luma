/** One-time cutover. Read-only against Notion. Defaults to a dry run. */
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { caseFields, officeName } from "../src/lib/ms-cases";

const source =
  process.env.NOTION_MS_CASES_DATA_SOURCE_ID ||
  "5d565e0b-8859-4f92-b389-69c2f30c2f36";
const text = z
  .array(z.object({ plain_text: z.string() }))
  .transform((parts) => parts.map((part) => part.plain_text).join(""));
const date = z
  .object({
    date: z.object({ start: z.string().date(), end: z.null() }).nullable(),
  })
  .transform((p) => p.date?.start ?? null);
const num = z
  .object({ number: z.number().nullable() })
  .transform((p) => p.number);
const check = z.object({ checkbox: z.boolean() }).transform((p) => p.checkbox);
const pageSchema = z.object({
  id: z.string().uuid(),
  created_time: z.string().datetime(),
  properties: z.object({
    ID: z.object({
      unique_id: z.object({ prefix: z.literal("MS-CASE"), number: z.number() }),
    }),
    案件種類: z.object({ title: text }),
    事業所: z.object({ select: z.object({ name: z.string() }).nullable() }),
    依頼日: date,
    納品日: date,
    件数: num,
    送付実績数: num,
    納品: check,
    請求書チェック: check,
    リストURL: z.object({ url: z.string().nullable() }),
    備考欄: z.object({ rich_text: text }),
  }),
});
async function readNotion(query?: {
  page_size: number;
  start_cursor?: string;
}) {
  const key = process.env.NOTION_MS_CASES_API_KEY || process.env.NOTION_API_KEY;
  if (!key) throw new Error("Notion取り込み用の接続キーが必要です。");
  const response = await fetch(
    "https://api.notion.com/v1/data_sources/" +
      source +
      (query ? "/query" : ""),
    {
      method: query ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + key,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json",
      },
      body: query ? JSON.stringify(query) : undefined,
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok) throw new Error("Notion読み取りエラー " + response.status);
  return response.json();
}

async function main() {
  const metadata = z
    .object({
      properties: z.object({
        事業所: z.object({
          select: z.object({
            options: z.array(z.object({ name: officeName })),
          }),
        }),
      }),
    })
    .parse(await readNotion());
  const offices = new Set(
    metadata.properties.事業所.select.options.map((o) => o.name),
  );
  const rows: (Prisma.MsOutreachCaseCreateManyInput & { id: string })[] = [];
  const seenIds = new Set<string>(),
    seenNumbers = new Set<number>();
  let cursor: string | undefined;
  do {
    const response = z
      .object({
        results: z.array(pageSchema),
        next_cursor: z.string().nullable(),
      })
      .parse(await readNotion({ page_size: 100, start_cursor: cursor }));
    for (const page of response.results) {
      const p = page.properties;
      const values = caseFields.parse({
        number: p.ID.unique_id.number,
        kind: p.案件種類.title,
        office: p.事業所.select?.name ?? null,
        requested: p.依頼日,
        delivery: p.納品日,
        quantity: p.件数,
        sent: p.送付実績数,
        sheet: p.リストURL.url,
        delivered: p.納品,
        invoiced: p.請求書チェック,
        notes: p.備考欄.rich_text,
      });
      if (seenIds.has(page.id) || seenNumbers.has(values.number))
        throw new Error("取り込み元の案件番号またはIDが重複しています。");
      seenIds.add(page.id);
      seenNumbers.add(values.number);
      if (values.office) offices.add(values.office);
      rows.push({
        ...values,
        id: page.id,
        createdAt: new Date(page.created_time),
        requested: values.requested ? new Date(values.requested) : null,
        delivery: values.delivery ? new Date(values.delivery) : null,
      });
    }
    cursor = response.next_cursor ?? undefined;
  } while (cursor);
  console.log(
    "読み取り完了　案件 " + rows.length + "件 / 事業所 " + offices.size + "件",
  );
  if (!process.argv.includes("--apply")) return;
  if (!rows.length) throw new Error("取り込み元が空です。");
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const { id: tenantId } = await db.tenant.findUniqueOrThrow({
      where: { code: "luma" },
      select: { id: true },
    });
    const added = await db.$transaction(async (tx) => {
      await tx.msCaseOffice.createMany({
        data: [...offices].map((name) => ({ tenantId, name })),
        skipDuplicates: true,
      });
      const existing = new Set(
        (
          await tx.msOutreachCase.findMany({
            where: { tenantId },
            select: { id: true },
          })
        ).map((r) => r.id),
      );
      const pending = rows.filter((row) => !existing.has(row.id));
      return pending.length
        ? (
            await tx.msOutreachCase.createMany({
              data: pending.map((row) => ({ ...row, tenantId })),
            })
          ).count
        : 0;
    });
    console.log(
      "取り込み完了　新規 " +
        added +
        "件 / 取り込み済み " +
        (rows.length - added) +
        "件",
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "取り込み失敗");
  process.exitCode = 1;
});
