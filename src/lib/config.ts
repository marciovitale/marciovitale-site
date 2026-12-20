import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  TOKEN_ENCRYPTION_KEY: z.string().min(32),
  OWNER_EMAIL: z.string().email().optional(),
  STRIPE_MODE: z.enum(["test", "live"]).default("test"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_LIVE_APPROVED: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  EMAIL_PROVIDER: z.enum(["log", "resend"]).default("log"),
  EMAIL_PROVIDER_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_REPLY_TO: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  DEMO_MODE: z.string().optional(),
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().optional(),
  ELEVENLABS_VOICE_NAME: z.string().optional(),
  ELEVENLABS_MODEL_ID: z.string().optional(),
});

export type AppConfig = z.infer<typeof schema> & {
  isProduction: boolean;
  stripeConfigured: boolean;
  emailConfigured: boolean;
};

let cached: AppConfig | null = null;

/**
 * Lê e valida a configuração. Em produção falha fechado quando falta algo crítico.
 * Stripe live só é aceito com STRIPE_LIVE_APPROVED=yes (autorização expressa do owner).
 */
export function config(): AppConfig {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Configuração inválida ou ausente: ${fields}`);
  }
  const env = parsed.data;
  const isProduction = env.NODE_ENV === "production" && !env.DEMO_MODE;
  if (env.STRIPE_MODE === "live" && env.STRIPE_LIVE_APPROVED !== "yes") {
    throw new Error("STRIPE_MODE=live exige STRIPE_LIVE_APPROVED=yes (autorização expressa do proprietário).");
  }
  if (env.STRIPE_SECRET_KEY) {
    const isLiveKey = env.STRIPE_SECRET_KEY.startsWith("sk_live_") || env.STRIPE_SECRET_KEY.startsWith("rk_live_");
    if (isLiveKey !== (env.STRIPE_MODE === "live")) {
      throw new Error("STRIPE_SECRET_KEY não corresponde a STRIPE_MODE.");
    }
  }
  cached = {
    ...env,
    isProduction,
    stripeConfigured: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET),
    emailConfigured: env.EMAIL_PROVIDER === "resend" && Boolean(env.EMAIL_PROVIDER_API_KEY && env.EMAIL_FROM),
  };
  return cached;
}

export function resetConfigForTests() {
  cached = null;
}
