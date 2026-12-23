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
- **Deploy (commit `6b79787`)**: push em `main`; workflow `pages build and deployment` (run `51406731893`) `success`.
- **Produção (HTTPS + Playwright, 23/12 15:28)**: `prod_check.py` 11/11 (tokens `styles.css?v=59fe90c1`/`app.js?v=ba13455c`, `0649` com `d=37.9`, 1846 fotos, 1 oferta, `produtos.js` espelhando `.json`); `prod_validate.py` 21/21 PASS (1440: 3 colunas, busca "cimento" 6 itens, só 0649 com faixa −11%, "de R$ 37,90", "R$ 33,90 cada", Pix R$ 30,51, 6x R$ 5,65; modal; adicionar→stepper; 390: 2 colunas; dark; sem erros de console/rede).
- **Confirmação do sync em produção**: o bot rodou às 18:30Z (run `51407288282`, `success`, sobre `6b79787` com o sync novo) e commitou `95b3007` (só `produtos-meta.json` → 15:30), preservando `d: 37.9` no `0649` (`com_d=1`; `produtos.js` = `produtos.json`).

## I4 — Hotfix das imagens dos cards (23/12/2026, reporte do usuário)
- **Sintoma (usuário):** "as miniaturas não estão mais centralizadas. A imagem está maior que o espaço destinado a ela."
- **Causa medida em produção:** `.sku-card__photo` com `display:grid; place-items:center` fazia o `img` (`width/height:100%`) resolver `height:100%` para a altura intrínseca da foto — 0649: caixa de 355,5 px de altura numa mídia de 183,4 px (offsetBottom −180,9); 0647: 281,4 px; 0650: 194,4 px — estourando a mídia e sendo cortado pelo `overflow:hidden` (o topo da foto ficava visível, o resto cortado atrás do `object-fit`).
- **Correção (`styles.css`):** `.sku-card__photo { display:block }` (em vez de grid + place-items) e `.sku-card__img { object-position:center }`. A imagem passa a ocupar o box interno da mídia (padding incluso) com `object-fit:contain`, centralizada.
- **Regressão:** `cards_validate.py` ganhou `IMG_FIT_JS` (imagem dentro da mídia, `object-fit: contain`, `object-position` central, offsets esquerda/direita e topo/base iguais em ±1,5 px) rodando nos 8 viewports → **136/136 PASS** local; geometria local: 1440 → img 226,9×164,8 em mídia 244,5×183,4; 390 → 165,4×119,9 em 178,2×133,6.
- **Deploy do hotfix (commit `1970f2a`, sobre `95b3007`)**: token `styles.css: 59fe90c1 -> 84990049`; validação no clone (check 14/14, stamp OK, Node 11/12/13, unittest 47 OK); push; Pages run `51409473326` `success`.
- **Produção pós-hotfix:** `prod_check.py` OK (esperando `styles.css?v=84990049`); `prod_validate.py` **23/23 PASS** (inclui imagem contida/centralizada em 1440 e 390); geometria real: 1440 → img 226,9×164,8 dentro de mídia 244,5×183,4 (offsets 8,8/8,8/8,8/9,8); 390 → 165,4×119,9 dentro de 178,2×133,6 (6,4/6,4/6,4/7,4); capturas `inspect-prod-1440-grid.png` / `inspect-prod-390-grid.png`.
- Nota: o watcher do cron das 18:37Z não registrou execução até 18:42Z; a execução das 18:30Z já havia sido confirmada via `gh run list` (run `51407288282`, `success`).

## I5 — Pix arredondado para múltiplo de R$ 0,10 (23/12/2026, pedido do usuário)
- **Pedido:** "criar uma regra que arredondasse os valores do pix".
- **Decisões do usuário (23/12):**
  1. Arredondar para o múltiplo de R$ 0,10 mais próximo (meio sobe): 33,90 → 30,51 → 30,50; 8,10 → 7,29 → 7,30; 1,50 → 1,35 → 1,40; 0,45 → 0,405 → 0,40; 26,55 → 23,895 → 23,90; 12,50 → 11,25 → 11,30; 0,50 → 0,45 → 0,50; 2266,60 → 2039,94 → 2039,90.
  2. Omitir a linha Pix quando o valor arredondado **não fica abaixo do preço cheio** (55 itens do catálogo com preços R$ 0,20/0,30/0,40/0,50 empatam; `0019` R$ 0,40 → sem linha Pix; nada fica acima do preço no catálogo, e a guarda `value < p.p` cobre também 0,39 → 0,40).
- **Catálogo (`pix_stats.py`, 3.004 itens):** 2.403 itens mudam de valor vs arredondamento em centavos; 55 empatam (omitidos); 0 acima do preço; 230 itens têm `p*0,9` com 3 casas.
- **Código (`app.js`):**
  - `pixPrice(p)`: aritmética inteira — `cents = Math.round(p.p * 100)`; `tenths = Math.floor((cents * 9 + 50) / 100)`; retorna `tenths / 10` (constante `PIX_DISCOUNT` removida).
  - `pixInfo(p)`: `{ value }` se `value < p.p`, senão `null`.
  - `buildSkuPriceHtml` e `buildProductModalHtml`: `.sku-pix`/`.product-modal__pix` só são renderizados quando `pixInfo(p)` não é `null` (badge `−10%` e `title="10% de desconto no Pix"` mantidos).
- **Testes:** `tests/test_cards_ui.mjs` (14 checagens; `pixPrice` com os casos acima + novo check `pixInfo`; card 0649 Pix 30,50; 0019 sem Pix; normal 11,30; modal 11,30/30,50 e 0019 sem Pix); `tests/test_fotos_ui.mjs` (13 checagens; modal 0,40 sem Pix; oferta 30,50; novo caso 0647 → 7,30).
- **Validadores:** `cards_validate.py` (0649 30,50; 0647 7,30; 0650 1,40; 1599 157,70; 2916 125,70; 3122 25,50; 0019 sem linha Pix; 0327 13,60; modal 390/1440 30,50; novo check modal 390 do 0019 sem Pix); `prod_validate.py` (30,50/7,30 + novo check 0019 sem linha Pix); `prod_check.py` (token `app.js?v=0425adb8`; app contém `pixInfo`).
- **`node tools/stamp-assets.mjs`:** `app.js: ba13455c -> 0425adb8`. Tokens finais: `styles.css?v=84990049`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=0425adb8`.
- **Validação local:** `node tools\check.mjs` **14/14 PASS** no projeto e no `cards-site` (`fotos=1846, ofertas=1` no `cards-site`); Node `test_busca` 11/11, `test_fotos_ui` 13/13, `test_cards_ui` 14/14; `py_compile` exit 0; `unittest` 47 OK (projeto skipped=1; `cards-site` 47 OK); Playwright (`cards_validate.py`): **137/137 PASS, 0 FAIL** (inclui 0019 sem Pix no card e no modal 390).
- **Deploy (commit `afcd347`, sobre `9e64c24` do bot 16:00)**: arquivos copiados do projeto (`app.js`, `index.html`, `tests/test_cards_ui.mjs`, `tests/test_fotos_ui.mjs`, `AGENTS.md`, `PUBLICAR.md`, `.rfe/*`); validação no clone antes do push: `check.mjs` 14/14 (`fotos=1846, ofertas=1`, `0 órfãos`), `stamp --check` OK, Node 11/13/14, unittest 47 OK; push em `main`; Pages run `51414020299` `success` (23/12 19:03Z).
- **Produção (HTTPS + Playwright):** `prod_check.py` **OK** (15 checks: tokens `styles.css?v=84990049`/`app.js?v=0425adb8`, `0649` com `d=37.9`, 1846 fotos/1 oferta, `produtos.js` = `.json`, `app.js` com `pixInfo`); `prod_validate.py` **24/24 PASS** (1440: 0649 Pix R$ 30,50, 0647 Pix R$ 7,30, 0019 sem linha Pix; modal 0649 Pix R$ 30,50; 390: 0649 Pix R$ 30,50, dark, imagens contidas/centralizadas; sem erros). A 1ª rodada teve 1 FAIL intermitente no check da foto do 0649 (`complete=False`, `loading="lazy"` ainda carregando); a 2ª rodada deu 24/24 PASS com a mesma imagem carregada (`naturalWidth=57`), confirmando flake de tempo do validador.
- **Revisão adversarial (`critic-alt`):** sem P0/P1 de código; aritmética conferida em 1.000.000 de centavos (0 erros de FP); card/modal consistentes; sem resíduo de `PIX_DISCOUNT`. Achados tratados:
  - **P3** — adicionados casos de floating point (`0,29 → 0,30`; `0,57 → 0,50`; `0,35 → 0,30`; `1,15 → 1,00`; `4,05 → 3,60`; `10,05 → 9,00`) e extremos (`p=0`, `p=-5`, `{}` → `null`) em `tests/test_cards_ui.mjs`.
  - **P2** — verificação exaustiva (`pix_exhaustive.mjs`, carregando o `app.js` real em vm) sobre os 3.004 itens: 55 sem Pix (`0,20×3, 0,30×19, 0,40×19, 0,50×14`), 2.949 com Pix, **0 com Pix ≥ preço**, 0 divergências vs aritmética BigInt exata, 0 cards/modais inconsistentes; 1.000.000 de centavos (R$ 0,01–10.000,00) sem erro de FP.
- Nível de validação: **V4 local + V4 em produção**.

## I6 — Pix de promoção usa o preço do ERP; cheio = `d` (23/12/2026, correção do usuário)
- **Reporte do usuário:** "Mas tem um problema, O cimento, no caso, que o que está em promoção, esse R$ 33,90 é o valor dele no Pix." — o R$ 30,50 exibido (10% sobre 33,90) estava errado.
- **Decisão do usuário (23/12):** opção "Cheio R$ 37,90 + Pix R$ 33,90": preço principal = `d` (R$ 37,90), linha "R$ 33,90 à vista no Pix" sem selo `−10%`, faixa `OFERTA −11%`, sem "de" riscado, parcelas sobre o cheio. Itens normais (sem "PROMOÇÃO") inalterados.
- **Correção de conta sinalizada:** aplicando a regra existente de parcelas (mínimo R$ 5 por parcela) sobre o cheio R$ 37,90 → **até 7x de R$ 5,41** (não "6x de R$ 6,32" como no exemplo escrito na opção); regra existente mantida.
- **Código (`app.js`):** `fullPrice(p)` = `promo.de || p.p`; `pixPrice(p)` = `p.p` em promoção (10% off arredondado só em item normal); `pixInfo(p)` = `{value}` se `value < fullPrice(p)` senão `null`; `installmentsInfo(p)` sobre `fullPrice(p)`; `buildSkuPriceHtml`/`buildProductModalHtml` usam `fullPrice(p)`, não renderizam `.sku-de` e só põem o selo `−10%` em item normal; no modal `offerHtml` = só `buildPromoBadgeHtml(p, true)`.
- **`stamp-assets`:** `app.js: 0425adb8 -> 0500cb09` (tokens: `styles.css?v=84990049`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=0500cb09`; `styles.css` inalterado; `.sku-de` fica órfão no CSS).
- **Testes:** `tests/test_cards_ui.mjs` **15/15** (novo check `fullPrice`; `pixPrice` promo=33.9; `pixInfo` promo; `installmentsInfo` 7x 5,41 / PROMO_SEM_D 10x 9,99 / PROMO_D_INVALIDO 4x 5,00; card 0649 cheio R$ 37,90, Pix R$ 33,90 sem badge, sem `sku-de`, 7x de R$ 5,41; PROMO_SEM_D sem linha Pix; modal promo); `tests/test_fotos_ui.mjs` **13/13** (modal OFERTA sem `sku-de`, cheio R$ 37,90, Pix R$ 33,90 sem badge, 7x de R$ 5,41; 0647 Pix R$ 7,30 com badge).
- **Validadores:** `cards_validate.py` (0649 sem `de`, cheio R$ 37,90, Pix R$ 33,90 sem `-10%`, 7x de R$ 5,41, `des==0`, label viewport R$ 37,90, modal 390/1440, `report_contrast` condicional para `.sku-de`); `prod_validate.py` (`pixBadge` no card/modal; 0649/0647/modal/390 atualizados).
- **Validação local:** `node tools\check.mjs` **14/14 PASS** no projeto e no `cards-site`; Node `test_cards_ui` 15/15, `test_fotos_ui` 13/13; `py_compile` exit 0; `pix_exhaustive.mjs` PASS (1.000.000 de centavos 0 erros; 3.004 itens: normais sem Pix=55, com Pix=2.948; promoção=1 `0649` full 37.9/pix 33.9/inst 7x 5.41/badge false; `Pix>=cheio`=0, divergências/renders inconsistentes=0); Playwright `cards_validate.py`: **138/138 PASS, 0 FAIL** (contraste light: preco=6.11, pix=9.8, pix valor=18.07, parcelas=5.32; dark: pix=8.58, pix valor=15.91).
- **Fora do escopo (inalterado):** "Minha lista" (total/linhas), `bench-item__price`, `spec-mini-row`, `pop-row__price` e `cmd-item__price` seguem usando `brl.format(p.p)` → no 0649 continuam R$ 33,90; perguntar ao usuário se deve mudar.
- **Deploy:** pendente.
