import { z } from "zod";

/** Server Action'lara gelen kayıt kimliklerinin ortak doğrulaması. */
export const idSchema = z.string().trim().min(1).max(64);
