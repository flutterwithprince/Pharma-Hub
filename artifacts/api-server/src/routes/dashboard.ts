import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { medicinesTable, salesTable, purchasesTable } from "@workspace/db/schema";
import { sql, lte, gte, and, desc } from "drizzle-orm";

const router: IRouter = Router();

function formatMedicine(m: any) {
  return {
    ...m,
    price: parseFloat(m.price),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function formatSale(sale: any) {
  return {
    ...sale,
    subtotal: parseFloat(sale.subtotal),
    discount: parseFloat(sale.discount),
    tax: parseFloat(sale.tax),
    totalAmount: parseFloat(sale.totalAmount),
    items: typeof sale.items === "string" ? JSON.parse(sale.items) : sale.items,
    createdAt: sale.createdAt instanceof Date ? sale.createdAt.toISOString() : sale.createdAt,
  };
}

router.get("/stats", async (req, res) => {
  try {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const thirtyDaysOut = new Date();
    thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);
    const thirtyDaysOutStr = thirtyDaysOut.toISOString().split("T")[0];

    const [
      totalMedicinesResult,
      lowStockResult,
      expiredResult,
      expiringSoonResult,
      salesTodayResult,
      salesMonthResult,
      purchasesMonthResult,
      totalRevenueResult,
      totalTransactionsResult,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable),
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable)
        .where(sql`${medicinesTable.stockQuantity} <= ${medicinesTable.minStockLevel}`),
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable)
        .where(lte(medicinesTable.expiryDate, todayStr)),
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable)
        .where(and(
          gte(medicinesTable.expiryDate, todayStr),
          lte(medicinesTable.expiryDate, thirtyDaysOutStr)
        )),
      db.select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` }).from(salesTable)
        .where(gte(salesTable.createdAt, new Date(todayStr))),
      db.select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` }).from(salesTable)
        .where(gte(salesTable.createdAt, monthStart)),
      db.select({ total: sql<number>`coalesce(sum(${purchasesTable.totalAmount}::numeric), 0)` }).from(purchasesTable)
        .where(gte(purchasesTable.createdAt, monthStart)),
      db.select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` }).from(salesTable),
      db.select({ count: sql<number>`count(*)::int` }).from(salesTable),
    ]);

    res.json({
      totalMedicines: totalMedicinesResult[0]?.count ?? 0,
      lowStockCount: lowStockResult[0]?.count ?? 0,
      expiredCount: expiredResult[0]?.count ?? 0,
      expiringSoonCount: expiringSoonResult[0]?.count ?? 0,
      totalSalesToday: parseFloat(salesTodayResult[0]?.total as any) || 0,
      totalSalesThisMonth: parseFloat(salesMonthResult[0]?.total as any) || 0,
      totalPurchasesThisMonth: parseFloat(purchasesMonthResult[0]?.total as any) || 0,
      totalRevenue: parseFloat(totalRevenueResult[0]?.total as any) || 0,
      totalTransactions: totalTransactionsResult[0]?.count ?? 0,
    });
  } catch (err) {
    req.log.error({ err }, "Dashboard stats error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/sales-chart", async (req, res) => {
  try {
    const { period = "monthly" } = req.query as Record<string, string>;

    let dateFormat: string;
    let startDate: Date;

    if (period === "daily") {
      dateFormat = "YYYY-MM-DD";
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
    } else if (period === "weekly") {
      dateFormat = "IYYY-IW";
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 3);
    } else {
      dateFormat = "YYYY-MM";
      startDate = new Date();
      startDate.setFullYear(startDate.getFullYear() - 1);
    }

    // Use sql.raw so PostgreSQL gets a literal format string (not a parameter)
    const fmtSql = sql.raw(`'${dateFormat}'`);

    const [salesData, purchasesData] = await Promise.all([
      db.select({
        label: sql<string>`to_char(${salesTable.createdAt}, ${fmtSql})`,
        sales: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
        transactions: sql<number>`count(*)::int`,
      }).from(salesTable)
        .where(gte(salesTable.createdAt, startDate))
        .groupBy(sql`to_char(${salesTable.createdAt}, ${fmtSql})`)
        .orderBy(sql`to_char(${salesTable.createdAt}, ${fmtSql})`),
      db.select({
        label: sql<string>`to_char(${purchasesTable.createdAt}, ${fmtSql})`,
        purchases: sql<number>`coalesce(sum(${purchasesTable.totalAmount}::numeric), 0)`,
      }).from(purchasesTable)
        .where(gte(purchasesTable.createdAt, startDate))
        .groupBy(sql`to_char(${purchasesTable.createdAt}, ${fmtSql})`)
        .orderBy(sql`to_char(${purchasesTable.createdAt}, ${fmtSql})`),
    ]);

    const purchasesMap = new Map(purchasesData.map(p => [p.label, parseFloat(p.purchases as any) || 0]));

    const result = salesData.map(s => ({
      label: s.label,
      sales: parseFloat(s.sales as any) || 0,
      purchases: purchasesMap.get(s.label) || 0,
      transactions: s.transactions,
    }));

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Sales chart error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/low-stock", async (req, res) => {
  try {
    const medicines = await db.select().from(medicinesTable)
      .where(sql`${medicinesTable.stockQuantity} <= ${medicinesTable.minStockLevel}`)
      .orderBy(medicinesTable.stockQuantity)
      .limit(20);

    res.json(medicines.map(formatMedicine));
  } catch (err) {
    req.log.error({ err }, "Low stock error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/expiring-soon", async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const thirtyDaysOut = new Date();
    thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);
    const thirtyDaysOutStr = thirtyDaysOut.toISOString().split("T")[0];

    const medicines = await db.select().from(medicinesTable)
      .where(and(
        gte(medicinesTable.expiryDate, today),
        lte(medicinesTable.expiryDate, thirtyDaysOutStr)
      ))
      .orderBy(medicinesTable.expiryDate)
      .limit(20);

    res.json(medicines.map(formatMedicine));
  } catch (err) {
    req.log.error({ err }, "Expiring soon error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/recent-sales", async (req, res) => {
  try {
    const sales = await db.select().from(salesTable)
      .orderBy(desc(salesTable.createdAt))
      .limit(10);

    res.json(sales.map(formatSale));
  } catch (err) {
    req.log.error({ err }, "Recent sales error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
