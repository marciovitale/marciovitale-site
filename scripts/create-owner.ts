/**
 * Cria (ou promove) a conta OWNER do CMS.
 * Uso: pnpm owner:create -- --email voce@dominio --name "Seu Nome"
 * A senha é pedida no terminal sem eco. Não há senha padrão; nada é gravado em log.
 * O MFA (TOTP) é obrigatório e é configurado no primeiro login em /cms/mfa/configurar.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { audit } from "@/lib/audit";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function askHidden(prompt: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    // Entrada canalizada (CI/local): lê a primeira linha do stdin.
    const chunks: Buffer[] = [];
    for await (const c of stdin) chunks.push(c as Buffer);
    return Buffer.concat(chunks).toString("utf8").split(/\r?\n/)[0];
  }
  process.stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  let value = "";
  return new Promise((resolve) => {
    const onData = (buf: Buffer) => {
      const ch = buf.toString("utf8");
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        process.exit(130);
      } else if (ch === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const email = (arg("email") ?? process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const name = (arg("name") ?? "Marcio Vitale").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Informe --email válido (ou OWNER_EMAIL).");

  const password = await askHidden("Senha (mín. 14 caracteres): ");
  if (password.length < 14) throw new Error("Senha muito curta: use 14+ caracteres.");

  const existing = await db.select().from(schema.users).where(eq(schema.users.email, email));
  let userId: string;
  if (existing[0]) {
    userId = existing[0].id;
    await db.update(schema.users).set({ passwordHash: await hashPassword(password), name }).where(eq(schema.users.id, userId));
    console.log("Usuário existente atualizado (senha redefinida).");
  } else {
    const [u] = await db
      .insert(schema.users)
      .values({ email, name, passwordHash: await hashPassword(password) })
      .returning();
    userId = u.id;
    console.log("Usuário criado.");
  }
  await db.insert(schema.userRoles).values({ userId, role: "OWNER" }).onConflictDoNothing();
  await audit({ actorId: null, action: "user.owner_bootstrap", entityType: "user", entityId: userId, diff: { email } });
  console.log("Papel OWNER garantido. Faça login em /cms/login e configure o MFA.");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
