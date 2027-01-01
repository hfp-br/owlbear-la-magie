// Hospedeiro falso do Owlbear: responde ao protocolo de mensagens do SDK 3.1.
const DPI = 150, NS = "http://www.w3.org/2000/svg";
const token = (id, nome, x, y, cor, scale = 1, dono = "mestre") => ({
  id, name: nome, type: "IMAGE", layer: "CHARACTER", visible: true, locked: false, createdUserId: dono, zIndex: 1,
  lastModified: "", lastModifiedUserId: dono, position: { x, y }, rotation: 0, scale: { x: scale, y: scale }, metadata: {},
  image: { width: 300, height: 300, mime: "image/svg+xml", url: "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="${NS}" width="300" height="300"><circle cx="150" cy="150" r="146" fill="${cor}" stroke="#fff" stroke-width="8"/></svg>`) },
  grid: { dpi: 300, offset: { x: 150, y: 150 } }, text: { plainText: nome }, textItemType: "LABEL",
});
let itens = [
  { ...token("m1", "Praça", 450, 450, "#6b7a55", 3), layer: "MAP", zIndex: 0 },
  { ...token("m2", "Taverna", 1500, 450, "#7a6048", 3), layer: "MAP", zIndex: 0 },
  token("t1", "Rek'No Çöl", 225, 225, "#4d7c5a", 1, "jogador"),
  token("t2", "Goblin", 525, 225, "#7a8a3a"),
  token("t3", "Dragão", 450, 600, "#8c3b3b", 2),
];
let sala = {}, cena = {};
const clientes = [];
const copia = v => JSON.parse(JSON.stringify(v));

class Cliente {
  constructor(papel) {
    Object.assign(this, { papel, id: papel === "GM" ? "mestre" : "jogador", selecao: [], locais: [], quadros: new Map(), erros: [] });
    this.el = document.createElement("div");
    this.el.className = "cliente";
    this.el.innerHTML = `<h2>${papel === "GM" ? "Mestre" : "Jogador"}</h2><svg viewBox="0 0 900 900"></svg><div class="menu"></div>`;
    document.querySelector("#clientes").append(this.el);
    this.svg = this.el.querySelector("svg");
    this.svg.onpointerdown = e => { if (e.target === this.svg) this.selecionar([]); };
    this.abrir("/fundo.html", "fundo", this.el);
    this.abrir("/controle.html", "controle", this.el);
  }
  abrir(url, classe, pai) {
    const f = document.createElement("iframe"), ref = crypto.randomUUID();
    f.className = classe;
    f.src = `${url}${url.includes("?") ? "&" : "?"}obrref=${btoa(`${location.origin} sala`)}`;
    this.quadros.set(ref, { f, assinaturas: new Set() });
    f.onload = () => f.contentWindow.postMessage({ id: "OBR_READY", data: { ref, userId: this.id } }, "*");
    pai.append(f);
  }
  jogador() { return { id: this.id, name: this.id, role: this.papel, selection: this.selecao, color: "#fff", syncView: false, metadata: {}, connectionId: this.id }; }
  mensagem(canal, data, connectionId) {
    for (const q of this.quadros.values()) if (q.canais?.has(canal)) q.f.contentWindow?.postMessage({ id: `OBR_BROADCAST_MESSAGE_${canal}`, data: copia({ data, connectionId }) }, "*");
  }
  avisar(assinatura, evento, data) {
    for (const q of this.quadros.values()) if (q.assinaturas.has(assinatura)) q.f.contentWindow?.postMessage({ id: evento, data: copia(data) }, "*");
  }
  selecionar(ids) {
    this.selecao = ids;
    this.avisar("OBR_PLAYER", "OBR_PLAYER_EVENT_CHANGE", { player: this.jogador() });
    const menu = this.el.querySelector(".menu");
    for (const [ref, q] of this.quadros) if (q.f.className === "painel") { q.f.remove(); this.quadros.delete(ref); }
    if (ids.length && this.menu) {
      const fundo = [...this.quadros.values()].find(q => q.f.className === "fundo");
      const context = copia({ items: itens.filter(i => ids.includes(i.id)), selectionBounds: {} });
      fundo.f.contentWindow.postMessage({ id: "OBR_CONTEXT_MENU_EVENT_CLICK", data: { id: this.menu.id, elementId: "x", context } }, "*");
    }
    this.desenhar();
  }
  responder(id, d, q) {
    const r = {
      OBR_PLAYER_GET_ROLE: () => ({ role: this.papel }),
      OBR_PLAYER_GET_SELECTION: () => ({ selection: this.selecao }),
      OBR_SCENE_GET_METADATA: () => ({ metadata: cena }),
      OBR_SCENE_SET_METADATA: () => { cena = { ...cena, ...d.update }; for (const c of clientes) c.avisar("OBR_SCENE_METADATA", "OBR_SCENE_METADATA_EVENT_CHANGE", { metadata: cena }); return {}; },
      OBR_BROADCAST_SUBSCRIBE: () => { (q.canais ??= new Set()).add(d.channel); return null; },
      OBR_BROADCAST_SEND_MESSAGE: () => { for (const c of clientes) if (c !== this) c.mensagem(d.channel, d.data, this.id); return {}; },
      OBR_ACTION_SET_BADGE_TEXT: () => { this.selo = d.badgeText; return {}; },
      OBR_PLAYER_SELECT: () => { this.selecao = d.items; this.desenhar(); return {}; },
      OBR_VIEWPORT_GET_SCALE: () => ({ scale: 1 }),
      OBR_VIEWPORT_ANIMATE_TO: () => { this.camera = d.transform; return {}; },
      OBR_SCENE_ITEMS_GET_ITEM_BOUNDS: () => { const { x, y } = itens.find(i => i.id === d.ids[0]).position; return { bounds: { center: { x, y } } }; },
      OBR_ACTION_SET_HEIGHT: () => ({}),
      OBR_VIEWPORT_GET_WIDTH: () => ({ width: 1300 }),
      OBR_ROOM_GET_METADATA: () => ({ metadata: sala }),
      OBR_ROOM_SET_METADATA: () => { sala = { ...sala, ...d.update }; for (const c of clientes) c.avisar("OBR_ROOM_METADATA", "OBR_ROOM_METADATA_EVENT_CHANGE", { metadata: sala }); return {}; },
      OBR_PARTY_GET_PLAYERS: () => ({ players: clientes.filter(c => c !== this).map(c => c.jogador()) }),
      OBR_NOTIFICATION_SHOW: () => { this.notas = [...this.notas ?? [], d.message]; return { id: "n" }; },
      OBR_MODAL_OPEN: () => { const u = new URL(d.url); this.abrir(u.pathname + u.search, "janela", document.body); return {}; },
      OBR_MODAL_CLOSE: () => { for (const [k, x] of this.quadros) if (x.f.className === "janela") { x.f.remove(); this.quadros.delete(k); } return {}; },
      OBR_VIEWPORT_GET_HEIGHT: () => ({ height: 900 }),
      OBR_POPOVER_OPEN: () => { const u = new URL(d.url); this.abrir(u.pathname + u.search, "painel", this.el.querySelector(".menu")); return {}; },
      OBR_SCENE_IS_READY: () => ({ ready: true }),
      OBR_SCENE_GRID_GET_DPI: () => ({ dpi: DPI }),
      OBR_THEME_GET_THEME: () => ({ theme: { mode: "DARK", text: { primary: "#fff", secondary: "rgba(255,255,255,.7)", disabled: "#888" }, background: { default: "#222639", paper: "#333" } } }),
      OBR_CONTEXT_MENU_CREATE: () => { if (d.id.endsWith("/menu")) this.menu = d; return {}; },
      OBR_SCENE_ITEMS_GET_ALL_ITEMS: () => ({ items: itens }),
      OBR_SCENE_ITEMS_GET_ITEMS: () => ({ items: itens.filter(i => d.ids.includes(i.id)) }),
      OBR_SCENE_ITEMS_UPDATE_ITEMS: () => {
        if (this.papel !== "GM" && d.updates.some(u => itens.find(i => i.id === u.id).createdUserId !== this.id)) throw { error: { name: "PermissionError" } };
        mudarCena(d.updates); return {};
      },
      OBR_SCENE_LOCAL_GET_ALL_ITEMS: () => ({ items: this.locais }),
      OBR_SCENE_LOCAL_GET_ITEMS: () => ({ items: this.locais.filter(i => d.ids.includes(i.id)) }),
      OBR_SCENE_LOCAL_ADD_ITEMS: () => { this.locais.push(...d.items); this.desenhar(); return {}; },
      OBR_SCENE_LOCAL_DELETE_ITEMS: () => { this.locais = this.locais.filter(i => !d.ids.includes(i.id)); this.desenhar(); return {}; },
      OBR_SCENE_LOCAL_UPDATE_ITEMS: () => { this.locais = this.locais.map(i => ({ ...i, ...d.updates.find(u => u.id === i.id) })); this.desenhar(); return {}; },
    }[id];
    if (r) return r();
    if (id.endsWith("_SUBSCRIBE")) { q.assinaturas.add(id.replace("_SUBSCRIBE", "")); return null; }
    throw { error: { name: "NaoSimulado", message: id } };
  }
  desenhar() {
    const no = (tag, a, t) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; };
    this.svg.replaceChildren();
    for (const i of itens) {
      if (!i.visible && this.papel !== "GM") continue;
      const k = DPI / i.grid.dpi * i.scale.x;
      const g = no("image", { href: i.image.url, x: i.position.x - i.grid.offset.x * k, y: i.position.y - i.grid.offset.y * k, width: i.image.width * k, height: i.image.height * k, "data-token": i.id, opacity: i.visible ? 1 : .5, transform: `rotate(${i.rotation} ${i.position.x} ${i.position.y})` });
      this.svg.append(g);
      if (this.selecao.includes(i.id)) this.svg.append(no("rect", { x: i.position.x - 150 * k, y: i.position.y - 150 * k, width: 300 * k, height: 300 * k, fill: "none", stroke: "#fff", "stroke-dasharray": 8 }));
      g.onpointerdown = e => {
        const p0 = [e.clientX, e.clientY], de = { ...i.position }, zoom = 900 / this.svg.clientWidth; let andou = false;
        onpointermove = m => { const dx = (m.clientX - p0[0]) * zoom, dy = (m.clientY - p0[1]) * zoom; if (andou || Math.hypot(dx, dy) > 6) { andou = true; mudarCena([{ id: i.id, position: { x: de.x + dx, y: de.y + dy } }]); } };
        onpointerup = () => { onpointermove = onpointerup = null; if (!andou) this.selecionar(e.shiftKey ? [...new Set([...this.selecao, i.id])] : [i.id]); };
      };
      g.onwheel = e => { e.preventDefault(); const s = Math.max(.5, i.scale.x + (e.deltaY < 0 ? .5 : -.5)); mudarCena([{ id: i.id, scale: { x: s, y: s } }]); };
    }
    // o clima só aparece no Owlbear; para ver sem ele, scripts/ver-clima.mjs
    for (const l of [...this.locais].filter(l => l.type !== "EFFECT").sort((a, b) => a.zIndex - b.zIndex)) {
      if (!l.visible && this.papel !== "GM") continue;
      const { x, y } = l.position, c = { "data-peca": l.name, "pointer-events": "none" };
      if (l.shapeType === "CIRCLE") { this.svg.prepend(no("circle", { ...c, cx: x, cy: y, r: l.width / 2, fill: l.style.fillColor, "fill-opacity": l.style.fillOpacity, stroke: l.style.strokeColor, "stroke-width": l.style.strokeWidth })); continue; }
      if (l.type === "SHAPE") this.svg.append(no("rect", { ...c, x, y, width: l.width, height: l.height, fill: l.style.fillColor, "fill-opacity": l.style.fillOpacity }));
      if (l.type === "IMAGE") { const k = DPI / l.grid.dpi; this.svg.append(no("image", { ...c, href: l.image.url, x, y, width: l.image.width * k, height: l.image.height * k })); }
      if (l.type === "TEXT") { const s = l.text.style; this.svg.append(no("text", { ...c, x: x + l.text.width / 2, y: y + l.text.height / 2, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "Roboto, sans-serif", "font-size": s.fontSize, "font-weight": s.fontWeight, fill: s.fillColor, stroke: s.strokeColor, "stroke-width": s.strokeWidth, "paint-order": "stroke" }, l.text.plainText)); }
    }
  }
}

function mudarCena(updates) {
  for (const u of updates) {
    const antes = itens.find(i => i.id === u.id);
    if (u.position) for (const c of clientes) for (const l of c.locais) if (l.attachedTo === u.id)
      l.position = { x: l.position.x + u.position.x - antes.position.x, y: l.position.y + u.position.y - antes.position.y };
    itens = itens.map(i => i.id === u.id ? { ...i, ...copia(u) } : i);
  }
  for (const c of clientes) { c.avisar("OBR_SCENE_ITEMS", "OBR_SCENE_ITEMS_EVENT_CHANGE", { items: itens }); c.desenhar(); }
}

addEventListener("message", e => {
  const { id, data, ref, nonce } = e.data ?? {};
  for (const c of clientes) {
    const q = c.quadros.get(ref);
    if (!q) continue;
    let resposta, sufixo = "RESPONSE";
    try { resposta = c.responder(id, data, q); } catch (erro) { resposta = erro; sufixo = "ERROR"; c.erros.push(erro.error ?? String(erro)); }
    if (nonce) e.source?.postMessage({ id: `${id}_${sufixo}${nonce}`, data: copia(resposta) }, "*");
  }
});
clientes.push(new Cliente("GM"), new Cliente("PLAYER"));
clientes.forEach(c => c.desenhar());
window.mesa = { clientes, mudarCena, get itens() { return itens; }, tirar(id) { itens = itens.filter(i => i.id !== id); mudarCena([]); } };
