import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { suppliersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const supplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  gstNumber: z.string().optional(),
});

router.get("/", async (req, res) => {
  try {
    const suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
    res.json(suppliers.map(s => ({ ...s, createdAt: s.createdAt.toISOString() })));
  } catch (err) {
    req.log.error({ err }, "Get suppliers error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const data = supplierSchema.parse(req.body);
    const [supplier] = await db.insert(suppliersTable).values(data).returning();
    res.status(201).json({ ...supplier, createdAt: supplier.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Create supplier error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = supplierSchema.parse(req.body);
    const [supplier] = await db.update(suppliersTable).set(data).where(eq(suppliersTable.id, id)).returning();

    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    res.json({ ...supplier, createdAt: supplier.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Update supplier error");
    res.status(400).json({ error: "Bad request" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(suppliersTable).where(eq(suppliersTable.id, id));
    res.json({ success: true, message: "Supplier deleted successfully" });
  } catch (err) {
    req.log.error({ err }, "Delete supplier error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
