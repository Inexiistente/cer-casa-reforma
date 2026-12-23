#!/usr/bin/env node
/**
 * test_cards_ui.mjs - regressão dos cards do catálogo (zero dependências).
 *
 * Carrega app.js num sandbox Node (vm) e confere:
 *  - regra de oferta: "PROMOÇÃO" no nome + campo `d` (preço regular anterior),
 *    percentual arredondado, faixa só em oferta; em promoção o `p` do ERP já é
 *    o valor à vista no Pix: "de R$ d" riscado, preço principal em vermelho =
 *    valor do Pix (com marca "no Pix", sem linha Pix separada e sem selo
 *    "−10%") e parcelas sobre o preço original (`d`);
 *  - itens normais: Pix com 10% de desconto arredondado para o múltiplo de
 *    R$ 0,10 mais próximo (meio sobe), omitido quando não fica abaixo do preço
 *    cheio; parcelamento até 10x com parcela mínima R$ 5 sobre o preço cheio;
 *  - unidade: "cada" para UN, "/UNIDADE" para as demais;
 *  - parseProductDisplay remove "PROMOÇÃO" do título sem afetar a busca;
 *  - markup do card (oferta/normal/sem d/sem estoque/na lista), controles,
 *    stepper, consulta no WhatsApp, escape de HTML e destaque da busca.
 *
 * Uso: node tests/test_cards_ui.mjs   (exit 0 = PASS, 1 = FAIL)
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
function call(fn, product) {
  app.__p = product;
  return evalIn(`${fn}(__p)`);
}
function callStr(fn, value) {
  app.__s = value;
  return evalIn(`${fn}(__s)`);
}
function cardHtml(product, query = "", qtyIn = 0) {
  app.__p = product;
  app.__q = query;
  app.__n = qtyIn;
  return evalIn("buildSkuCardHtml(__p, __q, __n)");
}
function controlsHtml(product, qtyIn) {
  app.__p = product;
  app.__n = qtyIn;
  return evalIn("buildSkuControlsHtml(__p, __n)");
}
function titleOf(product) {
  app.__p = product;
  return evalIn("parseProductDisplay(__p).title");
}
function matches(product, query) {
  app.__p = product;
  app.__q = query;
  return evalIn("productMatchesQuery(__p, __q)");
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
    console.log(`[PASS] ${label}${detail ? ` - ${detail}` : ""}`);
  } catch (err) {
    failures++;
    console.log(`[FAIL] ${label} - ${err && err.message ? err.message : err}`);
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
const PROMO = {
  c: "0649",
  n: "CIMENTO CP3 32 liz PROMOÇÃO",
  u: "UN",
  p: 33.9,
  s: true,
  g: "Cimento, Blocos e Telhas",
  f: "d85f1db3",
  d: 37.9,
};
const PROMO_SEM_D = {
  c: "0700",
  n: "TINTA ACRILICA PROMOÇÃO",
  u: "UN",
  p: 99.9,
  s: true,
  g: "Tintas",
};
const PROMO_D_INVALIDO = {
  c: "0701",
  n: "ARGAMASSA AC-2 PROMOÇÃO",
  u: "UN",
  p: 20,
  s: true,
  g: "Argamassas e Rejuntes",
  d: 18,
};
const NORMAL = {
  c: "2795",
  n: "BUCHA PARA TIJOLO FURADO 6",
  u: "UN",
  p: 12.5,
  s: true,
  g: "Cimento, Blocos e Telhas",
  f: "a1b2c3d4",
};
const BARATO = {
  c: "0019",
  n: "ABRAÇADEIRA NYLON 140X3.5",
  u: "UN",
  p: 0.4,
  s: true,
  g: "Parafusos e Fixação",
};
const METRO = {
  c: "0702",
  n: "CABO FLEXIVEL 2,5MM",
  u: "MT",
  p: 7.4,
  s: true,
  g: "Elétrica e Iluminação",
};
const SEM_ESTOQUE = {
  c: "8647",
  n: "CIMENTO BRANCO 1 KG",
  u: "UN",
  p: 8.1,
  s: false,
  g: "Cimento, Blocos e Telhas",
};
const ESPECIAL = {
  c: 'A"1<2>',
  n: 'ARGAMASSA AC-2 (USO INTERNO) "X" <Y> & Z',
  u: "UN",
  p: 12.5,
  s: false,
  g: "Argamassas e Rejuntes",
  f: "0123abcd",
};

check("isPromoName reconhece PROMOÇÃO/PROMOÇÕES como palavra (sem acento/caixa)", () => {
  for (const nome of ["CIMENTO PROMOÇÃO", "promocao", "TINTA Promoções", "PROMOÇÃO.", "X PROMOÇÃO Y"]) {
    assert(callStr("isPromoName", nome) === true, `deveria ser promo: ${nome}`);
  }
  for (const nome of ["CIMENTO CP3", "PROMO", "PROMOCIONAL", "PROMOÇÃOX", "", null]) {
    assert(callStr("isPromoName", nome) === false, `nao deveria ser promo: ${String(nome)}`);
  }
  return "";
});

check("promoInfo: oferta com d válido, sem d, d inválido e item normal", () => {
  assertEqual(call("promoInfo", PROMO), { isPromo: true, de: 37.9, pct: 11 }, "0649");
  assertEqual(call("promoInfo", PROMO_SEM_D), { isPromo: true, de: null, pct: null }, "promo sem d");
  assertEqual(call("promoInfo", PROMO_D_INVALIDO), { isPromo: true, de: null, pct: null }, "promo com d <= p");
  assertEqual(call("promoInfo", NORMAL), { isPromo: false, de: null, pct: null }, "normal");
  assertEqual(call("promoInfo", { ...NORMAL, n: "X PROMOÇÃO", d: 15 }), { isPromo: true, de: 15, pct: 17 }, "d valido em item promo");
  assertEqual(call("promoInfo", { ...NORMAL, d: 15 }), { isPromo: false, de: null, pct: null }, "d ignorado sem PROMOÇÃO");
  return "pct = round((de - p) / de * 100)";
});

check("pixPrice: itens normais 10% off arredondado (meio sobe); promoção já é o Pix", () => {
  assertEqual(call("pixPrice", PROMO), 33.9, "promocao: p do ERP ja e o valor no Pix");
  assertEqual(call("pixPrice", BARATO), 0.4, "0.40 -> 0.36 -> 0.40");
  assertEqual(call("pixPrice", NORMAL), 11.3, "12.50 -> 11.25 -> 11.30");
  assertEqual(call("pixPrice", SEM_ESTOQUE), 7.3, "8.10 -> 7.29 -> 7.30");
  assertEqual(call("pixPrice", { ...NORMAL, p: 2266.6 }), 2039.9, "2266.60 -> 2039.94 -> 2039.90");
  assertEqual(call("pixPrice", { ...NORMAL, p: 26.55 }), 23.9, "26.55 -> 23.895 -> 23.90");
  assertEqual(call("pixPrice", { ...NORMAL, p: 1.5 }), 1.4, "1.50 -> 1.35 -> 1.40");
  assertEqual(call("pixPrice", { ...NORMAL, p: 0.45 }), 0.4, "0.45 -> 0.405 -> 0.40");
  assertEqual(call("pixPrice", { ...NORMAL, p: 0.5 }), 0.5, "0.50 -> 0.45 -> 0.50");
  assertEqual(call("pixPrice", { ...NORMAL, p: 0.29 }), 0.3, "0.29 -> 0.261 -> 0.30");
  assertEqual(call("pixPrice", { ...NORMAL, p: 0.57 }), 0.5, "0.57 -> 0.513 -> 0.50");
  assertEqual(call("pixPrice", { ...NORMAL, p: 0.35 }), 0.3, "0.35 -> 0.315 -> 0.30");
  assertEqual(call("pixPrice", { ...NORMAL, p: 1.15 }), 1.0, "1.15 -> 1.035 -> 1.00");
  assertEqual(call("pixPrice", { ...NORMAL, p: 4.05 }), 3.6, "4.05 -> 3.645 -> 3.60");
  assertEqual(call("pixPrice", { ...NORMAL, p: 10.05 }), 9.0, "10.05 -> 9.045 -> 9.00");
  return "";
});

check("fullPrice: promoção com d válido usa d como cheio; demais usam p", () => {
  assertEqual(call("fullPrice", PROMO), 37.9, "promocao: d=37.90 e o cheio");
  assertEqual(call("fullPrice", PROMO_SEM_D), 99.9, "promocao sem d: p");
  assertEqual(call("fullPrice", PROMO_D_INVALIDO), 20, "promocao com d invalido: p");
  assertEqual(call("fullPrice", { ...PROMO, d: 37.9, p: 40 }), 40, "d <= p invalido: p");
  assertEqual(call("fullPrice", NORMAL), 12.5, "normal: p");
  assertEqual(call("fullPrice", BARATO), 0.4, "barato: p");
  return "";
});

check("pixInfo: promoção mostra p (Pix) quando há d válido; normal só se arredondado < cheio", () => {
  assertEqual(call("pixInfo", PROMO), { value: 33.9 }, "promocao: Pix = p (33.90) < cheio d (37.90)");
  assertEqual(call("pixInfo", PROMO_SEM_D), null, "promocao sem d: sem cheio conhecido -> sem linha Pix");
  assertEqual(call("pixInfo", PROMO_D_INVALIDO), null, "promocao com d invalido -> sem linha Pix");
  assertEqual(call("pixInfo", NORMAL), { value: 11.3 }, "12.50");
  assertEqual(call("pixInfo", BARATO), null, "0.40 empata (0.36 -> 0.40)");
  for (const preco of [0.2, 0.3, 0.4, 0.5]) {
    assertEqual(call("pixInfo", { ...NORMAL, p: preco }), null, `${preco} empata`);
  }
  assertEqual(call("pixInfo", { ...NORMAL, p: 0.39 }), null, "0.39 arredonda para 0.40 (acima)");
  assertEqual(call("pixInfo", { ...NORMAL, p: 0.45 }), { value: 0.4 }, "0.45 ainda tem desconto");
  assertEqual(call("pixInfo", { ...NORMAL, p: 0 }), null, "preco 0 nao quebra");
  assertEqual(call("pixInfo", { ...NORMAL, p: -5 }), null, "preco negativo nao quebra");
  assertEqual(call("pixInfo", {}), null, "p ausente nao quebra");
  return "";
});

check("installmentsInfo: até 10x, parcela mínima R$ 5, só com N >= 2", () => {
  assertEqual(call("installmentsInfo", BARATO), null, "0.40 sem parcelas");
  assertEqual(call("installmentsInfo", SEM_ESTOQUE), null, "8.10 sem parcelas");
  assertEqual(call("installmentsInfo", METRO), null, "7.40 sem parcelas");
  assertEqual(call("installmentsInfo", { ...NORMAL, p: 9.99 }), null, "9.99 sem parcelas");
  assertEqual(call("installmentsInfo", { ...NORMAL, p: 5 }), null, "5.00 sem parcelas (1x abaixo do minimo)");
  assertEqual(call("installmentsInfo", { ...NORMAL, p: 10 }), { n: 2, value: 5 }, "10.00");
  assertEqual(call("installmentsInfo", NORMAL), { n: 2, value: 6.25 }, "12.50");
  assertEqual(call("installmentsInfo", PROMO), { n: 7, value: 5.41 }, "promocao: cheio 37.90 -> 7x de 5.41");
  assertEqual(call("installmentsInfo", PROMO_SEM_D), { n: 10, value: 9.99 }, "promocao sem d: fallback p 99.90");
  assertEqual(call("installmentsInfo", PROMO_D_INVALIDO), { n: 4, value: 5 }, "promocao com d invalido: p 20.00");
  assertEqual(call("installmentsInfo", { ...NORMAL, p: 55 }), { n: 10, value: 5.5 }, "55.00 limita a 10x");
  assertEqual(call("installmentsInfo", { ...NORMAL, p: 2266.6 }), { n: 10, value: 226.66 }, "2266.60");
  return "";
});

check("productUnitLabel: UN vira 'cada', outras unidades viram /UNIDADE", () => {
  assertEqual(callStr("productUnitLabel", "UN"), "cada", "UN");
  assertEqual(callStr("productUnitLabel", "un"), "cada", "un");
  assertEqual(callStr("productUnitLabel", "MT"), "/MT", "MT");
  assertEqual(callStr("productUnitLabel", "KG"), "/KG", "KG");
  assertEqual(callStr("productUnitLabel", "UNIDADE"), "/UNIDADE", "UNIDADE nao vira cada");
  assertEqual(callStr("productUnitLabel", ""), "", "vazia nao mostra barra solta");
  return "";
});

check("parseProductDisplay tira PROMOÇÃO do título sem afetar a busca", () => {
  const title = titleOf(PROMO);
  assert(!/promo[çc][aã]o/i.test(title), `titulo ainda contem Promoção: ${title}`);
  assert(/cimento/i.test(title), `titulo sem Cimento: ${title}`);
  assert(!/\s{2,}/.test(title) && title === title.trim(), `espacos sobrando: "${title}"`);
  assert(matches(PROMO, "promocao") === true, "busca por promocao continua achando pelo nome do ERP");
  assert(matches(PROMO, "cimento") === true, "busca por cimento");
  assert(matches(PROMO, "#0649") === true, "busca por código");
  return title;
});

check("card de oferta (0649): faixa −11%, de R$ 37,90, R$ 33,90 em vermelho no Pix, 7x de R$ 5,41", () => {
  const html = cardHtml(PROMO);
  assert(html.includes('class="sku-card is-promo"'), "classes is-promo");
  assert(html.includes('data-code="0649"'), "data-code");
  assert(html.includes('class="sku-offer"'), "faixa de oferta");
  assert(html.includes("OFERTA") && html.includes("−11%"), "OFERTA −11%");
  assert(html.includes('class="sku-de"') && html.includes("de R$") && html.includes("37,90"), "'de R$ 37,90' riscado (preco original)");
  assert(html.includes('<span class="sku-price">') && html.includes("33,90") && html.includes("cada"), "preco principal R$ 33,90 cada (valor do Pix)");
  assert(html.includes('<small class="sku-price__pix">no Pix</small>'), "marca 'no Pix' no preco principal");
  assert(!html.includes("sku-pix") && !html.includes("à vista no Pix"), "sem linha Pix separada em promocao");
  assert(!html.includes("sku-pix__badge") && !html.includes("10% de desconto no Pix"), "sem selo -10%");
  assert(html.includes("até 7x de") && html.includes("5,41") && html.includes("sem juros"), "parcelas sobre o original: até 7x de R$ 5,41");
  assert(html.includes('class="sku-add"') && html.includes('data-delta="1"'), "botao adicionar +1");
  assert(html.includes("Adicionar à minha lista"), "rotulo do botao");
  assert(html.includes("Pronta entrega") && html.includes("#0649"), "estoque/codigo");
  assert(!/promo[çc][aã]o/i.test(html), "card nao exibe a palavra PROMOÇÃO");
  return "";
});

check("card normal: sem faixa, preço escuro, 'cada' para UN e /MT para metro", () => {
  const barato = cardHtml(BARATO);
  assert(barato.includes('class="sku-card"'), "classes exatas");
  assert(!barato.includes("sku-offer") && !barato.includes("sku-de"), "sem oferta/de");
  assert(!barato.includes("sem juros"), "0.40 nao tem parcelas");
  assert(barato.includes("sku-price") && barato.includes("0,40") && barato.includes("cada"), "preco 0,40 cada");
  assert(!barato.includes("sku-pix") && !barato.includes("à vista no Pix"), "0.40 sem linha Pix (arredonda para o preco)");
  assert(barato.includes("Adicionar à minha lista"), "CTA");

  const metro = cardHtml(METRO);
  assert(metro.includes("/MT") && !metro.includes("cada"), "unidade MT");
  assert(!metro.includes("sem juros"), "7.40 nao tem parcelas");

  const normal = cardHtml(NORMAL);
  assert(normal.includes("até 2x de") && normal.includes("6,25") && normal.includes("sem juros"), "12.50 em 2x");
  assert(normal.includes("11,30") && normal.includes("à vista no Pix"), "Pix 11,30");
  return "";
});

check("card em promoção sem d válido: faixa OFERTA sem %, sem 'de', preço no Pix e sem linha Pix", () => {
  for (const p of [PROMO_SEM_D, PROMO_D_INVALIDO]) {
    const html = cardHtml(p);
    assert(html.includes('class="sku-card is-promo"'), `is-promo (${p.c})`);
    assert(html.includes('class="sku-offer"') && html.includes("OFERTA"), `faixa (${p.c})`);
    assert(!html.includes("sku-offer__pct"), `sem pct (${p.c})`);
    assert(!html.includes("sku-de"), `sem 'de' (${p.c})`);
    assert(!html.includes("sku-pix") && !html.includes("à vista no Pix"), `sem linha Pix separada (${p.c})`);
    assert(html.includes('<small class="sku-price__pix">no Pix</small>'), `marca 'no Pix' no preco (${p.c})`);
  }
  const semD = cardHtml(PROMO_SEM_D);
  assert(semD.includes("99,90") && semD.includes("até 10x de") && semD.includes("9,99"), "PROMO_SEM_D: preco/parcelas sobre p (fallback)");
  return "";
});

check("card sem estoque: 'Sob consulta' + link WhatsApp + tile sem foto", () => {
  const html = cardHtml(SEM_ESTOQUE);
  assert(html.includes('class="sku-card is-out"'), "classe is-out");
  assert(html.includes("sku-card__media is-tile"), "tile sem foto");
  assert(html.includes("Sob consulta") && html.includes("sku-stock--out"), "estoque");
  assert(html.includes('class="q-consult"') && html.includes("https://wa.me/5531982926011?text="), "link consulta");
  assert(html.includes('target="_blank"') && html.includes('rel="noopener"'), "link nova aba");
  assert(html.includes('class="sku-add"'), "ainda permite adicionar");
  return "";
});

check("card na lista: stepper − qty + no lugar do botão (sem +5/+10 no card)", () => {
  const html = cardHtml(NORMAL, "", 3);
  assert(html.includes("sku-card in-slip") || html.includes("in-slip"), "classe in-slip");
  assert(html.includes('class="step-pill"'), "step-pill");
  assert(html.includes('class="step-pill__qty">3<'), "quantidade 3");
  assert(html.includes('data-delta="-1"') && html.includes('data-delta="1"'), "botoes -1/+1");
  assert(!html.includes('class="sku-add"'), "sem botao adicionar quando na lista");
  assert(!html.includes(">+5<") && !html.includes(">+10<"), "sem atalhos +5/+10 no card");

  const off = controlsHtml(NORMAL, 0);
  assert(off.includes('class="sku-add"') && !off.includes("step-pill"), "controles fora da lista");
  const on = controlsHtml(NORMAL, 2);
  assert(on.includes('class="step-pill"') && on.includes('step-pill__qty">2<') && !on.includes("sku-add"), "controles na lista");
  return "";
});

check("card escapa HTML, destaca busca e não quebra o link do WhatsApp", () => {
  const html = cardHtml(ESPECIAL);
  assert(!html.includes("<y>"), "tag crua do nome");
  assert(html.includes("&lt;y&gt;") && html.includes("&amp;"), "nome escapado");
  assert(html.includes('data-code="A&quot;1&lt;2&gt;"'), "codigo escapado");
  assert(html.includes('class="q-consult"'), "consulta presente (sem estoque)");
  assert(!/href="[^"]*"X"/.test(html), "aspas do nome nao quebram href");
  assert(!/data-open-product="A"/.test(html), "codigo cru em atributo");

  const hl = cardHtml(NORMAL, "bucha");
  assert(hl.includes('<mark class="hl">Bucha</mark>'), "destaque da busca no titulo");
  return "";
});

check("modal: parcelas sobre preço cheio e oferta sem regressão", () => {
  const normal = modalHtml(NORMAL);
  assert(normal.includes("até 2x de") && normal.includes("6,25") && normal.includes("sem juros"), "12.50 em 2x");
  assert(normal.includes("11,30") && normal.includes("à vista no Pix"), "Pix 11,30");
  assert(!normal.includes("product-modal__offer"), "sem oferta");
  const barato = modalHtml(BARATO);
  assert(!barato.includes("product-modal__pix") && !barato.includes("à vista no Pix"), "0.40 sem linha Pix no modal");
  const promo = modalHtml(PROMO);
  assert(promo.includes("product-modal__offer") && promo.includes("sku-de") && promo.includes("37,90"), "oferta no modal com 'de R$ 37,90'");
  assert(promo.includes("product-modal__price is-promo") && promo.includes("33,90") && promo.includes("cada"), "preco principal R$ 33,90 cada (valor do Pix) em destaque");
  assert(promo.includes('<small class="sku-price__pix">no Pix</small>'), "marca 'no Pix' no modal");
  assert(!promo.includes("product-modal__pix") && !promo.includes("à vista no Pix"), "sem linha Pix separada no modal");
  assert(!promo.includes("sku-pix__badge") && !promo.includes("10% de desconto no Pix"), "sem selo -10% no modal");
  assert(promo.includes("até 7x de") && promo.includes("5,41"), "parcelas 7x de R$ 5,41 no modal");
  assert(!/promo[çc][aã]o/i.test(promo), "modal nao mostra PROMOÇÃO");
  return "";
});

console.log("-".repeat(60));
if (failures === 0) {
  console.log(`PASS: ${total} checagens OK (tests/test_cards_ui.mjs)`);
  process.exit(0);
} else {
  console.log(`FAIL: ${failures} de ${total} checagens falharam`);
  process.exit(1);
}
