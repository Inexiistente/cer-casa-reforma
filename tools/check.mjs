#!/usr/bin/env node
/**
 * check.mjs — checagens rapidas, sem dependencias, do site CeR Casa e Reforma.
 *
 * Verifica:
 *  1. arquivos essenciais presentes;
 *  2. sintaxe dos JS/Node (`node --check`);
 *  3. referencias locais do index.html existem em disco;
 *  4. IDs usados em app.js existem no index.html (allowlist: IDs dinamicos);
 *  5. tokens de cache `?v=` batem com o hash do conteudo (tools/stamp-assets.mjs);
 *  6. produtos.json e produtos.js sao identicos;
 *  7. catalogo integro: campos/tipos, codigo unico, setor conhecido, meta.total
 *     e campo opcional `d` (preco regular anterior, so com PROMOÇÃO no nome);
 *  8. chaves do styles.css balanceadas;
 *  9. start_server.bat apenas ASCII (evita mojibake no cmd);
 * 10. index.html referencia produtos.js e app.js;
 * 11. busca do catalogo filtra por texto NO NOME (tests/test_busca.mjs);
 * 12. fotos do catalogo: cada `f` tem `<f>.webp` e `<f>-t.webp`; sem órfãos;
 * 13. UI de fotos: helpers/markup da media do card e modal (tests/test_fotos_ui.mjs);
 * 14. UI de cards: oferta, preco cheio, Pix, parcelas e controles (tests/test_cards_ui.mjs).
 *
 * Uso: node tools/check.mjs   (exit 0 = PASS, 1 = FAIL)
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeTokens } from "./stamp-assets.mjs";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.relative(SITE_DIR, p) || ".";

const SETORES = new Set([
  "Argamassas e Rejuntes",
  "Banheiro e Cozinha",
  "Casa e Organização",
  "Cimento, Blocos e Telhas",
  "Diversos",
  "Elétrica e Iluminação",
  "Ferramentas",
  "Hidráulica",
  "Parafusos e Fixação",
  "Pisos e Revestimentos",
  "Portas, Janelas e Ferragens",
  "Segurança (EPI)",
  "Tintas",
  "Vedação e Impermeabilização",
]);

// IDs criados dinamicamente pelo JS (nao existem no HTML estatico).
const IDS_DINAMICOS = new Set(["resetEmptyBtn"]);

// Assets que precisam estar versionados com ?v= em index.html.
// (produtos.js fica de fora: o bot do ERP o regrava a cada 30 min.)
const ASSETS_VERSIONADOS = ["styles.css", "app.js", "assets/balcao.jpg"];

const results = [];
let failures = 0;

function check(nome, fn) {
  try {
    const detalhe = fn();
    results.push({ ok: true, nome, detalhe: detalhe || "" });
  } catch (err) {
    failures++;
    results.push({ ok: false, nome, detalhe: err && err.message ? err.message : String(err) });
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(SITE_DIR, relPath), "utf8");
}

function mustExist(relPath) {
  const abs = path.join(SITE_DIR, relPath);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error(`arquivo ausente: ${relPath}`);
  }
  return abs;
}

// 1. Arquivos essenciais
check("arquivos essenciais", () => {
  const obrigatorios = [
    "index.html",
    "styles.css",
    "app.js",
    "produtos.js",
    "produtos.json",
    "produtos-meta.json",
    "classificador.py",
    "CNAME",
    "assets/produtos/.gitkeep",
  ];
  const ausentes = obrigatorios.filter(
    (f) => !fs.existsSync(path.join(SITE_DIR, f)),
  );
  if (ausentes.length) throw new Error(`ausentes: ${ausentes.join(", ")}`);
  return `${obrigatorios.length} arquivos`;
});

// 2. Sintaxe JS/Node
check("sintaxe JS (node --check)", () => {
  const arquivos = [
    "app.js",
    "produtos.js",
    "tools/stamp-assets.mjs",
    "tools/check.mjs",
    "tests/test_busca.mjs",
    "tests/test_fotos_ui.mjs",
    "tests/test_cards_ui.mjs",
  ];
  for (const f of arquivos) {
    mustExist(f);
    const r = spawnSync(process.execPath, ["--check", path.join(SITE_DIR, f)], {
      encoding: "utf8",
    });
    if (r.status !== 0) {
      throw new Error(`${f}: ${(r.stderr || r.stdout || "erro desconhecido").trim().split("\n")[0]}`);
    }
  }
  return `${arquivos.length} arquivos`;
});

// 3. Referencias locais do index.html
check("referencias locais do index.html", () => {
  const html = read("index.html");
  const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !/^(?:https?:|\/\/|data:|mailto:|tel:|#)/i.test(u));
  const ausentes = [];
  for (const ref of refs) {
    const limpo = ref.split("#")[0].split("?")[0];
    if (!limpo) continue;
    const abs = path.join(SITE_DIR, limpo);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) ausentes.push(ref);
  }
  if (ausentes.length) throw new Error(`refs locais inexistentes: ${ausentes.join(", ")}`);
  return `${refs.length} referencias locais existem`;
});

// 4. IDs usados em app.js existem no index.html
check("IDs de app.js existem no index.html", () => {
  const js = read("app.js");
  const html = read("index.html");
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const usados = new Set();
  for (const re of [
    /[$]{1,2}\(\s*["']#([A-Za-z][\w-]*)/g,
    /querySelector(?:All)?\(\s*["']#([A-Za-z][\w-]*)/g,
    /getElementById\(\s*["']([A-Za-z][\w-]*)["']\s*\)/g,
  ]) {
    for (const m of js.matchAll(re)) usados.add(m[1]);
  }
  const ausentes = [...usados].filter((id) => !htmlIds.has(id) && !IDS_DINAMICOS.has(id));
  if (ausentes.length) throw new Error(`IDs ausentes no HTML: ${ausentes.join(", ")}`);
  return `${usados.size} IDs conferidos (${IDS_DINAMICOS.size} dinamicos na allowlist)`;
});

// 5. Tokens de cache ?v=
check("tokens de cache (?v=)", () => {
  const tokens = computeTokens(SITE_DIR);
  const semToken = ASSETS_VERSIONADOS.filter((a) => !tokens.some((t) => t.ref === a));
  if (semToken.length) {
    throw new Error(`sem ?v= em index.html: ${semToken.join(", ")}`);
  }
  const defasados = tokens.filter((t) => t.current !== t.expected);
  if (defasados.length) {
    throw new Error(
      `defasados: ${defasados.map((t) => `${t.ref} (${t.current} != ${t.expected})`).join("; ")} — rode: node tools/stamp-assets.mjs`,
    );
  }
  return `${tokens.length} tokens em dia`;
});

// 6. produtos.json == produtos.js
check("produtos.json espelha produtos.js", () => {
  const json = JSON.parse(read("produtos.json"));
  const js = read("produtos.js");
  const m = js.match(/^window\.CER_PRODUCTS=([\s\S]*);\s*$/);
  if (!m) throw new Error("produtos.js fora do formato window.CER_PRODUCTS=<json>;");
  const dadosJs = JSON.parse(m[1]);
  if (JSON.stringify(json) !== JSON.stringify(dadosJs)) {
    throw new Error("conteudo de produtos.js difere de produtos.json");
  }
  return `${json.length} itens identicos`;
});

// 7. Integridade do catalogo
check("catalogo (campos, tipos, unicidade, meta)", () => {
  const produtos = JSON.parse(read("produtos.json"));
  const meta = JSON.parse(read("produtos-meta.json"));
  if (!Array.isArray(produtos) || produtos.length === 0) throw new Error("produtos.json vazio");
  if (meta.total !== produtos.length) {
    throw new Error(`meta.total (${meta.total}) != itens (${produtos.length})`);
  }
  if (typeof meta.atualizado_em !== "string" || !meta.atualizado_em.trim()) {
    throw new Error("meta.atualizado_em ausente");
  }
  const codigos = new Set();
  const setores = new Map();
  let comFoto = 0;
  let comOferta = 0;
  const promoNomeRe = /\bpromoc(?:ao|oes)\b/;
  const nomeEmPromocao = (nome) =>
    promoNomeRe.test(String(nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  const CAMPOS_OK = new Set([
    "c,n,u,p,s,g",
    "c,n,u,p,s,g,f",
    "c,n,u,p,s,g,d",
    "c,n,u,p,s,g,f,d",
  ]);
  for (let i = 0; i < produtos.length; i++) {
    const p = produtos[i];
    const onde = `indice ${i} (${p && p.c})`;
    if (!p || typeof p !== "object") throw new Error(`${onde}: item invalido`);
    // f e d sao opcionais e vem sempre por ultimo: {c,n,u,p,s,g[,f][,d]}
    const campos = Object.keys(p).join(",");
    if (!CAMPOS_OK.has(campos)) {
      throw new Error(`${onde}: campos != c,n,u,p,s,g[,f][,d]`);
    }
    if (typeof p.c !== "string" || !p.c.trim()) throw new Error(`${onde}: c invalido`);
    if (typeof p.n !== "string" || !p.n.trim()) throw new Error(`${onde}: n invalido`);
    if (typeof p.u !== "string") throw new Error(`${onde}: u invalido`);
    if (typeof p.p !== "number" || !Number.isFinite(p.p) || p.p < 0) throw new Error(`${onde}: p invalido`);
    if (typeof p.s !== "boolean") throw new Error(`${onde}: s invalido`);
    if (typeof p.g !== "string" || !p.g.trim()) throw new Error(`${onde}: g invalido`);
    if (!SETORES.has(p.g)) throw new Error(`${onde}: setor desconhecido "${p.g}"`);
    if ("f" in p) {
      if (typeof p.f !== "string" || !/^[0-9a-f]{8}$/.test(p.f)) {
        throw new Error(`${onde}: f invalido (esperado hash8 [0-9a-f])`);
      }
      comFoto++;
    }
    if ("d" in p) {
      if (typeof p.d !== "number" || !Number.isFinite(p.d) || p.d <= p.p) {
        throw new Error(`${onde}: d invalido (esperado numero finito > p)`);
      }
      if (!nomeEmPromocao(p.n)) {
        throw new Error(`${onde}: d presente sem PROMOÇÃO no nome`);
      }
      comOferta++;
    }
    if (codigos.has(p.c)) throw new Error(`${onde}: codigo duplicado`);
    codigos.add(p.c);
    setores.set(p.g, (setores.get(p.g) || 0) + 1);
  }
  const faltando = [...SETORES].filter((s) => !setores.has(s));
  if (faltando.length) throw new Error(`setores sem itens: ${faltando.join(", ")}`);
  return `${produtos.length} itens, ${setores.size} setores, Diversos=${setores.get("Diversos")}, fotos=${comFoto}, ofertas=${comOferta}`;
});

// 8. CSS com chaves balanceadas
check("styles.css (chaves balanceadas)", () => {
  const css = read("styles.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const abre = (css.match(/{/g) || []).length;
  const fecha = (css.match(/}/g) || []).length;
  if (abre !== fecha) throw new Error(`{ = ${abre}, } = ${fecha}`);
  return `${abre} blocos`;
});

// 9. start_server.bat apenas ASCII
check("start_server.bat ASCII", () => {
  const buf = fs.readFileSync(path.join(SITE_DIR, "start_server.bat"));
  const naoAscii = [...buf].filter((b) => b > 0x7f).length;
  if (naoAscii > 0) throw new Error(`${naoAscii} byte(s) nao-ASCII (risco de mojibake no cmd)`);
  const texto = buf.toString("ascii");
  if (!texto.includes("erp_server.py")) throw new Error("nao chama erp_server.py");
  return "ASCII ok";
});

// 10. Scripts essenciais no index.html
check("index.html carrega produtos.js e app.js", () => {
  const html = read("index.html");
  for (const esperado of [/<script\s+src="produtos\.js"><\/script>/, /<script\s+src="app\.js\?v=[a-f0-9]+"><\/script>/]) {
    if (!esperado.test(html)) throw new Error(`tag esperada ausente: ${esperado}`);
  }
  return "scripts ok";
});

// 11. Busca por texto (regressao: nome do produto, nao setor/codigo)
check("busca do catalogo (tests/test_busca.mjs)", () => {
  mustExist("tests/test_busca.mjs");
  const r = spawnSync(process.execPath, [path.join(SITE_DIR, "tests", "test_busca.mjs")], {
    encoding: "utf8",
  });
  if (r.status !== 0) {
    const saida = (r.stderr || r.stdout || "erro desconhecido").trim().split(/\r?\n/);
    throw new Error(saida.slice(-3).join(" | "));
  }
  const linha = (r.stdout || "").split(/\r?\n/).find((l) => l.startsWith("PASS:"));
  return linha ? linha.replace(/^PASS:\s*/, "") : "ok";
});

// 12. Fotos do catalogo: assets referenciados existem; nenhum WebP orfao
check("fotos do catalogo (assets referenciados, sem órfãos)", () => {
  const produtos = JSON.parse(read("produtos.json"));
  const dir = path.join(SITE_DIR, "assets", "produtos");
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new Error("diretorio ausente: assets/produtos");
  }
  const hashes = new Set();
  for (const p of produtos) {
    if (p && typeof p.f === "string") hashes.add(p.f);
  }
  const faltando = [];
  for (const h of hashes) {
    for (const nome of [`${h}.webp`, `${h}-t.webp`]) {
      const abs = path.join(dir, nome);
      const existe = fs.existsSync(abs) && fs.statSync(abs).isFile();
      if (!existe || fs.statSync(abs).size === 0) faltando.push(nome);
    }
  }
  if (faltando.length) {
    throw new Error(
      `${faltando.length} arquivo(s) de foto ausente(s)/vazio(s): ${faltando.slice(0, 5).join(", ")}` +
        (faltando.length > 5 ? "..." : ""),
    );
  }
  const orfaos = [];
  for (const nome of fs.readdirSync(dir)) {
    if (!/^[0-9a-f]{8}(-t)?\.webp$/.test(nome)) continue;
    if (!hashes.has(nome.slice(0, 8))) orfaos.push(nome);
  }
  if (orfaos.length) {
    throw new Error(
      `${orfaos.length} foto(s) órfã(s) em assets/produtos: ${orfaos.slice(0, 5).join(", ")}` +
        (orfaos.length > 5 ? "..." : "") +
        " — o sync remove ao rodar",
    );
  }
  return `${hashes.size} foto(s) (${hashes.size * 2} arquivos) referenciadas, 0 órfãos`;
});

// 13. UI de fotos (media do card + modal): helpers/markup
check("UI de fotos (tests/test_fotos_ui.mjs)", () => {
  mustExist("tests/test_fotos_ui.mjs");
  const r = spawnSync(process.execPath, [path.join(SITE_DIR, "tests", "test_fotos_ui.mjs")], {
    encoding: "utf8",
  });
  if (r.status !== 0) {
    const saida = (r.stderr || r.stdout || "erro desconhecido").trim().split(/\r?\n/);
    throw new Error(saida.slice(-3).join(" | "));
  }
  const linha = (r.stdout || "").split(/\r?\n/).find((l) => l.startsWith("PASS:"));
  return linha ? linha.replace(/^PASS:\s*/, "") : "ok";
});

// 14. UI de cards: oferta, preco cheio, Pix, parcelas e controles
check("UI de cards (tests/test_cards_ui.mjs)", () => {
  mustExist("tests/test_cards_ui.mjs");
  const r = spawnSync(process.execPath, [path.join(SITE_DIR, "tests", "test_cards_ui.mjs")], {
    encoding: "utf8",
  });
  if (r.status !== 0) {
    const saida = (r.stderr || r.stdout || "erro desconhecido").trim().split(/\r?\n/);
    throw new Error(saida.slice(-3).join(" | "));
  }
  const linha = (r.stdout || "").split(/\r?\n/).find((l) => l.startsWith("PASS:"));
  return linha ? linha.replace(/^PASS:\s*/, "") : "ok";
});

// ---- saida ----
for (const r of results) {
  console.log(`${r.ok ? "[PASS]" : "[FAIL]"} ${r.nome}${r.detalhe ? ` — ${r.detalhe}` : ""}`);
}
console.log("-".repeat(60));
if (failures === 0) {
  console.log(`PASS: ${results.length} checagens OK (${rel(SITE_DIR)})`);
  process.exit(0);
} else {
  console.log(`FAIL: ${failures} de ${results.length} checagens falharam`);
  process.exit(1);
}
