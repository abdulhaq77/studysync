import { z } from "zod";

const passwordSchema = z
  .string()
  .min(10, "Password must contain at least 10 characters.")
  .refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 UTF-8 bytes.",
  );

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),

    email: z.string().trim().email().max(254).toLowerCase(),

    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(254).toLowerCase(),

    password: z
      .string()
      .min(1)
      .refine(
        (password) => Buffer.byteLength(password, "utf8") <= 72,
        "Invalid password.",
      ),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;

export type LoginInput = z.infer<typeof loginSchema>;
