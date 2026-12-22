#!/usr/bin/env node
/**
 * test_busca.mjs — regressão da busca do catálogo (zero dependências).
 *
 * Carrega app.js num sandbox Node (vm) com stubs mínimos de DOM e confere que:
 *  - a busca textual compara SOMENTE com o nome do produto (p.n) — o setor
 *    (p.g) não entra: "cimento" não pode trazer todos os itens da categoria
 *    "Cimento, Blocos e Telhas" (ex.: "CAL ADITIVADO...", "COLUNA DE FERRO...");
 *  - o código (p.c) só é comparado quando o termo vem com "#" (ex.: "#2795");
 *  - aliases (ex.: "torneira" -> "torn.") continuam funcionando;
 *  - várias palavras funcionam como AND e em qualquer ordem;
 *  - matchesFilter/getFilteredProducts combinam busca + categoria.
 *
 * Uso: node tests/test_busca.mjs   (exit 0 = PASS, 1 = FAIL)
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

  const produtos = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "produtos.json"), "utf8"));
  sandbox.__REAL = produtos;
  sandbox.__SYNTH = [
    { c: "8359", n: "CAL ADITIVADO P/ PINTURA 7 KG", u: "UN", p: 15.7, s: true, g: "Cimento, Blocos e Telhas" },
    { c: "2795", n: "BUCHA PARA TIJOLO FURADO 6", u: "UN", p: 0.4, s: true, g: "Cimento, Blocos e Telhas" },
    { c: "8647", n: "CIMENTO BRANCO 1 KG", u: "UN", p: 8.1, s: true, g: "Cimento, Blocos e Telhas" },
    { c: "9001", n: "TORN. ESFERA 1/2", u: "UN", p: 20, s: true, g: "Banheiro e Cozinha" },
    { c: "0042", n: "PRODUTO DE OUTRO SETOR", u: "UN", p: 1, s: true, g: "Elétrica e Iluminação" },
  ];
  return sandbox;
}

const app = loadApp();

function normText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const aliases = JSON.parse(vm.runInContext("JSON.stringify(SEARCH_ALIASES)", app));

/** Aplica a busca real (app.js) a uma lista (__SYNTH ou __REAL) e retorna os nomes. */
function filteredNames(listVar, query, cat = "Todos") {
  app.__q = query;
  app.__cat = cat;
  return vm.runInContext(
    `(() => {
      PRODUCTS = ${listVar};
      state = { q: norm(__q), cat: __cat, avail: "all", sort: "az", shown: PAGE };
      return getFilteredProducts().map((p) => p.n);
    })()`,
    app,
  );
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

// ---- dados sintéticos (controlados) ----
check('"cimento" casa só pelo NOME (ignora o setor Cimento)', () => {
  const names = filteredNames("__SYNTH", "cimento");
  assertEqual(names, ["CIMENTO BRANCO 1 KG"], "resultado");
  return "1 de 3 itens do setor";
});

check('"bucha para tijolo" casa pelo texto do nome (palavras em qualquer ordem)', () => {
  assertEqual(filteredNames("__SYNTH", "bucha para tijolo"), ["BUCHA PARA TIJOLO FURADO 6"], "ordem normal");
  assertEqual(filteredNames("__SYNTH", "tijolo bucha"), ["BUCHA PARA TIJOLO FURADO 6"], "ordem invertida");
  return "";
});

check("múltiplas palavras são AND", () => {
  assertEqual(filteredNames("__SYNTH", "bucha cimento"), [], "não deve casar termos de itens diferentes");
  return "";
});

check('"#codigo" busca pelo código; número sem "#" não busca por código', () => {
  assertEqual(filteredNames("__SYNTH", "#2795"), ["BUCHA PARA TIJOLO FURADO 6"], "#2795");
  assertEqual(filteredNames("__SYNTH", "#0042"), ["PRODUTO DE OUTRO SETOR"], "#0042");
  assertEqual(filteredNames("__SYNTH", "2795"), [], "2795 sem #");
  return "";
});

check("nome do setor não gera resultado (ex.: 'eletrica')", () => {
  assertEqual(filteredNames("__SYNTH", "eletrica"), [], "somente setor Elétrica");
  return "";
});

check("aliases continuam valendo (torneira -> torn.)", () => {
  assertEqual(filteredNames("__SYNTH", "torneira"), ["TORN. ESFERA 1/2"], "alias torneira");
  return "";
});

check("termos herdados de Object não quebram a busca (constructor, __proto__, ...)", () => {
  for (const termo of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    assertEqual(filteredNames("__SYNTH", termo), [], termo);
  }
  return "";
});

check("busca combina com a categoria selecionada", () => {
  assertEqual(filteredNames("__SYNTH", "", "Cimento, Blocos e Telhas").length, 3, "categoria sem busca");
  assertEqual(filteredNames("__SYNTH", "cimento", "Cimento, Blocos e Telhas"), ["CIMENTO BRANCO 1 KG"], "categoria + busca");
  return "";
});

// ---- catálogo real (invariante: resultado => nome contém os termos) ----
function nameMatchesTerm(name, term) {
  const hay = normText(name);
  return normText(term)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => {
      if (w.startsWith("#")) {
        // Código não faz parte do nome; o invariante abaixo só cobre texto.
        return true;
      }
      const alts = aliases[w];
      return alts ? alts.some((a) => hay.includes(a)) : hay.includes(w);
    });
}

check("catálogo real: todo resultado da busca textual tem os termos no NOME", () => {
  const termos = ["cimento", "tinta", "piso", "argamassa", "bucha para tijolo", "cabo flexivel", "torneira", "disjuntor", "fechadura", "registro", "rolo", "tubo"];
  const resumo = [];
  for (const termo of termos) {
    const names = filteredNames("__REAL", termo);
    for (const name of names) {
      assert(nameMatchesTerm(name, termo), `"${termo}" trouxe "${name}" sem o termo no nome`);
    }
    resumo.push(`${termo}=${names.length}`);
  }
  return resumo.join(", ");
});

check('catálogo real: "cimento" não traz itens do setor sem "cimento" no nome', () => {
  const names = filteredNames("__REAL", "cimento");
  assert(names.length > 0, "esperava ao menos 1 item com 'cimento' no nome");
  assert(names.length < 50, `esperava poucos itens (só nome), obtive ${names.length}`);
  const nomes = new Set(names);
  const setorSemNome = app.__REAL.filter(
    (p) => p.g === "Cimento, Blocos e Telhas" && !normText(p.n).includes("cimento"),
  );
  assert(setorSemNome.length > 0, "catálogo deveria ter itens do setor sem 'cimento' no nome");
  for (const p of setorSemNome.slice(0, 50)) {
    assert(!nomes.has(p.n), `item do setor sem o termo no nome apareceu: "${p.n}"`);
  }
  return `${names.length} itens (antes: setor inteiro)`;
});

check("catálogo real: busca por #código encontra o produto", () => {
  const p = app.__REAL[0];
  const names = filteredNames("__REAL", `#${p.c}`);
  assert(names.includes(p.n), `#${p.c} deveria encontrar "${p.n}"`);
  return `#${p.c} -> ${names.length} item(ns)`;
});

console.log("-".repeat(60));
if (failures === 0) {
  console.log(`PASS: ${total} checagens OK (tests/test_busca.mjs)`);
  process.exit(0);
} else {
  console.log(`FAIL: ${failures} de ${total} checagens falharam`);
  process.exit(1);
}
