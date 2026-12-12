import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentPermission, hasPermission } from "@/lib/auth";
import { runAsUserTenant } from "@/lib/tenant-context";
import { SALES_SUPPORT, contractPrice, emptyTerms, monthlyContractSchema } from "@/lib/sales-support-pricing";

const input = z.object({
  tenantId: z.string().uuid(),
  monthlyContract: monthlyContractSchema.nullable(),
  amount: z.number().int().min(0).max(2147483647).nullable(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasPermission(await getCurrentPermission(), "user")) {
    return NextResponse.json({ error: "編集権限がありません" }, { status: 403 });
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "契約条件を確認してください" }, { status: 400 });
  const { id } = await params;
  const { tenantId, monthlyContract, amount } = parsed.data;
  const result = await runAsUserTenant(tenantId, async (ctx) => {
    if (ctx.code !== "reagey") return NextResponse.json({ error: "対象の会社ではありません" }, { status: 403 });
    const price = monthlyContract ? contractPrice(monthlyContract) : { ...emptyTerms, amount };
    const changed = await prisma.dealProduct.updateMany({
      where: { id, productName: SALES_SUPPORT, deal: { deletedAt: null, company: { deletedAt: null } } },
      data: price,
    });
    return changed.count === 1 ? NextResponse.json({ price }) :
      NextResponse.json({ error: "営業支援の商材が見つかりません" }, { status: 404 });
  }, { requireWrite: true });
  return result ?? NextResponse.json({ error: "編集権限がありません" }, { status: 403 });
}
