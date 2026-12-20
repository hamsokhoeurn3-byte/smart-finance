import { z } from "zod";
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(190),
  password: z.string().min(10).max(100)
});
export const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.coerce.number().positive().finite().max(999999999),
  description: z.string().trim().max(240).optional(),
  categoryId: z.string().optional(),
  occurredAt: z.coerce.date().optional()
});
