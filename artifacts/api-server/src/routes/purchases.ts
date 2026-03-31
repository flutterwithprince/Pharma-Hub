import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { purchasesTable, medicinesTable, suppliersTable } from "@workspace/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const purchaseItemSchema = z.object({
  medicineId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  unitCost: z.number().positive(),
  batchNumber: z.string().optional(),
  expiryDate: z.string().optional(),
});

const createPurchaseSchema = z.object({
  supplierId: z.number().int().positive(),
  items: z.array(purchaseItemSchema).min(1),
  invoiceNumber: z.string().optional(),
  notes: z.string().optional(),
});

function formatPurchase(purchase: any) {
  return {
    ...purchase,
    totalAmount: parseFloat(purchase.totalAmount),
    items: typeof purchase.items === "string" ? JSON.parse(purchase.items) : purchase.items,
    createdAt: purchase.createdAt instanceof Date ? purchase.createdAt.toISOString() : purchase.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const { page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const [purchases, countResult] = await Promise.all([
      db.select().from(purchasesTable).limit(limitNum).offset(offset).orderBy(desc(purchasesTable.createdAt)),
      db.select({ count: sql<number>`count(*)::int` }).from(purchasesTable),
    ]);

    const total = countResult[0]?.count ?? 0;

    res.json({
      purchases: purchases.map(formatPurchase),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    req.log.error({ err }, "Get purchases error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const data = createPurchaseSchema.parse(req.body);

    const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, data.supplierId)).limit(1);

    if (!supplier) {
      res.status(400).json({ error: "Bad request", message: "Supplier not found" });
      return;
    }

    const medicineIds = data.items.map(i => i.medicineId);
    const medicines = await db.select().from(medicinesTable).where(
      sql`${medicinesTable.id} = ANY(${medicineIds})`
    );
    const medicineMap = new Map(medicines.map(m => [m.id, m]));

    const items = [];
    let totalAmount = 0;

    for (const item of data.items) {
      const medicine = medicineMap.get(item.medicineId);
      if (!medicine) {
        res.status(400).json({ error: "Bad request", message: `Medicine ID ${item.medicineId} not found` });
        return;
      }

      const totalCost = item.unitCost * item.quantity;
      totalAmount += totalCost;

      items.push({
        medicineId: item.medicineId,
        medicineName: medicine.name,
        quantity: item.quantity,
        unitCost: item.unitCost,
        totalCost,
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
      });
    }

    const purchaseNumber = `PO-${Date.now()}`;

    const [purchase] = await db.insert(purchasesTable).values({
      purchaseNumber,
      supplierId: data.supplierId,
      supplierName: supplier.name,
      items: JSON.stringify(items),
      totalAmount: totalAmount.toFixed(2),
      invoiceNumber: data.invoiceNumber,
      notes: data.notes,
    }).returning();

    // Update stock quantities
    for (const item of data.items) {
      const updates: Record<string, unknown> = {
        stockQuantity: sql`${medicinesTable.stockQuantity} + ${item.quantity}`,
        updatedAt: new Date(),
      };

      if (item.batchNumber) updates.batchNumber = item.batchNumber;
      if (item.expiryDate) updates.expiryDate = item.expiryDate;

      await db.update(medicinesTable).set(updates).where(eq(medicinesTable.id, item.medicineId));
    }

    res.status(201).json(formatPurchase(purchase));
  } catch (err) {
    req.log.error({ err }, "Create purchase error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [purchase] = await db.select().from(purchasesTable).where(eq(purchasesTable.id, id)).limit(1);

    if (!purchase) {
      res.status(404).json({ error: "Purchase not found" });
      return;
    }

    res.json(formatPurchase(purchase));
  } catch (err) {
    req.log.error({ err }, "Get purchase error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
