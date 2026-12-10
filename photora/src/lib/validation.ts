import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

// Formulários HTML não conseguem enviar JSON entre sites, o que dificulta CSRF.
export const isJsonRequest = (req: Request) =>
  req.headers.get("content-type")?.includes("application/json") ?? false;
