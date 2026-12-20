import Link from "next/link";

export const inputCls = "mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm font-normal";

export function Field({ label, name, defaultValue, type = "text", required, hint, ...rest }: { label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue">) {
  return (
    <label className="block text-sm font-medium">
      {label}{required && <span aria-hidden className="text-red-700"> *</span>}
      <input name={name} type={type} required={required} defaultValue={defaultValue ?? undefined} className={inputCls} {...rest} />
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, name, defaultValue, rows = 4, hint, required }: { label: string; name: string; defaultValue?: string | null; rows?: number; hint?: string; required?: boolean }) {
  return (
    <label className="block text-sm font-medium">
      {label}{required && <span aria-hidden className="text-red-700"> *</span>}
      <textarea name={name} rows={rows} required={required} defaultValue={defaultValue ?? undefined} className={`${inputCls} font-mono`} />
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Select({ label, name, defaultValue, options, hint }: { label: string; name: string; defaultValue?: string | null; options: readonly (readonly [string, string])[]; hint?: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select name={name} defaultValue={defaultValue ?? undefined} className={inputCls}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Check({ label, name, defaultChecked, hint }: { label: string; name: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1" />
      <span>{label}{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
    </label>
  );
}

export function Button({ children, variant = "primary", ...rest }: { variant?: "primary" | "secondary" | "danger" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = variant === "primary" ? "bg-navy text-white" : variant === "danger" ? "bg-red-700 text-white" : "border border-navy text-navy bg-white";
  return <button type="submit" className={`rounded px-4 py-2 text-sm font-medium disabled:opacity-50 ${cls}`} {...rest}>{children}</button>;
}

export function CmsHeader({ title, action, children }: { title: string; action?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl text-navy">{title}</h1>
        {children && <div className="mt-1 text-sm text-muted">{children}</div>}
      </div>
      {action && <Link href={action.href} className="rounded bg-navy px-4 py-2 text-sm text-white">{action.label}</Link>}
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" }) {
  const cls = { neutral: "bg-line text-ink", ok: "bg-green-100 text-green-900", warn: "bg-amber-100 text-amber-900", bad: "bg-red-100 text-red-900" }[tone];
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

export function Section({ title, children, description }: { title: string; children: React.ReactNode; description?: string }) {
  return (
    <section className="mb-8 rounded border border-line bg-surface p-6">
      <h2 className="text-xl text-navy">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="bg-canvas text-xs uppercase tracking-wider text-muted">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Flash({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const ok = searchParams?.ok;
  const err = searchParams?.erro;
  if (!ok && !err) return null;
  return <p role="status" className={`mb-6 rounded px-4 py-2 text-sm ${err ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}>{String(err ?? ok)}</p>;
}
