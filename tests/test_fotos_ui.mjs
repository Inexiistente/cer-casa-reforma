#!/usr/bin/env node
/**
 * test_fotos_ui.mjs — regressão da UI de fotos do catálogo (zero dependências).
 *
 * Carrega app.js num sandbox Node (vm) com stubs mínimos de DOM e confere os
 * helpers puros e o markup gerado para a miniatura/tile e o modal do produto:
 *  - productPhotoHash aceita só hash8 [0-9a-f]; rejeita ausente/inválido;
 *  - productThumbUrl / productPhotoUrl apontam para assets/produtos;
 *  - buildSkuThumbHtml: com foto -> botão + tile do setor + <img> lazy/async
 *    56x56; sem foto -> só tile (sem <img>); escapa título/código;
 *  - buildProductModalHtml: foto maior + título/código/setor/preço/estoque,
 *    +1/+5 (data-modal-delta), WhatsApp e fechar; sem foto -> tile; escapa HTML.
 *
 * Uso: node tests/test_fotos_ui.mjs   (exit 0 = PASS, 1 = FAIL)
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadApp() {
  const noop = () => {};
  const fakeClassList = { add: noop, remove: noop, toggle: () => false, contains: () => false };
  const fakeEl = () => ({
    addEventListener: noop,
    removeEventListener: noop,
    setAttribute: noop,
    getAttribute: () => null,
    classList: fakeClassList,
    style: {},
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: noop,
    click: noop,
    remove: noop,
    closest: () => null,
  });
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Intl,
    Date,
    Math,
    JSON,
    Map,
    Set,
    RegExp,
    Number,
    String,
    Array,
    Object,
    Boolean,
    Promise,
    Error,
    encodeURIComponent,
    decodeURIComponent,
  };
  sandbox.window = {
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    innerWidth: 1440,
    addEventListener: noop,
    removeEventListener: noop,
    location: { protocol: "file:", hostname: "localhost" },
    CER_PRODUCTS: [],
  };
  sandbox.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener: noop,
    removeEventListener: noop,
    hidden: false,
    documentElement: { getAttribute: () => null, setAttribute: noop, removeAttribute: noop },
    fonts: { ready: Promise.resolve() },
    createElement: fakeEl,
    body: fakeEl(),
  };
  sandbox.location = sandbox.window.location;
  sandbox.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
  sandbox.requestAnimationFrame = () => 0;
  sandbox.cancelAnimationFrame = noop;
  sandbox.fetch = () => new Promise(() => {});
  sandbox.CSS = { escape: (s) => String(s) };

  vm.createContext(sandbox);
  const appSource = fs.readFileSync(path.join(SITE_DIR, "app.js"), "utf8");
  vm.runInContext(appSource, sandbox, { filename: "app.js" });
  return sandbox;
}

const app = loadApp();

function evalIn(code) {
  return vm.runInContext(code, app);
}
function hashOf(value) {
  app.__val = { f: value };
  return evalIn("productPhotoHash(__val)");
}
function thumbOf(product) {
  app.__p = product;
  return evalIn("productThumbUrl(__p)");
}
function photoOf(product) {
  app.__p = product;
  return evalIn("productPhotoUrl(__p)");
}
function titleOf(product) {
  app.__p = product;
  return evalIn("parseProductDisplay(__p).title");
}
function thumbHtml(product) {
  app.__p = product;
  return evalIn("buildSkuThumbHtml(__p)");
}
function modalHtml(product) {
  app.__p = product;
  return evalIn("buildProductModalHtml(__p)");
}

let total = 0;
let failures = 0;

function check(label, fn) {
  total++;
  try {
    const detail = fn();
    console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    failures++;
    console.log(`[FAIL] ${label} — ${err && err.message ? err.message : err}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function assertEqual(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${label}: esperado ${e}, obtido ${a}`);
}

// ---- dados sintéticos ----
const COM_FOTO = {
  c: "2795",
  n: "BUCHA PARA TIJOLO FURADO 6",
  u: "UN",
  p: 0.4,
  s: true,
  g: "Cimento, Blocos e Telhas",
  f: "a1b2c3d4",
};
const SEM_FOTO = {
  c: "8647",
  n: "CIMENTO BRANCO 1 KG",
  u: "UN",
  p: 8.1,
  s: false,
  g: "Cimento, Blocos e Telhas",
};
const F_INVALIDO = {
  c: "9001",
  n: "TORN. ESFERA 1/2",
  u: "UN",
  p: 20,
  s: true,
  g: "Banheiro e Cozinha",
  f: "XYZ",
};
const ESPECIAL = {
  c: 'A"1<2>',
  n: 'ARGAMASSA AC-2 (USO INTERNO) "X" <Y> & Z',
  u: "UN",
  p: 12.5,
  s: true,
  g: "Argamassas e Rejuntes",
  f: "0123abcd",
};

check("productPhotoHash aceita somente hash8 [0-9a-f]", () => {
  assertEqual(hashOf("a1b2c3d4"), "a1b2c3d4", "hash valido");
  assertEqual(hashOf("01234567"), "01234567", "hash com zero inicial");
  for (const bad of [undefined, null, "", "A1B2C3D4", "1234567", "123456789", "zzzzzzzz", "a1b2-c3d", 12345678, {}]) {
    assertEqual(hashOf(bad), null, `invalido ${String(bad)}`);
  }
  return "10 inválidos rejeitados";
});

check("productThumbUrl/productPhotoUrl apontam para assets/produtos", () => {
  assertEqual(thumbOf(COM_FOTO), "assets/produtos/a1b2c3d4-t.webp", "thumb");
  assertEqual(photoOf(COM_FOTO), "assets/produtos/a1b2c3d4.webp", "foto maior");
  assertEqual(thumbOf(SEM_FOTO), null, "sem foto (thumb)");
  assertEqual(photoOf(SEM_FOTO), null, "sem foto (grande)");
  assertEqual(thumbOf(F_INVALIDO), null, "f invalido (thumb)");
  assertEqual(photoOf(F_INVALIDO), null, "f invalido (grande)");
  return "";
});

check("miniatura com foto: botão + tile do setor + <img> lazy/async 56px", () => {
  const html = thumbHtml(COM_FOTO);
  const title = titleOf(COM_FOTO);
  assert(html.includes('class="sku-thumb"'), "classe sku-thumb");
  assert(!html.includes("is-tile"), "item com foto nao deve marcar is-tile");
  assert(html.includes('data-open-product="2795"'), "data-open-product");
  assert(html.includes("<svg"), "tile do setor (svg) atras da foto");
  assert(html.includes('src="assets/produtos/a1b2c3d4-t.webp"'), "src da miniatura");
  assert(html.includes('loading="lazy"'), "loading=lazy");
  assert(html.includes('decoding="async"'), "decoding=async");
  assert(html.includes('width="56"') && html.includes('height="56"'), "dimensoes 56x56");
  assert(html.includes('alt=""'), "alt vazio (botao tem aria-label)");
  assert(html.includes(`aria-label="Ver foto e detalhes de ${title}"`), "aria-label com titulo");
  return title;
});

check("miniatura sem foto: tile do setor, sem <img>", () => {
  const html = thumbHtml(SEM_FOTO);
  assert(html.includes("sku-thumb is-tile"), "marca is-tile");
  assert(!html.includes("<img"), "nao deve ter <img>");
  assert(html.includes("<svg"), "tile svg");
  assert(html.includes('data-open-product="8647"'), "data-open-product");
  assert(html.includes('aria-label="Ver foto e detalhes de '), "aria-label");
  return "";
});

check("miniatura escapa código e título (aspas / < > / &)", () => {
  const html = thumbHtml(ESPECIAL);
  assert(!html.includes("<y>"), "tag crua do titulo nao deve aparecer");
  assert(!html.includes('data-open-product="A"'), "codigo cru nao deve aparecer");
  assert(html.includes("A&quot;1&lt;2&gt;"), "codigo escapado");
  assert(html.includes("&lt;y&gt;"), "titulo escapado (< >)");
  assert(html.includes("&amp;"), "titulo escapado (&)");
  return "";
});

check("modal com foto: foto maior, dados, +1/+5, WhatsApp e fechar", () => {
  const html = modalHtml(COM_FOTO);
  const title = titleOf(COM_FOTO);
  assert(html.includes('class="product-modal"'), "card do modal");
  assert(html.includes('class="product-modal__img"'), "imagem grande");
  assert(html.includes('src="assets/produtos/a1b2c3d4.webp"'), "src da foto maior");
  assert(!html.includes("-t.webp"), "modal nao usa a miniatura");
  assert(html.includes(`alt="Foto de ${title}"`), "alt com titulo");
  assert(html.includes('id="productModalTitle"'), "id do titulo (aria-labelledby)");
  assert(html.includes(`>${title}</h3>`), "titulo");
  assert(html.includes("#2795"), "codigo");
  assert(html.includes("Cimento, Blocos e Telhas"), "setor");
  assert(html.includes("Pronta entrega"), "estoque");
  assert(html.includes("R$") && html.includes("0,40"), "preco BRL");
  assert(html.includes("/UN"), "unidade");
  assert(html.includes('data-modal-delta="1"'), "+1");
  assert(html.includes('data-modal-delta="5"'), "+5");
  assert(html.includes("https://wa.me/5531982926011?text="), "whatsapp");
  assert(html.includes('target="_blank"'), "whatsapp em nova aba");
  assert(html.includes("data-modal-close"), "botao fechar");
  assert(html.includes("product-tile"), "tile do setor atras da foto");
  return title;
});

check("modal sem foto / f inválido: tile do setor, sem imagem", () => {
  for (const p of [SEM_FOTO, F_INVALIDO]) {
    const html = modalHtml(p);
    assert(!html.includes("product-modal__img"), `nao deve ter img (${p.c})`);
    assert(html.includes("product-tile"), `tile do setor (${p.c})`);
    assert(html.includes("<svg"), `svg do setor (${p.c})`);
    assert(html.includes('data-modal-delta="1"'), `+1 (${p.c})`);
    assert(html.includes('data-modal-delta="5"'), `+5 (${p.c})`);
    assert(html.includes(p.s ? "Pronta entrega" : "Sob consulta"), `estoque (${p.c})`);
    assert(html.includes("data-modal-close"), `fechar (${p.c})`);
  }
  return "";
});

check("modal mostra specs extraídas do nome (chips)", () => {
  const html = modalHtml(ESPECIAL);
  assert(html.includes("product-modal__specs"), "container de specs");
  assert(html.includes("spec-chip"), "chip de spec");
  assert(html.includes("Uso interno") || html.includes("Uso Interno"), "spec extraida de (USO INTERNO)");
  return "";
});

check("modal escapa HTML de nome/código (sem quebrar atributos)", () => {
  const html = modalHtml(ESPECIAL);
  assert(!html.includes("<y>"), "tag crua do nome nao deve aparecer");
  assert(html.includes("&lt;y&gt;"), "nome escapado");
  assert(html.includes("#A&quot;1&lt;2&gt;"), "codigo escapado");
  assert(html.includes('alt="Foto de '), "alt presente");
  assert(!/href="[^"]*"X"/.test(html), "aspas do nome nao quebram o href do WhatsApp");
  return "";
});

check("modal +1/+5 usam botões type=button e WhatsApp abre em nova aba", () => {
  const html = modalHtml(COM_FOTO);
  assert(/<button class="q-add q-add--primary" type="button" data-modal-delta="1"/.test(html), "+1 type=button");
  assert(/<button class="q-add" type="button" data-modal-delta="5"/.test(html), "+5 type=button");
  assert(/rel="noopener"/.test(html), "rel=noopener");
  return "";
});

console.log("-".repeat(60));
if (failures === 0) {
  console.log(`PASS: ${total} checagens OK (tests/test_fotos_ui.mjs)`);
  process.exit(0);
} else {
  console.log(`FAIL: ${failures} de ${total} checagens falharam`);
  process.exit(1);
}
