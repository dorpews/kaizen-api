import { z } from "zod";

const envSchema = z.object({
  WEBHOOK_LOGS: z.string(),
});

export const env = envSchema.parse(process.env);