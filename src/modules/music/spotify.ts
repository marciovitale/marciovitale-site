const RE = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album)\/([A-Za-z0-9]{22})(?:[/?#]|$)/;

/** Link de faixa ou álbum do Spotify e o endereço do player oficial correspondente. */
export function spotifyUrl(url: string | null | undefined): { kind: "track" | "album"; embed: string } | null {
  const m = RE.exec(url?.trim() ?? "");
  return m ? { kind: m[1] as "track" | "album", embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}` } : null;
}
