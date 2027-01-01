import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url)));

// O Owlbear resolve caminhos a partir da raiz do domínio, então o manifesto
// precisa levar o caminho da pasta onde o plugin está publicado.
const manifesto = base => JSON.stringify({
  name: "La Magie",
  version,
  manifest_version: 1,
  description: "Vida, mana e condições do Códice direto no token.",
  icon: `${base}icone.svg`,
  background_url: `${base}fundo.html`,
  action: { title: "La Magie", icon: `${base}icone.svg`, popover: `${base}controle.html`, width: 400, height: 430 },
}, null, 2);

function manifestoOwlbear() {
  let base = "/";
  return {
    name: "manifesto-owlbear",
    configResolved(c) { base = c.base; },
    configureServer(s) {
      s.middlewares.use((req, res, next) => {
        if (req.url.split("?")[0] !== `${base}manifest.json`) return next();
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.end(manifesto(base));
      });
    },
    generateBundle() { this.emitFile({ type: "asset", fileName: "manifest.json", source: manifesto(base) }); },
  };
}

export default defineConfig({
  base: process.env.BASE_PLUGIN || "/",
  define: { __VERSAO__: JSON.stringify(version) },
  plugins: [manifestoOwlbear()],
  server: { port: 5190, strictPort: true, proxy: { "/La-Magie/": { target: "https://hfp-br.github.io", changeOrigin: true } }, cors: { origin: [/^https:\/\/([a-z0-9-]+\.)?owlbear\.rodeo$/, /^http:\/\/localhost(:\d+)?$/] } },
  build: { rollupOptions: { input: ["fundo.html", "painel.html", "controle.html", "ficha.html", "clima.html", "clima-menu.html"] } },
});
