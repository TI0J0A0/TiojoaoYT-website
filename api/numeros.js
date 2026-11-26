// GET /api/numeros — números do canal para a página /sobre
// Twitch: seguidores (API oficial). YouTube: inscritos, vídeos e visualizações (página pública "Sobre" do canal).
// Fica em cache por 6 h na CDN; se uma fonte falhar, o campo vem null e a página esconde o número.

const YT_CHANNEL = process.env.YOUTUBE_CHANNEL_ID || "UCpT-H-0kRTNbY6bQjK_hjJQ";

async function twitch() {
  const id = process.env.TWITCH_CLIENT_ID, secret = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) return {};
  const t = await (await fetch("https://id.twitch.tv/oauth2/token", { method: "POST",
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }) })).json();
  const h = (p) => fetch(`https://api.twitch.tv/helix/${p}`, { headers: { "Client-Id": id, Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json());
  const u = (await h(`users?login=${encodeURIComponent(process.env.TWITCH_LOGIN || "tiojoaoyt")}`)).data?.[0];
  if (!u) return {};
  const f = await h(`channels/followers?broadcaster_id=${u.id}`);
  return { seguidores: f.total ?? null, desde: u.created_at };
}

// "1,09 mil" → 1090 · "12,3 mi" → 12300000 · "159.538" → 159538
function num(txt) {
  if (!txt) return null;
  const m = txt.replace(/\s/g, " ").match(/([\d.,]+)\s*(mil|mi|M|K)?/);
  if (!m) return null;
  let n = m[2] ? parseFloat(m[1].replace(/\./g, "").replace(",", ".")) : parseInt(m[1].replace(/[.,]/g, ""), 10);
  if (m[2] === "mil" || m[2] === "K") n *= 1e3;
  if (m[2] === "mi" || m[2] === "M") n *= 1e6;
  return Math.round(n);
}

async function youtube() {
  const r = await fetch(`https://www.youtube.com/channel/${YT_CHANNEL}/about`, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36",
      "Accept-Language": "pt-BR,pt;q=0.9", Cookie: "CONSENT=YES+1; SOCS=CAI" },
  });
  if (!r.ok) throw new Error(`youtube ${r.status}`);
  const html = await r.text();
  const g = (k) => (html.match(new RegExp(`"${k}":"([^"]+)"`)) || [])[1];
  return { inscritos: num(g("subscriberCountText")), videos: num(g("videoCountText")), views: num(g("viewCountText")) };
}

export default async function handler(req, res) {
  const [tw, yt] = await Promise.all([
    twitch().catch((e) => { console.error("numeros twitch:", e.message); return {}; }),
    youtube().catch((e) => { console.error("numeros youtube:", e.message); return {}; }),
  ]);
  res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
  res.status(200).json({ twitch: tw, youtube: yt, atualizado: new Date().toISOString() });
}
