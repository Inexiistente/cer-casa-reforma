# Project Baseline

## Stack e arquivos
- Site estático: `index.html` (726 linhas), `styles.css` (~3.400 linhas), `app.js` (~2.550 linhas), dados em `produtos.json` / `produtos.js` (`window.CER_PRODUCTS=[...]`) / `produtos-meta.json`.
- Sync: `sync_erp.py` (GitHub Actions `sync-erp.yml`, a cada 30 min) e `erp_server.py` (servidor local/admin; importa `materializar_fotos`, `podar_fotos_orfas`, `registrar_foto` de `sync_erp.py`).
- Testes/checagens: `node tools/check.mjs` (13 checks), `tests/test_busca.mjs`, `tests/test_fotos_ui.mjs`, `tests/test_fotos.py`, `tests/test_classificacao_catalogo.py`, `tests/test_classificador.py`.
- Tokens de cache: `styles.css?v=7d69fdf9`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=3351ba9b` (produção em `3aa3dc8`). `node tools/stamp-assets.mjs` recalcula.

## Catálogo (baseline em 23/12/2026)
- 3.004 itens; chaves atuais: `{c,n,u,p,s,g[,f]}` (f em 1.846 itens).
- Setores fixos (14) validados por `check.mjs`; unidades: UN 2809, MT 175, PC 10, GR 8, RL 1, KG 1.
- Preços: min R$ 0,20, mediana R$ 28,10, max R$ 2.266,60; 737 itens < R$ 10.
- Único item em promoção (nome com "PROMOÇÃO"):
  `{"c":"0649","n":"CIMENTO CP3 32 liz PROMOÇÃO","u":"UN","p":33.9,"s":true,"g":"Cimento, Blocos e Telhas","f":"d85f1db3"}`.
  Histórico: até 22/12 16:30 era `CIMENTO CP3 32 liz` a R$ 37,90; em 22/12 17:16 virou `… PROMOÇÃO` a R$ 33,90 (desconto de 10,55% ≈ 11%).
- Não há campo de promoção no schema atual; `sync_erp.py` coleta apenas `id_produto, nome, codigo_de_barras, unidade, quantidade, arquivo, valor_de_venda, id`.
- `sync_erp.py` já lê `produtos.json` existente antes de regravar (`existentes`, usado para `mapa_setor`); `erp_server.py` faz o mesmo em `buscar_produtos_erp`.
- Fotos: `assets/produtos/<hash>-t.webp` (160 px, miniaturas) e `<hash>.webp` (até 1000 px). Fotos RGBA são compostas sobre branco.
- Workflow `sync-erp.yml` roda `python sync_erp.py` e depois `node tools/check.mjs`; commita apenas `produtos.json produtos.js produtos-meta.json assets/produtos`.

## UI atual do catálogo
- `index.html` `#catalogo`: `.catalog-workbench` = grid `224px minmax(0,1fr) 348px`, gap 1.7rem; `@media (max-width:1160px)` → `196px minmax(0,1fr) 310px`, gap 1.2rem; `@media (max-width:960px)` → 1 coluna (sidebar horizontal, `.order-slip` estático). `--max-wide: 1440px` (largura útil ~1392 px em 1440 → coluna central ~765 px).
- `#grid.sku-list` é lista vertical de `article.sku-row` (render em `renderCatalog()`, app.js 1158–1191): `buildSkuThumbHtml` (botão 56×56, tile do setor + `<img>` 160px lazy), meta (`#código`, setor, estoque), `h3.sku-name > button.sku-name__btn` (abre modal), specs, `.sku-price` (`R$ X<small>/UN</small>`), `.sku-controls` (`buildSkuControlsHtml`: +1/+5/+10, ou `.step-pill` − qty + + `+5` quando na lista; `.q-consult` quando sem estoque).
- `patchSkuRow(code)` atualiza `.in-slip` e `.sku-controls` da linha; `wireInteractions` delega cliques em `#grid` para `[data-open-product]` (modal) e `[data-code][data-delta]` (`mutateQuote`); erro de imagem em `#grid` captura `.sku-thumb__img` e marca `.sku-thumb.is-broken`.
- Modal: `buildProductModalHtml` (foto 1000px ou tile, meta, título, specs, `.product-modal__price` `R$ X<small>/UN</small>`, botões `data-modal-delta="1"/"5"` e link WhatsApp).
- `parseProductDisplay(p)` (app.js 235–271): limpa parênteses→specs, formata nomes (Title Case, marcas, acentos) via `formatReadablePhrase`; hoje manteria "Promoção" no título do 0649.
- Copy vigente: "Comanda"→"Minha lista", "Corredores"→"Setores"; estados "Pronta entrega"/"Sob consulta"; lista vazia diz "Adicione materiais clicando em +1, +5 ou usando os kits prontos."
- Formatadores: `brl.format()` (pt-BR BRL), `escapeHtml()`, `highlightText()`, `waLink()`; `state.shown` paginação 48; `DISPLAY_CACHE` limpo em `initCatalog`.

## Testes que tocam o catálogo
- `tests/test_fotos_ui.mjs`: fixa `buildSkuThumbHtml` (classe `sku-thumb`, 56×56, src `-t.webp`, `data-open-product`, tile, aria-label) e `buildProductModalHtml` (foto, `#`, setor, "Pronta entrega", preço BRL, `/UN`, `data-modal-delta` 1/5, WhatsApp, fechar, specs).
- `tests/test_busca.mjs`: helpers de busca (nome/código com `#`, aliases, highlight) — sem dependência de markup de linha.
- `tests/test_fotos.py`: helpers Python de `sync_erp` (fotos/webp/poda) — sem UI.
- `tools/check.mjs`: schema rígido `c,n,u,p,s,g[,f]` (ordem exata), fotos referenciadas sem órfãos, tokens `?v=`, IDs de `app.js` no HTML, chaves CSS balanceadas, `start_server.bat` ASCII.

## Baseline de produção validado (23/12/2026)
- `origin/main` = `3aa3dc8`; 39/39 checagens de copy em produção; `copy-local` 92/92; fotos 1.846 itens / 1.111 hashes / 2.222 WebPs / 0 órfãos.
