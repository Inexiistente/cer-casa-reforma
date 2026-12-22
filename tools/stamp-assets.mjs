#!/usr/bin/env node
/**
 * stamp-assets.mjs — atualiza os tokens de cache (?v=<hash>) em index.html.
 *
 * Para cada referencia local em index.html que ja possui `?v=`, recalcula
 * `?v=<8 primeiros hex do sha256 do conteudo do arquivo>`. Assim o navegador
 * baixa a nova versao sempre que o CSS/JS/imagem muda, sem edicao manual.
 *
 * NAO versiona produtos.js / produtos.json: o bot do ERP regrava esses arquivos
 * a cada 30 min e nao deve depender de rodar este script. O index.html carrega
 * `produtos.js` sem query string de proposito.
 *
 * Uso:
 *   node tools/stamp-assets.mjs            # atualiza index.html
 *   node tools/stamp-assets.mjs --check    # sai 1 se houver token defasado
 *
 * Exporta computeTokens()/stampAssets() para uso em tools/check.mjs.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// src/href="arquivo? v=token #hash" — apenas refs locais sao consideradas no processamento.
export const ASSET_REF_RE = /\b(src|href)="([^"?#]+)\?v=([^"#]*)(#[^"]*)?"/g;

const EXTERNO_RE = /^(?:https?:)?\/\//i;
const ESQUEMA_RE = /^(?:data|mailto|tel):/i;

function hashFile(absPath) {
  const data = fs.readFileSync(absPath);
  return crypto.createHash("sha256").update(data).digest("hex").slice(0, 8);
}

function isLocalRef(ref) {
  return !EXTERNO_RE.test(ref) && !ESQUEMA_RE.test(ref);
}

function resolveRef(siteDir, ref) {
  return path.join(siteDir, ref.replace(/^\.\//, ""));
}

/**
 * Lista os tokens `?v=` presentes em index.html com o valor atual e o esperado.
 * @param {string} [siteDir]
 * @returns {{attr: string, ref: string, current: string, expected: string}[]}
 */
export function computeTokens(siteDir = SITE_DIR) {
  const html = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
  const tokens = [];
  for (const m of html.matchAll(ASSET_REF_RE)) {
    const [, attr, ref, current] = m;
    if (!isLocalRef(ref)) continue;
    const abs = resolveRef(siteDir, ref);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new Error(`index.html referencia arquivo local inexistente: ${ref}`);
    }
    tokens.push({ attr, ref, current, expected: hashFile(abs) });
  }
  return tokens;
}

/**
 * Atualiza (ou apenas confere, com check=true) os tokens de index.html.
 * @param {{siteDir?: string, check?: boolean}} [opts]
 */
export function stampAssets({ siteDir = SITE_DIR, check = false } = {}) {
  const indexPath = path.join(siteDir, "index.html");
  const html = fs.readFileSync(indexPath, "utf8");
  const tokens = computeTokens(siteDir);
  const stale = tokens.filter((t) => t.current !== t.expected);

  if (check || stale.length === 0) {
    return { tokens, stale, changed: 0, check };
  }

  const out = html.replace(ASSET_REF_RE, (full, attr, ref, _current, hash) => {
    if (!isLocalRef(ref)) return full;
    const abs = resolveRef(siteDir, ref);
    return `${attr}="${ref}?v=${hashFile(abs)}${hash || ""}"`;
  });
  fs.writeFileSync(indexPath, out, "utf8");
  return { tokens, stale, changed: stale.length, check };
}

function main() {
  const check = process.argv.includes("--check");
  try {
    const { tokens, stale, changed } = stampAssets({ check });
    if (check) {
      if (stale.length > 0) {
        console.error("Tokens de cache defasados em index.html:");
        for (const t of stale) {
          console.error(`  - ${t.ref}: atual ${t.current} -> esperado ${t.expected}`);
        }
        console.error("Rode: node tools/stamp-assets.mjs");
        process.exit(1);
      }
      console.log(`OK: ${tokens.length} token(s) de cache em dia.`);
      for (const t of tokens) console.log(`  - ${t.ref}?v=${t.current}`);
      return;
    }
    if (changed === 0) {
      console.log(`Nada a atualizar: ${tokens.length} token(s) de cache ja estao em dia.`);
    } else {
      console.log(`Atualizados ${changed} token(s) em index.html:`);
      for (const t of stale) console.log(`  - ${t.ref}: ${t.current} -> ${t.expected}`);
    }
  } catch (err) {
    console.error(`[erro] ${err && err.message ? err.message : err}`);
    process.exit(1);
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main();
