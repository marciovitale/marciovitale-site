const key = (url: string) => {
  const u = new URL(url);
  return `${u.hostname.replace(/^(www|pt|br)\./, "")}${u.pathname.replace(/\/$/, "")}`;
};

/** Página da revista para um texto das redes: a edição com o mesmo link de origem, ou a capa para a newsletter inteira. */
export function magazinePath(url: string, editions: { slug: string; url: string | null }[]): string | null {
  const k = key(url);
  const found = editions.find((e) => e.url && key(e.url) === k);
  if (found) return `/revista/${found.slug}`;
  return editions.length && k.startsWith("linkedin.com/newsletters/") ? "/revista" : null;
}
