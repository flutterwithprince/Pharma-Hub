import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { medicinesTable } from "@workspace/db/schema";
import { eq, ilike, or, and, lte, sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const medicineSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  manufacturer: z.string().min(1),
  batchNumber: z.string().min(1),
  expiryDate: z.string().min(1),
  price: z.coerce.number().positive(),
  stockQuantity: z.coerce.number().int().min(0),
  minStockLevel: z.coerce.number().int().min(0),
  unit: z.string().min(1),
  description: z.string().optional(),
});

router.get("/", async (req, res) => {
  try {
    const { search, category, lowStock, expired, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const today = new Date().toISOString().split("T")[0];

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(medicinesTable.name, `%${search}%`),
          ilike(medicinesTable.category, `%${search}%`),
          ilike(medicinesTable.batchNumber, `%${search}%`),
          ilike(medicinesTable.manufacturer, `%${search}%`)
        )
      );
    }

    if (category && category !== "all") {
      conditions.push(eq(medicinesTable.category, category));
    }

    if (lowStock === "true") {
      conditions.push(sql`${medicinesTable.stockQuantity} <= ${medicinesTable.minStockLevel}`);
    }

    if (expired === "true") {
      conditions.push(lte(medicinesTable.expiryDate, today));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [allMedicines, countResult] = await Promise.all([
      db.select().from(medicinesTable).where(whereClause).limit(limitNum).offset(offset).orderBy(medicinesTable.name),
      db.select({ count: sql<number>`count(*)::int` }).from(medicinesTable).where(whereClause),
    ]);

    const total = countResult[0]?.count ?? 0;

    const formatted = allMedicines.map(m => ({
      ...m,
      price: parseFloat(m.price),
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    }));

    res.json({
      medicines: formatted,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    req.log.error({ err }, "Get medicines error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const data = medicineSchema.parse(req.body);
    const [medicine] = await db.insert(medicinesTable).values({
      ...data,
      price: data.price.toString(),
    }).returning();

    res.status(201).json({
      ...medicine,
      price: parseFloat(medicine.price),
      createdAt: medicine.createdAt.toISOString(),
      updatedAt: medicine.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Create medicine error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [medicine] = await db.select().from(medicinesTable).where(eq(medicinesTable.id, id)).limit(1);

    if (!medicine) {
      res.status(404).json({ error: "Medicine not found" });
      return;
    }

    res.json({
      ...medicine,
      price: parseFloat(medicine.price),
      createdAt: medicine.createdAt.toISOString(),
      updatedAt: medicine.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Get medicine error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = medicineSchema.partial().parse(req.body);

    const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() };
    if (data.price !== undefined) {
      updateData.price = data.price.toString();
    }

    const [medicine] = await db.update(medicinesTable).set(updateData).where(eq(medicinesTable.id, id)).returning();

    if (!medicine) {
      res.status(404).json({ error: "Medicine not found" });
      return;
    }

    res.json({
      ...medicine,
      price: parseFloat(medicine.price),
      createdAt: medicine.createdAt.toISOString(),
      updatedAt: medicine.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Update medicine error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(medicinesTable).where(eq(medicinesTable.id, id));
    res.json({ success: true, message: "Medicine deleted successfully" });
  } catch (err) {
    req.log.error({ err }, "Delete medicine error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
