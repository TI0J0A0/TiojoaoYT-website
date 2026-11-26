import { $ } from "../site.js";

// mostra o endereço que a pessoa tentou abrir
const p = decodeURIComponent(location.pathname);
if (p && p !== "/404" && p !== "/404.html") {
  const el = $("#nfPath");
  el.textContent = `Endereço procurado: ${p}`;
  el.hidden = false;
}
