# Iteration Log

## I0 — Baseline (23/12/2026)
- Projeto em `3aa3dc8` (origin/main e produção); catálogo com 3.004 itens; único item com "PROMOÇÃO" no nome: `0649` a R$ 33,90 (antes R$ 37,90 em 22/12 16:30).
- `.rfe/` criado com inventário da referência, baseline, matriz de divergências e checklist.
- Nível de validação: V0.

## Decisões do usuário (23/12/2026)
1. Estilo: estrutura Leroy com identidade CeR (cards claros, faixa OFERTA vermelha, preço de oferta vermelho, botão no estilo CeR).
2. Promoção: nome contém "PROMOÇÃO" + preço regular anterior (`d`) mantido pelo sync (seed `0649: 37.9`); exibir "de R$ 37,90", preço atual e faixa "OFERTA −11%".
3. Parcelas: até 10x sem juros com parcela mínima de R$ 5 (preço cheio); sem linha quando N < 2.
4. Cards: botão único "Adicionar à minha lista" → stepper; +5/+10 continuam no modal.
5. Pix: 10% de desconto em todos os itens (`R$ (p × 0,9) à vista no Pix −10%`).
6. Layout: grade de cards na coluna central, mantendo sidebar, painel "Minha lista", filtros, ordenação, kits, contador, "Carregar mais", modal, drawer/dock e persistência `cer_quote_v1`.
7. Avaliações/estrelas e favoritos/coração: omitir (sem dados; não inventar).
8. Deploy só após OK explícito do usuário.

## I1 — Implementação local (23/12/2026)
- Dados/sync: `sync_erp.py` (`nome_em_promocao`, `mapa_anteriores`, `preco_regular_anterior`, `d` após `f`), `erp_server.py` (importa e aplica a mesma regra), `tools/check.mjs` (schema `c,n,u,p,s,g[,f][,d]`, valida `d` finito > `p` e só com "PROMOÇÃO" no nome; check #14 `tests/test_cards_ui.mjs`).
- UI: `app.js` (helpers de promoção/Pix/parcelas/unidade, `parseProductDisplay` sem "Promoção", mídia do card 4:3 com `srcset` 160/1000 e tile, faixa `OFERTA`, preço, Pix, parcelas, CTA único + stepper, modal com oferta/Pix/parcelas usando a mesma unidade, `patchSkuRow` em `.sku-card`, fallback `.is-broken`, texto da lista vazia), `styles.css` (grade 3/2 col, cards, faixa, preço, botão, modal, breakpoints 1359/1160/960/820/680, dark, tokens `--sale*`/`--emerald-text`), `index.html` (`#grid.sku-grid`, tokens via stamp).
- Testes: `tests/test_fotos_ui.mjs` reescrito (12 checagens), `tests/test_cards_ui.mjs` novo (13 checagens), `tests/test_promocao.py` novo (13 testes; total 47 OK, 1 skipped).
- Seed `0649: d=37.9` aplicado no clone de integração `cards-site` (cópia do projeto + `produtos.*`/`assets/produtos` de `origin/main` `2da6966`), nunca no `produtos.json` local defasado.
- 1ª rodada Playwright achou contraste baixo: `−10%` do Pix (3,88), `%` da faixa (4,25) no tema claro e `--ink-muted` (4,35) em textos pequenos no escuro. Correções: `--emerald-text` (`#0b5d3b` light / `#34d399` dark), `.sku-offer__pct` fundo creme/texto vermelho (5,36), `.sku-pix__badge` com `--emerald-text` (6,36 light / 7,67 dark), override dark para textos pequenos de preço/parcelas (`--ink-secondary`, 8,58); removido `margin-top` órfão no modal mobile; escopo mobile de `.sku-de`/`.sku-pix__badge` no card.

## I2 — Revisão adversarial e fechamento local (23/12/2026)
- `verifier`: PASS (check 14/14 no projeto e no `cards-site`; testes Node 11/12/13; `unittest` 47 OK, skipped=1; `py_compile`; `stamp --check`; encoding UTF-8 sem BOM e LF).
- `critic-alt`: sem P0. Achados tratados:
  - **P1** modal mostrava `/UN` em vez de "cada" → `buildProductModalHtml` usa `productUnitLabel`; `tests/test_fotos_ui.mjs`, `tests/test_cards_ui.mjs` e `cards_validate.py` atualizados.
  - **P2** unidade vazia gerava `"/"` → `productUnitLabel("")` retorna `""`; teste adicionado.
  - **P3** casos de teste faltando (`installmentsInfo` p=5 → null; `productUnitLabel("UNIDADE")` → `/UNIDADE`) → adicionados em `tests/test_cards_ui.mjs`.
  - **P2** `sizes` "subestimaria" larguras → refutado com medição real no Playwright (largura real do card × hint do `sizes`): 1440 = 244,5 × 240; 1280 = 294,8 × 300; 1160 = 275,8 × 300; 1024 = 207,8 × 300; 960 = 293,3 × 297,6; 768 = 354 × 353,3; 390 = 178,2 × 179,4; 360 = 163,2 × 165,6. O hint nunca fica abaixo de ~98% da largura real e é sempre ≥ 160px, então o navegador escolhe `<f>.webp` (não a miniatura `-t.webp`) em todos os viewports; em 1024 apenas superestima. Nenhuma mudança necessária.
  - **Doc** `AGENTS.md` e `PUBLICAR.md` atualizados (schema `d`, seção de promoção e preço, cards, check #14, testes novos).
- `node tools/stamp-assets.mjs`: `app.js: e720bd5b -> ba13455c`. Tokens finais: `styles.css?v=59fe90c1`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=ba13455c`.
- Validação final:
  - `node tools\check.mjs` no projeto: **14/14 PASS** (`3004 itens, 14 setores, Diversos=179, fotos=0, ofertas=0` — catálogo local defasado, esperado).
  - `node tools\check.mjs` no `cards-site`: **14/14 PASS** (`3004 itens, 14 setores, Diversos=179, fotos=1846, ofertas=1`; `1111 foto(s) (2222 arquivos) referenciadas, 0 órfãos`).
  - `test_busca` 11/11, `test_fotos_ui` 12/12, `test_cards_ui` 13/13; `py_compile` exit 0; `unittest` 47 OK (skipped=1).
  - Playwright (`cards_validate.py`, porta 8773, `cards-site`): **128/128 PASS, 0 FAIL** (`cards_validate.out.txt`); 0 pageerror/HTTP/console inesperados; cobre 8 viewports (1440/1280/1160/1024/960/768/390/360), oferta/preço/Pix/parcelas/oferta, filtros, ordenação, setor, kit, "Carregar mais", interações/persistência/stepper, #2504 sem estoque, modal 390/1440, foco por teclado, tema escuro, imagem quebrada e contraste AA (todos os pares ≥ 4,5).
- Nível de validação: **V4 local**. Deploy pendente de OK explícito do usuário.
- Limitações registradas: screenshot da referência (REF-001) não está em disco (fatos transcritos em `reference-inventory.md`); subagentes `architect` e `critic` falharam por cota gratuita do provedor (plano feito pelo orquestrador; revisão por `critic-alt`); fotos reais do ERP têm largura natural pequena (~160–300px), então o candidato `1000w` do `srcset` é apenas o maior arquivo disponível.

## I3 — Deploy em produção (23/12/2026, autorizado pelo usuário)
- `git fetch origin main` no clone `deploy-cer`: `origin/main` avançou de `2da6966` para `0f35fb1` (23/12 15:00; bot rodou com o sync antigo e o `0649` estava sem `d`). `merge --ff-only` aplicado (só `produtos-meta.json` mudou entre `2da6966` e `0f35fb1`).
- Seed `d: 37.9` reaplicado no `0649` do `produtos.json`/`produtos.js` de `origin/main` (`{c,n,u,p,s,g,f,d}`; único item alterado; round-trip de serialização conferido; `produtos.json`/`.js` idênticos, UTF-8 sem BOM/LF).
- Arquivos copiados do projeto para o clone: `app.js`, `styles.css`, `index.html`, `sync_erp.py`, `erp_server.py`, `tools/check.mjs`, `tests/test_fotos_ui.mjs`, `tests/test_cards_ui.mjs`, `tests/test_promocao.py`, `AGENTS.md`, `PUBLICAR.md`, `.rfe/*` (nunca `produtos.*`/assets locais).
- Validação no clone **antes** do commit: `node tools\check.mjs` 14/14 PASS (`3004 itens, 14 setores, Diversos=179, fotos=1846, ofertas=1`; `1111 foto(s) (2222 arquivos) referenciadas, 0 órfãos`); `stamp --check` OK (`styles.css?v=59fe90c1`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=ba13455c`); Node 11/12/13.
- **Falha pega no clone (não aparecia no projeto local sem `d`):** `tests/test_classificacao_catalogo.py::test_estrutura_dos_itens` só aceitava `{c,n,u,p,s,g}` e `{c,n,u,p,s,g,f}` → falhou no `0649` com `d`. Corrigido no projeto e no clone: `CHAVES_VALIDAS` com as 4 variações `[,f][,d]` + validação de `d` (número finito > `p`, não bool, só com `nome_em_promocao(n)`). `unittest` no clone: 47 OK (sem skip); no projeto: 47 OK (skipped=1).
