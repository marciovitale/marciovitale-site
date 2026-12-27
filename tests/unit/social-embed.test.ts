import { describe, expect, it } from "vitest";
import { extractLinks, parsePost, profileFeed } from "@/modules/social/embed";

describe("publicações das redes", () => {
  it("Instagram: post e reel, com ou sem o nome do perfil no caminho", () => {
    expect(parsePost("instagram", "", "https://www.instagram.com/p/DAbc_12-x/?igsh=1")?.embed).toBe("https://www.instagram.com/p/DAbc_12-x/embed/captioned/");
    expect(parsePost("instagram", "", "https://instagram.com/marciovitale/reel/DAbc12x")?.url).toBe("https://www.instagram.com/reel/DAbc12x/");
    expect(parsePost("instagram", "", "https://www.instagram.com/marciovitale/")).toBeNull();
    expect(parsePost("instagram", "", "https://instagram.com.exemplo.com/p/DAbc12x/")).toBeNull();
  });

  it("LinkedIn: link de compartilhar, link do feed e código de incorporação, com a data", () => {
    const r = parsePost("linkedin", "", "https://www.linkedin.com/posts/marciovitale_teste-activity-6919877066926518272-kHfq?utm_source=share");
    expect(r?.embed).toBe("https://www.linkedin.com/embed/feed/update/urn:li:activity:6919877066926518272");
    expect(r?.postedAt?.getUTCFullYear()).toBe(2022);
    expect(parsePost("linkedin", "", "https://www.linkedin.com/feed/update/urn%3Ali%3AugcPost%3A6919877066926518272/")?.url).toContain("urn:li:ugcPost:");
    const [src] = extractLinks('<iframe src="https://www.linkedin.com/embed/feed/update/urn:li:share:6919877066926518272?collapsed=1" height="543"></iframe>');
    expect(parsePost("linkedin", "", src)?.embed).toContain("urn:li:share:");
    expect(parsePost("linkedin", "", "https://www.linkedin.com/in/marciovitale/")).toBeNull();
  });

  it("YouTube e Spotify", () => {
    for (const u of ["https://youtu.be/abcdefghijk?t=3", "https://www.youtube.com/watch?v=abcdefghijk", "https://m.youtube.com/shorts/abcdefghijk"]) expect(parsePost("youtube", "", u)?.embed).toBe("https://www.youtube-nocookie.com/embed/abcdefghijk");
    expect(parsePost("spotify", "", "https://open.spotify.com/intl-pt/album/4GgEMaqd6EhejgwumQU7JT?si=x")?.url).toBe("https://open.spotify.com/album/4GgEMaqd6EhejgwumQU7JT");
  });

  it("rede sem incorporação vira link, só no endereço do próprio canal", () => {
    const acc = "https://exemplo.substack.com/";
    expect(parsePost("substack", acc, "https://exemplo.substack.com/p/teste")).toMatchObject({ embed: null });
    expect(parsePost("substack", acc, "https://outro.substack.com/p/teste")).toBeNull();
    expect(parsePost("substack", acc, "javascript:alert(1)")).toBeNull();
    expect(parsePost("substack", "", "https://exemplo.substack.com/p/teste")).toBeNull();
  });

  it("feed automático do perfil onde a rede oferece", () => {
    expect(profileFeed("instagram", "https://www.instagram.com/marciovitale/")).toBe("https://www.instagram.com/marciovitale/embed/");
    expect(profileFeed("spotify", "https://open.spotify.com/artist/4GgEMaqd6EhejgwumQU7JT")).toContain("/embed/artist/4GgEMaqd6EhejgwumQU7JT");
    expect(profileFeed("youtube", "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv")).toContain("list=UUabcdefghijklmnopqrstuv");
    expect(profileFeed("linkedin", "https://www.linkedin.com/in/marciovitale/")).toBeNull();
  });

  it("separa links colados e ignora repetidos", () => {
    expect(extractLinks("https://a.com/1, https://a.com/2\nhttps://a.com/1")).toEqual(["https://a.com/1", "https://a.com/2"]);
  });
});
