# Acceptance Checklist

## Dados / promoção
- [x] `produtos.json` e `produtos.js` idênticos; `0649` com `"d":37.9` (`{c,n,u,p,s,g,f,d}`), demais itens sem `d` — validado no `cards-site` (`fotos=1846, ofertas=1`; check 14/14). O `produtos.json/.js` local do projeto segue defasado (22/12, 0 fotos/0 ofertas) e não recebeu seed, por design.
- [x] `sync_erp.py`: item com "PROMOÇÃO" no nome recebe `d` do catálogo anterior (preço regular > preço atual) ou mantém `d` existente; sem "PROMOÇÃO" → `d` removido; `d` nunca ≤ `p`; `erp_server.py` usa a mesma regra (função compartilhada) — coberto por `tests/test_promocao.py` (13 testes; `unittest` 47 OK, skipped=1).
- [x] `tools/check.mjs` valida `d` (opcional, após `f`; número finito > `p`; só com "PROMOÇÃO" no nome) e continua PASS (14/14 no projeto e no `cards-site`).

## UI — card
- [x] `#grid` renderiza cards (`.sku-card`) em grade (`#grid.sku-grid`); `data-code` presente; cliques em `[data-open-product]` abrem modal; `[data-code][data-delta]` alteram a lista — validado no Playwright (1440/390) e `tests/test_cards_ui.mjs`.
- [x] Card normal: foto (ou tile), nome (sem "Promoção"), código, setor, "Pronta entrega"/"Sob consulta", preço `R$ X` + unidade ("cada" para UN), Pix = 10% off arredondado para o múltiplo de R$ 0,10 mais próximo (meio sobe) exibido como `R$ Y à vista no Pix −10%` **somente quando Y < preço cheio** (itens de R$ 0,20–0,50 ficam sem linha Pix), parcelas `até Nx de R$ Y sem juros` (N = min(10, floor(p/5)), só N ≥ 2), botão "Adicionar à minha lista" — validado em 0647 (7,30), 0650 (1,40), 0019 (sem Pix), 2916 (125,70), 3122 (25,50), 1599 (157,70), 0327 (13,60), 3407 (168,30) e helpers.
- [x] Card em oferta (`0649`, regra I7): faixa vermelha "OFERTA" + "−11%", "de R$ 37,90" riscado, preço principal em vermelho R$ 33,90 cada (valor do Pix) com marca "no Pix", sem linha Pix separada/sem selo `−10%`, parcelas sobre o original: até 7x de R$ 5,41 sem juros; sem "Promoção" no título; demais itens sem faixa — validado no Playwright (light/dark, 1440/390/360) e nos testes.
- [x] Item sem estoque: sem faixa indevida, rótulo "Sob consulta" e link "Consultar no WhatsApp" junto ao CTA (`#2504` em 1440, 390 e 360; stepper + consulta sem sobreposição).
- [x] Item na lista: card `.in-slip` com stepper `− qty +` funcional; `patchSkuRow` atualiza card existente — validado em 390 (adicionar → qty 2 → reload/persistência → remover → dock) e no modal +1.
- [x] Sem foto / foto quebrada: tile do setor permanece visível; `error` em imagem do card trata `.is-broken`/`hidden` — validado com rota abortada em 390 (`cards-390-broken.png`).
- [x] Modal: exibe oferta/Pix/parcelas e unidade ("cada") quando aplicável, mantém +1/+5, WhatsApp, fechar e specs — validado em 1440 e 390 (abertura, Escape, retorno de foco).
- [x] Lista vazia e textos auxiliares não mencionam mais "+1/+5" como únicos meios ("Adicione materiais pelos cards ou usando os kits prontos.").

## Layout / acessibilidade
- [x] 1440/1280: 3 colunas em 1440 e 2 em 1280 na coluna central, sem overflow horizontal; sidebar e painel "Minha lista" intactos (1280 tem sidebar+painel e 2 colunas; medição real de largura registrada).
- [x] 1160/1024/960/768: 2 col em 1160/1024, 3 col no layout empilhado em 960 (821–960) e 2 col em 768, sem overflow; sidebar vira faixa horizontal em ≤960 como antes.
- [x] 390/360: 2 colunas legíveis, CTA sem corte, preços sem overflow; largura real do card 178,2/163,2 px.
- [x] Dark theme: contraste legível em preço, oferta, Pix, parcelas e botões (todos os pares ≥ 4,5; `--ink-secondary` para textos pequenos no escuro).
- [x] Teclado/foco visível em foto, nome, CTA e stepper (`:focus-visible`, outline 2px âmbar; Tab testado em 1440); `aria-label` na faixa de oferta; `prefers-reduced-motion` respeitado.
- [x] `aria-live`/contador `#resultCount` e "Carregar mais" inalterados (48 → 96 cards; contador 3.004 itens).

## Testes / validação
- [x] `node tools/check.mjs` PASS (14/14) no projeto e no `cards-site`.
- [x] `node tests/test_busca.mjs` (11/11), `node tests/test_fotos_ui.mjs` (13/13, atualizado), `node tests/test_cards_ui.mjs` (15/15, atualizado), Python `unittest discover` 47 OK (skipped=1).
- [x] Testes novos: preço/Pix/parcelas/promoção/unidade (helpers JS em `test_cards_ui.mjs`, incluindo `pixInfo` e casos de arredondamento/empate) e regra de `d` no sync (`test_promocao.py`).
- [x] `node tools/stamp-assets.mjs` aplicado; tokens em dia (`styles.css?v=095306ec`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=f91caad3`; `--check` OK).
- [x] Playwright local (`cards_validate.py`, `cards-site` via `http.server` na porta 8773, sem ERP): 137/137 PASS, 0 FAIL nos viewports 1440/1280/1160/1024/960/768/390/360; capturas em `cards-shots/`; 0 pageerror/HTTP/console inesperados.
- [x] Comparação com REF-001 registrada em `divergence-matrix.md` / `iteration-log.md` (limitação: screenshot original não está em disco).
- [x] `verifier` PASS; `critic-alt` sem P0; P1/P2/P3 procedentes aplicados e P2 de `sizes` refutado com medição real.
- [x] Deploy somente com OK explícito do usuário (fora deste checklist até autorização).

## I5 — Pix arredondado (23/12/2026, pedido do usuário)
- [x] `pixPrice(p)` arredonda 10% off para múltiplo de R$ 0,10 mais próximo (meio sobe) em aritmética inteira; `pixInfo(p)` devolve `null` quando `valor >= p.p`.
- [x] Card e modal omitem `.sku-pix`/`.product-modal__pix` quando não há desconto real (ex.: 0019 R$ 0,40 → sem Pix); 55 itens do catálogo ficam sem linha Pix, 0 ficam acima do preço.
- [x] Testes atualizados: `test_cards_ui.mjs` 14/14 (novo check `pixInfo`, casos 30,5/7,3/11,3/23,9/1,4/0,4/0,5/2039,9), `test_fotos_ui.mjs` 13/13 (0019 sem Pix; 0647 → 7,30); Playwright local 137/137 PASS; `check.mjs` 14/14; `unittest` 47 OK.
- [x] Deploy `afcd347` (sobre `9e64c24` do bot): Pages run `51414020299` `success`; `prod_check.py` OK; `prod_validate.py` 24/24 PASS (0649 Pix R$ 30,50, 0647 R$ 7,30, 0019 sem Pix, modal 1440/390).

## I6 — Pix de promoção usa o preço do ERP; cheio = `d` (23/12/2026, correção do usuário)

> Nota: a exibição da I6 foi substituída pela I7 (23/12) — ver seção I7.
- [x] Regra confirmada pelo usuário: no `0649` (em promoção) o `p` do ERP (R$ 33,90) já é o valor à vista no Pix e o `d` (R$ 37,90) é o preço cheio; opção escolhida: "Cheio R$ 37,90 + Pix R$ 33,90".
- [x] `fullPrice(p)` = `promo.de || p.p` (cheio = `d` válido em promoção, senão `p`); `pixPrice(p)` = `p.p` em promoção e 10% off arredondado (I5) nos itens normais; `pixInfo(p)` = `{value}` se `value < fullPrice(p)` senão `null`; `installmentsInfo(p)` calcula sobre `fullPrice(p)` (0649 → até 7x de R$ 5,41; promoção sem `d` válido → sem linha Pix e parcelas sobre `p`).
- [x] Card e modal: `.sku-price`/`.product-modal__price` usam `fullPrice(p)`; `.sku-de` não é mais renderizado; selo `−10%` só em item normal; em promoção `.sku-pix`/`.product-modal__pix` = "R$ 33,90 à vista no Pix" sem selo; faixa `OFERTA −11%` mantida; itens normais inalterados (0647 R$ 8,10 → Pix R$ 7,30 com selo `−10%`).
- [x] Testes: `test_cards_ui.mjs` 15/15 (novo check `fullPrice`; `pixPrice`/`pixInfo` promo; card 0649 cheio 37,90/Pix 33,90 sem badge/7x 5,41/sem `sku-de`; `PROMO_SEM_D` sem Pix; modal promo); `test_fotos_ui.mjs` 13/13 (modal OFERTA sem `sku-de`, cheio 37,90, Pix 33,90 sem badge, 7x 5,41; 0647 Pix 7,30 com badge).
- [x] Exaustivo (`pix_exhaustive.mjs`, `app.js` real em vm): 1.000.000 de centavos 0 erros; 3.004 itens → normais sem Pix=55, com Pix=2.948; promoção=1 (`0649`: cheio 37,9, Pix 33,9, 7x 5,41, sem badge); `Pix >= cheio`=0, divergências=0.
- [x] `cards_validate.py` **138/138 PASS** local (0649 sem `de`, cheio R$ 37,90, Pix R$ 33,90 sem `-10%`, 7x R$ 5,41, modal 390/1440, contraste light/dark condicional para `.sku-de`); `check.mjs` 14/14 (projeto e `cards-site`); `stamp --check` OK (`app.js?v=0500cb09`, `styles.css?v=84990049`); `unittest` 47 OK.
- [x] Deploy `4619f26` (sobre `9556ed2` do bot 16:30): clone validado (`check.mjs` 14/14, `stamp --check` OK, Node 11/15/13, `unittest` 47 OK, `produtos.*` intactos); Pages run `51419600500` `success`; `prod_check.py` OK (15 checks, token `app.js?v=0500cb09`, `fullPrice` presente, sem `sku-de`); `prod_validate.py` **24/24 PASS** (0649 cheio R$ 37,90/Pix R$ 33,90 sem selo/7x R$ 5,41/sem `de`; 0647 Pix R$ 7,30 com selo; modal 1440; 390; dark).
- [x] Revisão adversarial `critic-alt`: sem P0/P1/P2; P3 opcional registrado (`pixPrice({})` → `NaN`, herdado de I5, sem efeito no render).
- [ ] Fora do escopo (perguntar ao usuário): "Minha lista" (total/linhas), `bench-item__price`, `spec-mini-row`, `pop-row__price` e `cmd-item__price` continuam usando `p` (R$ 33,90 no 0649).

## I7 — Promoção sempre no Pix: preço em vermelho = Pix, "de" riscado, parcelas no original (23/12/2026, pedido do usuário)
- [x] Regra do usuário: promoções sempre são para pagamento no Pix; mostrar "de R$ 37,90" riscado, valor da promoção em vermelho = valor do Pix (R$ 33,90) com marca "no Pix", parcelas sobre o valor original (R$ 37,90 → até 7x de R$ 5,41), faixa `OFERTA −11%`.
- [x] `app.js`: card e modal em promoção exibem `.sku-de` "de R$ 37,90", `.sku-price`/`.product-modal__price` em vermelho = `pixPrice(p)` (R$ 33,90, `p` do ERP) + `<small class="sku-price__pix">no Pix</small>`, sem `.sku-pix`/`.product-modal__pix` e sem selo `−10%`; `installmentsInfo` sobre `fullPrice(p)` (original `d`) → 7x de R$ 5,41; promoção sem `d` válido: preço `p` no Pix, sem "de", sem linha Pix, parcelas sobre `p`. Itens normais inalterados.
- [x] `styles.css`: marca "no Pix" (`.sku-price__pix`, `--emerald-text`; contraste 7,43 claro / 9,5 escuro); tokens novos via stamp (`styles.css?v=095306ec`, `app.js?v=f91caad3`).
- [x] Testes: `test_cards_ui.mjs` 15/15 (card 0649: de 37,90, 33,90 no Pix, sem linha Pix/sem −10%, 7x 5,41; sem d: preço no Pix; modal promo); `test_fotos_ui.mjs` 13/13 (modal OFERTA); `pix_exhaustive.mjs` PASS (1.000.000 centavos 0 erros; 3.004 itens: normais sem Pix=55/com Pix=2.948; promoção=1 `0649` de R$ 37,90/main 33,90/pix 33,90/7x 5,41; renders inconsistentes=0).
- [x] `cards_validate.py` **137/137 PASS** local (0649 de R$ 37,90, preço R$ 33,90 cada no Pix, sem linha Pix/sem −10%, 7x R$ 5,41; modal 390/1440; contraste light/dark; sem overflow em 390/360 — preço 135,7px dentro do card); `check.mjs` 14/14 (projeto e `cards-site`); `stamp --check` OK; `unittest` 47 OK.
- [x] Revisão adversarial `critic-alt`: sem P0/P1/P2; cascata CSS, `white-space` em 360px, `sku-de` restaurado, tokens e docs verificados. P3 registrados (não alterados para manter mudança mínima; entrada inválida já reprova no `tools/check.mjs` e renderiza `R$ NaN` de qualquer forma): `installmentsInfo({})` → `{n: NaN, value: NaN}` e `pixPrice({})` → `NaN` (herdado de I5; `pixInfo` devolve `null`). Tokens/contagem defasados no topo deste checklist corrigidos.
- [x] Deploy `bef9247` (sobre `df50f83`; bot sem avanço): clone validado (`check.mjs` 14/14, `stamp --check` OK, Node 15/13/11, `unittest` 47 OK, `produtos.*` intactos); Pages run `51424503362` `success`; `prod_check.py` OK (15 checks; tokens `styles.css?v=095306ec`/`app.js?v=f91caad3`; app com `fullPrice`/`pixInfo`/`sku-price__pix`/`sku-de`); `prod_validate.py` **24/24 PASS** (0649 de R$ 37,90, R$ 33,90 cada no Pix, sem linha Pix/sem −10%, 7x R$ 5,41, preço vermelho; 0647 inalterado R$ 8,10/Pix R$ 7,30 com selo; 0019 sem Pix; modal 1440/390; dark `#ff8a80`; sem erros de console/HTTP/pageerror).
