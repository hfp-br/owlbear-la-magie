// Os desenhos do clima em SkSL, a linguagem de efeitos do Owlbear. Escritos para este plugin.
// Medida: 1.0 = um quadrado do mapa. Cores saem multiplicadas pela transparência.
const COMUM = `
uniform float time;
uniform vec2 size;
uniform mat3 view;
uniform float dpi;
uniform float largura;

// Preso a um mapa, "coord" vem em pixels da imagem, que não são os da cena: a largura
// do mapa em quadrados dá a medida certa. Na cena toda a largura é 0 e vale o dpi.
float quadrado() { return largura > 0.0 ? size.x / largura : dpi; }

// o relógio volta ao zero a cada 20 minutos para não perder precisão
float agora() { return mod(time, 1200.0); }
float acaso(vec2 p) {
  p = fract(p * vec2(0.1231, 0.4561) + vec2(0.137, 0.271));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 95.43);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
}
float nuvem(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * ruido(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s / 0.9375;
}
mat2 giro(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
// Com o mapa afastado, as partículas crescem em degraus para não sumirem.
vec2 quadrados(vec2 coord) {
  float px = max(length(view[0].xy) * dpi, 1.0);
  return coord / quadrado() / exp2(max(0.0, ceil(log2(20.0 / px))));
}
`;

// Cada forma devolve: x = força do corpo, y = halo, z = mistura entre as duas cores.
// "v" é a distância ao centro da partícula, em quadrados; "r" são sorteios dela.
const FORMAS_SKSL = {
  gota: {
    celula: "vec2(0.30, 2.6)", ritmo: "9.0", balanco: "0.0",
    corpo: `
      float cauda = clamp((v.y + 0.55) / 1.1, 0.0, 1.0);
      float larg = 0.030 * (0.35 + 0.65 * cauda);
      float dentro = step(abs(v.y), 0.55) * cauda;
      return vec3(smoothstep(larg, larg * 0.35, abs(v.x)) * dentro * 0.95, smoothstep(0.09, 0.0, abs(v.x)) * dentro * 0.5, r.x);`,
  },
  floco: {
    celula: "vec2(0.8, 0.8)", ritmo: "2.2", balanco: "0.16",
    corpo: `
      float raio = 0.035 + 0.05 * r.x;
      float d = length(v);
      return vec3(smoothstep(raio, raio * 0.35, d) * 0.95, smoothstep(0.2, 0.0, d) * 0.4, r.y);`,
  },
  cinza: {
    celula: "vec2(0.75, 0.75)", ritmo: "1.8", balanco: "0.14",
    corpo: `
      v = giro(r.y * 6.28 + tempo * (r.x - 0.5) * 2.0) * v;
      v.x /= 0.35 + 0.65 * abs(cos(tempo * (0.6 + r.x) + r.y * 6.28));
      float a = atan(v.y, v.x);
      float raio = (0.04 + 0.05 * r.x) * (1.0 + 0.30 * sin(a * 2.0 + r.y * 9.0) + 0.14 * sin(a * 5.0 + r.x * 20.0) + 0.10 * sin(a * 9.0 + r.y * 31.0));
      return vec3(smoothstep(raio, raio * 0.7, length(v)) * 0.9, smoothstep(0.18, 0.0, length(v)) * 0.25, r.y);`,
  },
  brasa: {
    celula: "vec2(0.9, 0.9)", ritmo: "2.6", balanco: "0.2",
    corpo: `
      float pisca = 0.55 + 0.45 * sin(tempo * (3.0 + 5.0 * r.x) + r.y * 40.0);
      float raio = 0.018 + 0.03 * r.x;
      float d = length(v);
      return vec3(smoothstep(raio, raio * 0.3, d) * pisca, pow(smoothstep(0.24, 0.0, d), 2.0) * pisca * 0.9, r.y);`,
  },
  petala: {
    celula: "vec2(1.1, 1.1)", ritmo: "2.4", balanco: "0.18",
    corpo: `
      v = giro(r.y * 6.28 + sin(tempo * (0.7 + r.x)) * 1.4 + tempo * (r.x - 0.5)) * v;
      v.x /= 0.3 + 0.7 * abs(cos(tempo * (0.8 + r.y) + r.x * 6.28));
      float comp = 0.10 + 0.06 * r.x;
      float u = clamp(v.y / comp * 0.5 + 0.5, 0.0, 1.0);
      float larg = comp * 0.95 * sqrt(u) * (1.0 - u) * 1.5;
      float corpo = smoothstep(larg, larg * 0.75, abs(v.x)) * step(abs(v.y), comp);
      return vec3(corpo * 0.95, smoothstep(0.25, 0.0, length(v)) * 0.25, clamp(r.y * 0.6 + (1.0 - u) * 0.5, 0.0, 1.0));`,
  },
  areia: {
    celula: "vec2(0.16, 1.5)", ritmo: "8.0", balanco: "0.0",
    corpo: `
      float comp = 0.12 + 0.3 * r.x;
      float ponta = smoothstep(comp, 0.0, abs(v.y));
      return vec3(smoothstep(0.016, 0.004, abs(v.x)) * ponta * 0.8, smoothstep(0.06, 0.0, abs(v.x)) * ponta * 0.35, r.y);`,
  },
  runa: {
    celula: "vec2(2.0, 2.0)", ritmo: "1.6", balanco: "0.2",
    corpo: `
      // haste e três riscos sorteados, como letra entalhada
      float vida = 0.5 + 0.5 * sin(tempo * (0.7 + r.x * 0.8) + r.y * 40.0);
      v = giro((r.x - 0.5) * 0.9) * v / (0.75 + 0.6 * r.y);
      float d = risco(v, vec2(0, -0.3), vec2(0, 0.3));
      for (int i = 0; i < 3; i++) {
        float k = float(i);
        float a = acaso(r * 91.0 + k * 3.7), b = acaso(r * 57.0 + k * 9.1);
        float lado = a < 0.5 ? -0.19 : 0.19;
        d = min(d, risco(v, vec2(0, -0.3 + 0.2 * k), vec2(lado, -0.3 + 0.2 * k + (b < 0.5 ? -0.14 : 0.14))));
      }
      return vec3(smoothstep(0.028, 0.012, d) * vida, pow(smoothstep(0.22, 0.0, d), 2.0) * vida * 0.7, r.y);`,
  },
  bolha: {
    celula: "vec2(1.0, 1.0)", ritmo: "1.6", balanco: "0.16",
    corpo: `
      float raio = 0.05 + 0.10 * r.x;
      float d = length(v);
      float aro = smoothstep(0.022, 0.0, abs(d - raio));
      float luz = smoothstep(raio * 0.35, 0.0, length(v + raio * 0.4));
      return vec3(max(aro * 0.8, luz) + 0.18 * step(d, raio), smoothstep(0.26, 0.0, d) * 0.25, r.y);`,
  },
};

const DIANTE = `
uniform vec3 cor1;
uniform vec3 cor2;
uniform vec3 cor3;
uniform vec2 direcao;
uniform float quantidade;
uniform float tamanho;
uniform float velocidade;
uniform float brilho;
uniform float nevoa;
uniform float raios;
uniform float camadas;

float risco(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
`;

const particulas = f => `
vec3 corpo(vec2 v, vec2 r, float tempo) {${f.corpo}
}
vec4 camada(vec2 p, float n) {
  float tempo = agora();
  float escala = pow(0.8, n);
  vec2 cel = ${f.celula};
  // eixo y segue o vento
  vec2 q = vec2(p.x * direcao.y - p.y * direcao.x, dot(p, direcao)) / tamanho / escala + n * 17.3;
  float col = floor(q.x / cel.x);
  float rc = acaso(vec2(col, n * 13.0 + 3.0));
  q.y += rc * cel.y * 7.0 - tempo * velocidade * ${f.ritmo} * (0.75 + 0.5 * rc) / tamanho;
  float lin = floor(q.y / cel.y);
  vec2 id = vec2(col, mod(lin, 512.0));
  if (acaso(id + n * 31.0) > quantidade) return vec4(0.0);
  vec2 r = vec2(acaso(id + 5.7 + n), acaso(id.yx + 11.3 + n));
  vec2 meio = (vec2(col, lin) + 0.5) * cel;
  meio.x += sin(tempo * (0.8 + r.x) + r.y * 6.28) * ${f.balanco};
  // desenha em pé, seja qual for o vento, menos o que é riscado por ele
  vec2 v = q - meio;
  ${f.ritmo === "9.0" || f.ritmo === "8.0" ? "" : "v = vec2(v.x * direcao.y + v.y * direcao.x, -v.x * direcao.x + v.y * direcao.y);"}
  vec3 c = corpo(v, r, tempo);
  float a = clamp(c.x + c.y * brilho, 0.0, 1.0) * (1.0 - 0.13 * n);
  vec3 cor = mix(cor1, cor2, c.z);
  cor = mix(cor, vec3(1.0), c.x * brilho * 0.45);
  return vec4(cor * a, a * (1.0 - 0.75 * brilho));
}`;

const RAIO = `
// clarão fraco e um risco torto, sorteados por região e por instante
vec4 raio(vec2 p) {
  const float LADO = 16.0;
  vec2 id = floor(p / LADO);
  float passo = agora() / 2.6 + acaso(id) * 5.0;
  float vez = floor(passo), idade = fract(passo) * 2.6;
  if (idade > 0.55 || acaso(id + vez * 1.7) > raios * 0.6) return vec4(0.0);
  vec2 v = giro(acaso(id + vez * 0.3 + 9.0) * 6.28) * (p - (id + 0.5) * LADO);
  float s = vez * 13.7 + id.x * 3.1;
  float torto = (ruido(vec2(v.y * 0.6, s)) - 0.5) * 3.2 + (ruido(vec2(v.y * 2.3, s + 4.0)) - 0.5) * 0.9 + (ruido(vec2(v.y * 7.0, s + 8.0)) - 0.5) * 0.22;
  float d = abs(v.x - torto);
  float ponta = smoothstep(6.0, 4.0, abs(v.y)) * smoothstep(7.8, 6.0, length(v));
  float some = pow(1.0 - idade / 0.55, 1.5);
  float luz = (smoothstep(0.07, 0.015, d) + 0.5 * exp(-d * 5.0) + 0.12 * exp(-d * 0.9)) * ponta * some;
  return vec4(mix(cor2, vec3(1.0), smoothstep(0.08, 0.0, d)) * luz, luz * 0.35);
}`;

const PRINCIPAL = tem => `
half4 main(float2 coord) {
  vec2 p = quadrados(coord);
  vec4 s = vec4(0.0);
  if (nevoa > 0.0) {
    vec2 anda = direcao * agora() * (0.12 + velocidade * 0.6);
    vec2 q = p * 0.22 - anda * 0.22;
    float n = nuvem(q + 1.4 * nuvem(q * 0.7 + anda * 0.05));
    float a = smoothstep(0.72 - nevoa * 0.55, 1.05 - nevoa * 0.25, n) * (0.35 + 0.6 * nevoa);
    s = vec4(cor3 * (0.8 + 0.4 * n) * a, a);
  }
  ${tem ? `for (int i = 0; i < 5; i++) {
    if (float(i) >= camadas) break;
    vec4 c = camada(p, float(i));
    s = c + s * (1.0 - c.a);
  }` : ""}
  if (raios > 0.0) { vec4 c = raio(p); s = c + s * (1.0 - c.a); }
  return half4(clamp(s, 0.0, 1.0));
}`;

/** Partículas, névoa e raios: vai por cima dos tokens. */
export const diante = forma => COMUM + DIANTE + (FORMAS_SKSL[forma] ? particulas(FORMAS_SKSL[forma]) : "") + RAIO + PRINCIPAL(!!FORMAS_SKSL[forma]);

/** Poças ou acúmulo: vai por baixo dos tokens. */
export const CHAO = `${COMUM}
uniform vec3 cor3;
uniform float chao;
uniform float ondas;
uniform float semente;
half4 main(float2 coord) {
  vec2 p = coord / quadrado() + semente;
  float n = nuvem(p * 0.75 + 0.5 * nuvem(p * 1.1) + 3.0) + 0.14 * (nuvem(p * 3.1) - 0.5);
  float lim = mix(0.80, 0.36, chao);
  float a = smoothstep(lim, lim + mix(0.22, 0.025, ondas), n);
  if (a <= 0.0) return half4(0.0);
  float borda = smoothstep(lim + 0.10, lim, n) * ondas;
  vec3 cor = cor3 * (1.0 - 0.35 * borda);
  float luz = 0.0;
  if (ondas > 0.0) {
    luz = smoothstep(0.62, 0.72, ruido(p * vec2(1.1, 2.6) + agora() * 0.15)) * 0.10;
    for (int i = 0; i < 2; i++) {
      vec2 q = p * 1.3 + float(i) * 4.7;
      vec2 id = floor(q);
      float passo = agora() * 0.9 + acaso(id) * 7.0;
      float r = fract(passo);
      vec2 c = id + 0.35 + 0.3 * vec2(acaso(id + floor(passo)), acaso(id.yx + floor(passo) + 3.0));
      luz += smoothstep(0.035, 0.0, abs(length(q - c) - r * 0.33)) * (1.0 - r) * 0.35;
    }
  }
  a *= mix(0.6, 0.78, ondas);
  return half4(vec4(min(cor + luz, vec3(1.0)) * a, a));
}`;

// O filtro são duas camadas por cima do mapa. A camada POST_PROCESS do Owlbear faria isso
// numa só, mas devolve a cena em resolução baixa e o mapa fica em blocos.

/** Troca a cor da cena e mantém a luz dela. Usa a mistura COLOR; cinza puro tira as cores. */
export const TOM = `
uniform vec3 corFiltro;
uniform float filtro;
uniform float cinza;
half4 main(float2 coord) {
  float a = 1.0 - (1.0 - cinza) * (1.0 - filtro);
  vec3 cor = mix(vec3(0.5), corFiltro, filtro / max(a, 0.001));
  return half4(vec4(cor * a, a));
}`;

/** Escurece tudo e fecha as bordas: as do mapa, se `preso`, ou as da tela. */
export const sombra = preso => `${COMUM}
uniform vec3 corFiltro;
uniform float escuro;
uniform float borda;
half4 main(float2 coord) {
  vec2 lugar = ${preso ? "coord" : "(vec3(coord, 1) * view).xy"} / size * 2.0 - 1.0;
  float longe = smoothstep(1.45 - borda * 0.75, 1.75 - borda * 0.35, length(lugar) + 0.12 * (nuvem(lugar * 2.0 + agora() * 0.08) - 0.5)) * min(1.0, borda * 1.5);
  float a = 1.0 - (1.0 - 0.8 * escuro) * (1.0 - longe);
  return half4(vec4(corFiltro * 0.16 * longe, a));
}`;

/** Troca barata do filtro no modo leve: só um véu de cor. */
export const VEU = `
uniform vec3 corFiltro;
uniform float forca;
half4 main(float2 coord) { return half4(vec4(corFiltro * forca, forca)); }`;
