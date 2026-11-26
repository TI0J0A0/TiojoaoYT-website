import { $, esc, loadGames, revealScan } from "../site.js";

/* ---------- trajetória (datas conferidas nas APIs da Twitch e do YouTube e nas reviews do site) ---------- */
const TRAIL = [
  { ano: "2020", itens: [
    { t: "O canal nasce na Twitch", d: "A conta tiojoaoyt foi criada em 30 de julho." },
  ] },
  { ano: "2022", itens: [
    { t: "Chega o canal no YouTube", d: "Criado em 24 de abril, para guardar as séries e os melhores momentos das lives." },
    { t: "The Witcher 3, a primeira série", d: "Zerado de 10 a 26 de maio, com nota 8.", link: "/reviews/the-witcher-3-wild-hunt" },
  ] },
  { ano: "2025", itens: [
    { t: "As séries voltam com tudo", d: "Black Myth: Wukong (nota 8), No, I’m Not a Human e Little Nightmares, entre setembro e novembro.", link: "/reviews" },
  ] },
  { ano: "2026", itens: [
    { t: "GTA V e o primeiro 10", d: "GTA V entre julho e agosto (nota 8). Depois, The Last of Us levou a primeira nota 10 do canal.", link: "/reviews/the-last-of-us" },
    { t: "Onimusha e Phantom Blade Zero", d: "Em novembro, notas 8 e 9." },
    { t: "Site oficial no ar", d: "O tiojoaoyt.com estreou em 18 de novembro, com lives, vídeos, reviews e a loja de tjcoins.", now: true },
  ] },
];
$("#trail").innerHTML = TRAIL.map(y => `<li class="trail-year">
  <div class="ty-mark" aria-hidden="true"><span>${y.ano}</span></div>
  <div class="ty-items">${y.itens.map(i => `<${i.link ? `a href="${i.link}"` : "div"} class="ty-item cut${i.now ? " now" : ""}" data-reveal>
    <span class="ty-ano">${y.ano}</span><h3>${esc(i.t)}</h3><p>${esc(i.d)}</p>${i.link ? '<span class="ty-go">Ver →</span>' : ""}</${i.link ? "a" : "div"}>`).join("")}</div>
</li>`).join("");

/* ---------- números ---------- */
const fmt = n => n >= 1e6 ? (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi"
  : n >= 1e4 ? (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : n.toLocaleString("pt-BR");
function setNum(k, n){
  const el = $(`[data-n="${k}"]`); if (!el) return;
  if (n == null) { el.parentElement.hidden = true; return; }
  // conta de 0 até o valor quando aparece na tela
  const run = () => {
    const t0 = performance.now(), dur = 1100;
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(Math.round(n * e)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion:reduce)").matches) { el.textContent = fmt(n); return; }
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); run(); } }, { threshold: .4 });
  io.observe(el);
}
fetch("/api/numeros").then(r => r.ok ? r.json() : Promise.reject()).then(d => {
  setNum("tw", d.twitch?.seguidores); setNum("yt", d.youtube?.inscritos);
  setNum("vid", d.youtube?.videos); setNum("views", d.youtube?.views);
}).catch(() => ["tw", "yt", "vid", "views"].forEach(k => setNum(k, null)));
loadGames().then(g => {
  const comNota = g.filter(x => x.nota != null).length;
  setNum("jogos", g.length || null);
  if (g.length) $("#nowReviews").textContent = `${g.length} jogos no site, ${comNota} com nota. Cada um ganha texto, nota e a playlist completa.`;
}).catch(() => setNum("jogos", null));

revealScan();
