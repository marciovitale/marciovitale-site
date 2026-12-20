import { describe, expect, it } from "vitest";
import { orderTotal, multiplyMinor, sumMinor, formatMoney } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { decrypt, encrypt, hashPassword, totpCode, verifyPassword, verifyTotp, newTotpSecret, base32Decode, base32Encode } from "@/lib/crypto";
import { can, canGrantRole } from "@/lib/auth/rbac";
import { canTransition } from "@/modules/content/workflow";
import { deriveAvailability, displayTitle, formatDimensions } from "@/modules/art/display";
import { renderMarkdown } from "@/lib/markdown";
import { computeShipping } from "@/modules/commerce/service";
import { buildIcs } from "@/modules/events/ics";

describe("money", () => {
  it("soma e total em centavos, sem negativos", () => {
    expect(sumMinor([100, 250])).toBe(350);
    expect(multiplyMinor(1999, 3)).toBe(5997);
    expect(orderTotal({ subtotal: 1000, shipping: 500, tax: 0, discount: 200 })).toBe(1300);
    expect(() => orderTotal({ subtotal: 100, shipping: 0, tax: 0, discount: 200 })).toThrow();
    expect(() => sumMinor([0.5])).toThrow();
    expect(() => multiplyMinor(100, 0)).toThrow();
    expect(formatMoney(150000)).toMatch(/1\.500,00/);
  });
});

describe("slug", () => {
  it("remove acentos e símbolos", () => {
    expect(slugify("Geometria Caótica — 2018!")).toBe("geometria-caotica-2018");
  });
});

describe("crypto", () => {
  it("senha scrypt", async () => {
    const h = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("AES-GCM round trip e adulteração detectada", () => {
    const env = encrypt("token-secreto");
    expect(decrypt(env)).toBe("token-secreto");
    const parts = env.split(".");
    parts[3] = Buffer.from("x").toString("base64url");
    expect(() => decrypt(parts.join("."))).toThrow();
  });
  it("TOTP RFC 6238 vetor SHA1", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(totpCode(secret, 59_000, 30, 8)).toBe("94287082");
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
    const s = newTotpSecret();
    expect(verifyTotp(s, totpCode(s))).toBe(true);
    expect(verifyTotp(s, "000000x")).toBe(false);
  });
});

describe("rbac", () => {
  it("editor não altera preço; ninguém eleva a si mesmo", () => {
    expect(can(["EDITOR"], "commerce:price")).toBe(false);
    expect(can(["COMMERCE"], "commerce:price")).toBe(true);
    expect(can(["COMMERCE"], "commerce:refund")).toBe(false);
    expect(can(["OWNER"], "commerce:refund")).toBe(true);
    expect(canGrantRole(["OWNER"], "u1", "u1", "EDITOR")).toBe(false);
    expect(canGrantRole(["OWNER"], "u1", "u2", "EDITOR")).toBe(true);
    expect(canGrantRole(["EDITOR"], "u1", "u2", "EDITOR")).toBe(false);
  });
});

describe("workflow", () => {
  it("draft não publica direto", () => {
    expect(canTransition("draft", "published")).toBe(false);
    expect(canTransition("approved", "published")).toBe(true);
  });
});

describe("acervo", () => {
  it("título e disponibilidade não inventam dados", () => {
    expect(displayTitle({ originalTitle: null, curatorialTitle: "Anatomia das Conexões", curatorialTitleApprovedAt: null, provisionalTitle: null })).toBe("Sem título");
    expect(displayTitle({ originalTitle: null, curatorialTitle: "Anatomia das Conexões", curatorialTitleApprovedAt: new Date(), provisionalTitle: null })).toBe("Anatomia das Conexões");
    expect(formatDimensions(297, 210)).toBe("29,7 × 21 cm");
    expect(formatDimensions(null, 210)).toBeNull();
    expect(deriveAvailability({ sku: null, hasActivePrice: false, unitStates: [] })).toBe("not_for_sale");
    expect(deriveAvailability({ sku: { active: true, saleApproved: false, inquiryOnly: false }, hasActivePrice: true, unitStates: ["available"] })).toBe("inquiry_only");
    expect(deriveAvailability({ sku: { active: true, saleApproved: true, inquiryOnly: false }, hasActivePrice: false, unitStates: ["available"] })).toBe("inquiry_only");
    expect(deriveAvailability({ sku: { active: true, saleApproved: true, inquiryOnly: false }, hasActivePrice: true, unitStates: ["available"] })).toBe("available");
    expect(deriveAvailability({ sku: { active: true, saleApproved: true, inquiryOnly: false }, hasActivePrice: true, unitStates: ["sold"] })).toBe("sold_out");
  });
});

describe("markdown", () => {
  it("remove script e javascript:", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) <a href="javascript:alert(2)">y</a> **ok**');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("<strong>ok</strong>");
  });
  it("preserva quebras de poesia", () => {
    expect(renderMarkdown("linha um\nlinha dois", { preserveBreaks: true })).toContain("<br");
  });
});

describe("frete e ics", () => {
  it("frete exige tabela e destino permitido", () => {
    const t = { currency: "BRL" as const, flatMinor: 3000, freeAboveMinor: 100000, countries: ["BR"] };
    expect(computeShipping(t, 5000, "BR", false)).toBe(3000);
    expect(computeShipping(t, 200000, "BR", false)).toBe(0);
    expect(() => computeShipping(t, 5000, "US", false)).toThrow();
    expect(() => computeShipping(null, 5000, "BR", false)).toThrow();
    expect(computeShipping(null, 5000, "BR", true)).toBe(0);
  });
  it("ics válido", () => {
    const ics = buildIcs({ uid: "a@b", title: "Show, ao vivo", start: new Date("2027-01-10T22:00:00Z") });
    expect(ics).toContain("DTSTART:20270110T220000Z");
    expect(ics).toContain("SUMMARY:Show\\, ao vivo");
  });
});
