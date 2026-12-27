import { magazinePath } from "@/modules/social/magazine";
import { parseRss, substackFeedUrl } from "@/modules/social/rss";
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

  it("LinkedIn: artigo e newsletter viram cartão com link", () => {
    expect(parsePost("linkedin", "", "https://pt.linkedin.com/pulse/teste-abc/?trk=x")).toEqual({ url: "https://www.linkedin.com/pulse/teste-abc/", embed: null, postedAt: null });
    expect(parsePost("linkedin", "", "https://www.linkedin.com/newsletters/teste-6919877066926518272/")?.embed).toBeNull();
  });

  it("Substack: lê o RSS e ignora link de fora e imagem de outro servidor", () => {
    expect(substackFeedUrl("https://teste.substack.com/")).toBe("https://teste.substack.com/feed");
    expect(substackFeedUrl("https://substack.com/@teste")).toBeNull();
    const item = (link: string, img: string) => `<item><title><![CDATA[A & B est&#225;]]></title><description>x &#8220;y&#8221; &amp; z</description><link>${link}</link><pubDate>Thu, 04 Jun 2026 00:27:07 GMT</pubDate><enclosure url="${img}" length="0" type="image/jpeg"/></item>`;
    const xml = `<rss><channel><title>T</title>${item("https://teste.substack.com/p/a", "https://substackcdn.com/i?a=1&amp;b=2")}${item("https://teste.substack.com/p/b", "https://exemplo.com/i.png")}${item("https://exemplo.com/p/c", "")}</channel></rss>`;
    const r = parseRss(xml, "teste.substack.com");
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ url: "https://teste.substack.com/p/a", title: "A & B está", summary: "x “y” & z", image: "https://substackcdn.com/i?a=1&b=2", date: "2026-06-04T00:27:07.000Z" });
    expect(r[1].image).toBeNull();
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

  it("aponta para a edição da revista com o mesmo link; newsletter vai para a capa", () => {
    const ed = [{ slug: "a", url: "https://teste.substack.com/p/a" }, { slug: "b", url: "https://pt.linkedin.com/pulse/b/" }, { slug: "c", url: null }];
    expect(magazinePath("https://teste.substack.com/p/a", ed)).toBe("/revista/a");
    expect(magazinePath("https://www.linkedin.com/pulse/b/", ed)).toBe("/revista/b");
    expect(magazinePath("https://www.linkedin.com/newsletters/n-1/", ed)).toBe("/revista");
    expect(magazinePath("https://www.linkedin.com/newsletters/n-1/", [])).toBeNull();
    expect(magazinePath("https://teste.substack.com/p/z", ed)).toBeNull();
  });

  it("separa links colados e ignora repetidos", () => {
    expect(extractLinks("https://a.com/1, https://a.com/2\nhttps://a.com/1")).toEqual(["https://a.com/1", "https://a.com/2"]);
  });
});
