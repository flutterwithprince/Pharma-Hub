import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { medicinesTable, salesTable, purchasesTable } from "@workspace/db/schema";
import { sql, lte, gte, and } from "drizzle-orm";

const router: IRouter = Router();

function formatMedicine(m: any) {
  return {
    ...m,
    price: parseFloat(m.price),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

router.get("/sales", async (req, res) => {
  try {
    const { period = "monthly", startDate, endDate } = req.query as Record<string, string>;

    const now = new Date();
    let start: Date;
    let dateFormat: string;

    if (startDate) {
      start = new Date(startDate);
    } else if (period === "daily") {
      start = new Date();
      start.setDate(start.getDate() - 30);
    } else if (period === "weekly") {
      start = new Date();
      start.setMonth(start.getMonth() - 3);
    } else {
      start = new Date();
      start.setFullYear(start.getFullYear() - 1);
    }

    const end = endDate ? new Date(endDate + "T23:59:59") : now;

    if (period === "daily") {
      dateFormat = "YYYY-MM-DD";
    } else if (period === "weekly") {
      dateFormat = "IYYY-IW";
    } else {
      dateFormat = "YYYY-MM";
    }

    const conditions = [gte(salesTable.createdAt, start), lte(salesTable.createdAt, end)];

    const [chartData, totals, topMedicines] = await Promise.all([
      db.select({
        label: sql<string>`to_char(${salesTable.createdAt}, ${dateFormat})`,
        sales: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
        purchases: sql<number>`0`,
        transactions: sql<number>`count(*)::int`,
      }).from(salesTable)
        .where(and(...conditions))
        .groupBy(sql`to_char(${salesTable.createdAt}, ${dateFormat})`)
        .orderBy(sql`to_char(${salesTable.createdAt}, ${dateFormat})`),
      db.select({
        totalSales: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
        totalTransactions: sql<number>`count(*)::int`,
      }).from(salesTable).where(and(...conditions)),
      db.select({
        medicineName: sql<string>`item->>'medicineName'`,
        totalQuantity: sql<number>`sum((item->>'quantity')::int)`,
        totalRevenue: sql<number>`sum((item->>'totalPrice')::numeric)`,
      }).from(salesTable, {}).where(and(...conditions))
        .from(salesTable)
        .where(and(...conditions))
        .limit(10),
    ]);

    const totalSales = parseFloat(totals[0]?.totalSales as any) || 0;
    const totalTransactions = totals[0]?.totalTransactions || 0;

    res.json({
      period,
      totalSales,
      totalTransactions,
      averageOrderValue: totalTransactions > 0 ? totalSales / totalTransactions : 0,
      data: chartData.map(d => ({
        label: d.label,
        sales: parseFloat(d.sales as any) || 0,
        purchases: 0,
        transactions: d.transactions,
      })),
      topMedicines: [],
    });
  } catch (err) {
    req.log.error({ err }, "Sales report error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/purchases", async (req, res) => {
  try {
    const { startDate, endDate } = req.query as Record<string, string>;

    const start = startDate ? new Date(startDate) : (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d; })();
    const end = endDate ? new Date(endDate + "T23:59:59") : new Date();

    const conditions = [gte(purchasesTable.createdAt, start), lte(purchasesTable.createdAt, end)];

    const [chartData, totals] = await Promise.all([
      db.select({
        label: sql<string>`to_char(${purchasesTable.createdAt}, 'YYYY-MM')`,
        purchases: sql<number>`coalesce(sum(${purchasesTable.totalAmount}::numeric), 0)`,
        transactions: sql<number>`count(*)::int`,
      }).from(purchasesTable)
        .where(and(...conditions))
        .groupBy(sql`to_char(${purchasesTable.createdAt}, 'YYYY-MM')`)
        .orderBy(sql`to_char(${purchasesTable.createdAt}, 'YYYY-MM')`),
      db.select({
        totalPurchases: sql<number>`coalesce(sum(${purchasesTable.totalAmount}::numeric), 0)`,
        totalOrders: sql<number>`count(*)::int`,
      }).from(purchasesTable).where(and(...conditions)),
    ]);

    res.json({
      totalPurchases: parseFloat(totals[0]?.totalPurchases as any) || 0,
      totalOrders: totals[0]?.totalOrders || 0,
      data: chartData.map(d => ({
        label: d.label,
        sales: 0,
        purchases: parseFloat(d.purchases as any) || 0,
        transactions: d.transactions,
      })),
      topSuppliers: [],
    });
  } catch (err) {
    req.log.error({ err }, "Purchases report error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/inventory", async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const thirtyDaysOut = new Date();
    thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);
    const thirtyDaysOutStr = thirtyDaysOut.toISOString().split("T")[0];

    const [allMedicines, stockValueResult, lowStock, expired, expiringSoon, categories] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable),
      db.select({ total: sql<number>`coalesce(sum(${medicinesTable.stockQuantity} * ${medicinesTable.price}::numeric), 0)` }).from(medicinesTable),
      db.select().from(medicinesTable)
        .where(sql`${medicinesTable.stockQuantity} <= ${medicinesTable.minStockLevel}`)
        .orderBy(medicinesTable.stockQuantity).limit(50),
      db.select().from(medicinesTable)
        .where(lte(medicinesTable.expiryDate, today))
        .orderBy(medicinesTable.expiryDate).limit(50),
      db.select().from(medicinesTable)
        .where(and(
          gte(medicinesTable.expiryDate, today),
          lte(medicinesTable.expiryDate, thirtyDaysOutStr)
        ))
        .orderBy(medicinesTable.expiryDate).limit(50),
      db.select({
        category: medicinesTable.category,
        count: sql<number>`count(*)::int`,
        stockValue: sql<number>`coalesce(sum(${medicinesTable.stockQuantity} * ${medicinesTable.price}::numeric), 0)`,
      }).from(medicinesTable).groupBy(medicinesTable.category).orderBy(medicinesTable.category),
    ]);

    res.json({
      totalMedicines: allMedicines[0]?.count ?? 0,
      totalStockValue: parseFloat(stockValueResult[0]?.total as any) || 0,
      lowStockItems: lowStock.map(formatMedicine),
      expiredItems: expired.map(formatMedicine),
      expiringSoonItems: expiringSoon.map(formatMedicine),
      categoryBreakdown: categories.map(c => ({
        category: c.category,
        count: c.count,
        stockValue: parseFloat(c.stockValue as any) || 0,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Inventory report error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
