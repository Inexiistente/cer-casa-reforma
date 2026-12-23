# Acceptance Checklist

## Dados / promoção
- [x] `produtos.json` e `produtos.js` idênticos; `0649` com `"d":37.9` (`{c,n,u,p,s,g,f,d}`), demais itens sem `d` — validado no `cards-site` (`fotos=1846, ofertas=1`; check 14/14). O `produtos.json/.js` local do projeto segue defasado (22/12, 0 fotos/0 ofertas) e não recebeu seed, por design.
- [x] `sync_erp.py`: item com "PROMOÇÃO" no nome recebe `d` do catálogo anterior (preço regular > preço atual) ou mantém `d` existente; sem "PROMOÇÃO" → `d` removido; `d` nunca ≤ `p`; `erp_server.py` usa a mesma regra (função compartilhada) — coberto por `tests/test_promocao.py` (13 testes; `unittest` 47 OK, skipped=1).
- [x] `tools/check.mjs` valida `d` (opcional, após `f`; número finito > `p`; só com "PROMOÇÃO" no nome) e continua PASS (14/14 no projeto e no `cards-site`).

## UI — card
- [x] `#grid` renderiza cards (`.sku-card`) em grade (`#grid.sku-grid`); `data-code` presente; cliques em `[data-open-product]` abrem modal; `[data-code][data-delta]` alteram a lista — validado no Playwright (1440/390) e `tests/test_cards_ui.mjs`.
- [x] Card normal: foto (ou tile), nome (sem "Promoção"), código, setor, "Pronta entrega"/"Sob consulta", preço `R$ X` + unidade ("cada" para UN), Pix = `R$ 0,9p à vista no Pix` (10% off), parcelas `até Nx de R$ Y sem juros` (N = min(10, floor(p/5)), só N ≥ 2), botão "Adicionar à minha lista" — validado em 0647, 0650, 0019, 2916, 3122, 1599, 0327, 3407 e helpers.
- [x] Card em oferta (`0649`): faixa vermelha "OFERTA" + "−11%", "de R$ 37,90" riscado, preço em vermelho, Pix R$ 30,51, até 6x de R$ 5,65 sem juros; sem "Promoção" no título; demais itens sem faixa — validado no Playwright (light/dark, 1440/390) e nos testes.
- [x] Item sem estoque: sem faixa indevida, rótulo "Sob consulta" e link "Consultar no WhatsApp" junto ao CTA (`#2504` em 1440, 390 e 360; stepper + consulta sem sobreposição).
- [x] Item na lista: card `.in-slip` com stepper `− qty +` funcional; `patchSkuRow` atualiza card existente — validado em 390 (adicionar → qty 2 → reload/persistência → remover → dock) e no modal +1.
- [x] Sem foto / foto quebrada: tile do setor permanece visível; `error` em imagem do card trata `.is-broken`/`hidden` — validado com rota abortada em 390 (`cards-390-broken.png`).
- [x] Modal: exibe oferta/"de"/Pix/parcelas e unidade ("cada") quando aplicável, mantém +1/+5, WhatsApp, fechar e specs — validado em 1440 e 390 (abertura, Escape, retorno de foco).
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
- [x] `node tests/test_busca.mjs` (11/11), `node tests/test_fotos_ui.mjs` (12/12, atualizado), `node tests/test_cards_ui.mjs` (13/13, novo), Python `unittest discover` 47 OK (skipped=1).
- [x] Testes novos: preço/Pix/parcelas/promoção/unidade (helpers JS em `test_cards_ui.mjs`) e regra de `d` no sync (`test_promocao.py`).
- [x] `node tools/stamp-assets.mjs` aplicado; tokens em dia (`styles.css?v=59fe90c1`, `assets/balcao.jpg?v=7a5e32f3`, `app.js?v=ba13455c`; `--check` OK).
- [x] Playwright local (`cards_validate.py`, `cards-site` via `http.server` na porta 8773, sem ERP): 128/128 PASS, 0 FAIL nos viewports 1440/1280/1160/1024/960/768/390/360; capturas em `cards-shots/`; 0 pageerror/HTTP/console inesperados.
- [x] Comparação com REF-001 registrada em `divergence-matrix.md` / `iteration-log.md` (limitação: screenshot original não está em disco).
- [x] `verifier` PASS; `critic-alt` sem P0; P1/P2/P3 procedentes aplicados e P2 de `sizes` refutado com medição real.
- [x] Deploy somente com OK explícito do usuário (fora deste checklist até autorização).
