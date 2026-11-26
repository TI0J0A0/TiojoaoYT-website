// GET /reviews/<jogo> (via rewrite do vercel.json) — entrega a página da review já com título,
// descrição e imagem do jogo nas etiquetas de compartilhamento (WhatsApp, Discord e X não rodam JavaScript).
// O resto da página continua sendo montado pelo js/pages/review.js no navegador.
// Também responde /sitemap.xml (via rewrite), com as páginas e todas as reviews, sempre atualizado.

const slugify = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function origin(req) {
  const host = String(req.headers.host || "");
  const ok = /^(localhost(:\d+)?|127\.0\.0\.1(:\d+)?|[\w-]+\.vercel\.app|(www\.)?tiojoaoyt\.com)$/.test(host);
  if (!ok) return "https://tiojoaoyt.com";
  return `${host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https"}://${host}`;
}

// capa em alta (maxres) quando o YouTube tiver; senão a padrão
async function bestCover(capa) {
  const m = String(capa || "").match(/i\.ytimg\.com\/vi\/([\w-]{11})\//);
  if (!m) return capa || null;
  const hi = `https://i.ytimg.com/vi/${m[1]}/maxresdefault.jpg`;
  try { const r = await fetch(hi, { method: "HEAD" }); if (r.ok) return hi; } catch {}
  return capa;
}

let cache = { at: 0, html: null, games: null };

const SITE = "https://tiojoaoyt.com";
const PAGES = ["", "sobre", "lives", "videos", "reviews", "setup", "comunidade", "loja"];

async function load(base) {
  if (!cache.html || Date.now() - cache.at > 5 * 60 * 1000) {
    const [h, g] = await Promise.all([
      fetch(`${base}/review`).then((r) => { if (!r.ok) throw new Error(`review ${r.status}`); return r.text(); }),
      fetch(`${base}/data/games.json`).then((r) => r.json()),
    ]);
    cache = { at: Date.now(), html: h, games: g.games || [] };
  }
}

function sitemap(games) {
  const day = (d) => (d ? String(d).slice(0, 10) : null);
  const urls = [
    ...PAGES.map((p) => ({ loc: `${SITE}/${p}`, pri: p === "" ? "1.0" : "0.8" })),
    ...games.map((g) => ({ loc: `${SITE}/reviews/${g.slug || slugify(g.titulo)}`, mod: day(g.fim || g.inicio), pri: "0.7" })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) =>
    `  <url><loc>${u.loc}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ""}<priority>${u.pri}</priority></url>`).join("\n")}\n</urlset>\n`;
}

export default async function handler(req, res) {
  const base = origin(req);
  const slug = String(req.query?.slug || "").toLowerCase();
  if (req.query?.sitemap) {
    try {
      await load(base);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
      res.statusCode = 200; res.end(sitemap(cache.games));
    } catch (e) { console.error("sitemap:", e.message); res.statusCode = 503; res.end(""); }
    return;
  }
  try {
    await load(base);
    let html = cache.html;
    const game = cache.games.find((x) => (x.slug || slugify(x.titulo)) === slug);
    if (game) {
      const nota = game.nota != null ? `nota ${String(game.nota).replace(".", ",")}` : null;
      const title = `${game.titulo}${nota ? `: ${nota}` : ""} · Reviews do Tiojoao`;
      const first = Array.isArray(game.review) && game.review[0] ? game.review[0] : "";
      const desc = first ? (first.length > 170 ? first.slice(0, 167).replace(/\s+\S*$/, "") + "…" : first)
        : `A série de ${game.titulo} no canal do Tiojoao${nota ? `, com ${nota}` : ""}. Assista à playlist completa.`;
      const img = await bestCover(game.capa);
      const url = `https://tiojoaoyt.com/reviews/${slug}`;
      const tags = [
        `<link rel="canonical" href="${url}">`,
        `<meta property="og:type" content="article">`,
        `<meta property="og:site_name" content="Tiojoao">`,
        `<meta property="og:locale" content="pt_BR">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(desc)}">`,
        `<meta property="og:url" content="${url}">`,
        img ? `<meta property="og:image" content="${esc(img)}">` : "",
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="theme-color" content="#0c0616">`,
        // dados estruturados: o Google entende que é uma review de jogo com nota de 0 a 10
        `<script type="application/ld+json">${JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Review",
          name: title,
          url,
          ...(img ? { image: img } : {}),
          itemReviewed: { "@type": "VideoGame", name: game.titulo },
          ...(game.nota != null ? { reviewRating: { "@type": "Rating", ratingValue: game.nota, bestRating: 10, worstRating: 0 } } : {}),
          ...(first ? { reviewBody: game.review.join("\n\n").slice(0, 2000) } : {}),
          ...(game.fim ? { datePublished: String(game.fim).slice(0, 10) } : {}),
          author: { "@type": "Person", name: "Tiojoao", url: `${SITE}/sobre` },
          publisher: { "@type": "Person", name: "Tiojoao", url: SITE },
        }).replace(/</g, "\\u003c")}</script>`,
      ].filter(Boolean).join("\n");
      html = html
        .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
        .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">\n${tags}`);
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=86400");
    res.statusCode = game ? 200 : 404;
    res.end(html);
  } catch (e) {
    console.error("review-page:", e.message);
    // se algo falhar, manda para a página normal (que funciona só com JavaScript)
    res.statusCode = 302; res.setHeader("Location", `/review?jogo=${encodeURIComponent(slug)}`); res.end();
  }
}
