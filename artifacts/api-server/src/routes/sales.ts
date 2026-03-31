import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { salesTable, medicinesTable } from "@workspace/db/schema";
import { eq, desc, sql, gte, lte, and } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const saleItemSchema = z.object({
  medicineId: z.number().int().positive(),
  quantity: z.number().int().positive(),
});

const createSaleSchema = z.object({
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  items: z.array(saleItemSchema).min(1),
  discount: z.number().min(0).optional().default(0),
  tax: z.number().min(0).optional().default(0),
  paymentMethod: z.enum(["cash", "card", "upi"]).default("cash"),
  notes: z.string().optional(),
});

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

router.get("/", async (req, res) => {
  try {
    const { page = "1", limit = "20", startDate, endDate } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (startDate) conditions.push(gte(salesTable.createdAt, new Date(startDate)));
    if (endDate) conditions.push(lte(salesTable.createdAt, new Date(endDate + "T23:59:59")));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [sales, countResult] = await Promise.all([
      db.select().from(salesTable).where(whereClause).limit(limitNum).offset(offset).orderBy(desc(salesTable.createdAt)),
      db.select({ count: sql<number>`count(*)::int` }).from(salesTable).where(whereClause),
    ]);

    const total = countResult[0]?.count ?? 0;

    res.json({
      sales: sales.map(formatSale),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    req.log.error({ err }, "Get sales error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const data = createSaleSchema.parse(req.body);

    // Fetch medicines and calculate prices
    const medicineIds = data.items.map(i => i.medicineId);
    const medicines = await db.select().from(medicinesTable).where(
      sql`${medicinesTable.id} = ANY(${medicineIds})`
    );

    const medicineMap = new Map(medicines.map(m => [m.id, m]));

    const items = [];
    let subtotal = 0;

    for (const item of data.items) {
      const medicine = medicineMap.get(item.medicineId);
      if (!medicine) {
        res.status(400).json({ error: "Bad request", message: `Medicine ID ${item.medicineId} not found` });
        return;
      }
      if (medicine.stockQuantity < item.quantity) {
        res.status(400).json({ error: "Bad request", message: `Insufficient stock for ${medicine.name}` });
        return;
      }

      const unitPrice = parseFloat(medicine.price);
      const totalPrice = unitPrice * item.quantity;
      subtotal += totalPrice;

      items.push({
        medicineId: item.medicineId,
        medicineName: medicine.name,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      });
    }

    const discount = data.discount ?? 0;
    const tax = data.tax ?? 0;
    const totalAmount = subtotal - discount + tax;

    const invoiceNumber = `INV-${Date.now()}`;

    const [sale] = await db.insert(salesTable).values({
      invoiceNumber,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      items: JSON.stringify(items),
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      tax: tax.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      paymentMethod: data.paymentMethod,
      notes: data.notes,
    }).returning();

    // Update stock quantities
    for (const item of data.items) {
      await db.update(medicinesTable)
        .set({
          stockQuantity: sql`${medicinesTable.stockQuantity} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(medicinesTable.id, item.medicineId));
    }

    res.status(201).json(formatSale(sale));
  } catch (err) {
    req.log.error({ err }, "Create sale error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [sale] = await db.select().from(salesTable).where(eq(salesTable.id, id)).limit(1);

    if (!sale) {
      res.status(404).json({ error: "Sale not found" });
      return;
    }

    res.json(formatSale(sale));
  } catch (err) {
    req.log.error({ err }, "Get sale error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
