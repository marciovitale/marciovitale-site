/** Matriz de canais do 04-SOCIAL-HUB.md. Capacidades são condicionais, não permissões adquiridas. */
export const SOCIAL_PROVIDERS: Record<string, { label: string; maxChars?: number; apiPriority: string }> = {
  instagram: { label: "Instagram", maxChars: 2200, apiPriority: "P1" },
  facebook: { label: "Facebook", maxChars: 63206, apiPriority: "P1" },
  linkedin: { label: "LinkedIn", maxChars: 3000, apiPriority: "P1" },
  threads: { label: "Threads", maxChars: 500, apiPriority: "P1/P2" },
  youtube: { label: "YouTube", maxChars: 5000, apiPriority: "P1/P2" },
  spotify: { label: "Spotify", apiPriority: "P0 links" },
  substack: { label: "Substack", apiPriority: "P0 links" },
  applemusic: { label: "Apple Music", apiPriority: "P0 links" },
  soundcloud: { label: "SoundCloud", apiPriority: "P0 links" },
  bandcamp: { label: "Bandcamp", apiPriority: "P0 links" },
  tiktok: { label: "TikTok", maxChars: 2200, apiPriority: "P2" },
  x: { label: "X", maxChars: 280, apiPriority: "P2" },
  pinterest: { label: "Pinterest", maxChars: 500, apiPriority: "P2" },
  bluesky: { label: "Bluesky", maxChars: 300, apiPriority: "P2" },
  mastodon: { label: "Mastodon", maxChars: 500, apiPriority: "P2" },
  whatsapp: { label: "WhatsApp", apiPriority: "P0 link" },
  telegram: { label: "Telegram", apiPriority: "P2" },
  behance: { label: "Behance", apiPriority: "P0 diretório" },
  medium: { label: "Medium", apiPriority: "P0 diretório" },
  outro: { label: "Outro", apiPriority: "manual" },
};

export function providerLabel(p: string) {
  return SOCIAL_PROVIDERS[p]?.label ?? p;
}
