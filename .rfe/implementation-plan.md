# Implementation Plan — Cards estilo Leroy (identidade CeR) + preço/parcelas/Pix + oferta

> Nota: a chamada ao subagente `architect` falhou por limite de uso gratuito do provedor ("Free usage limit reached") em 23/12/2026. Plano elaborado pelo orquestrador com base na leitura direta do código (baseline em `project-baseline.md`).

> **Nota I6 (23/12/2026, correção do usuário):** em item em promoção o `p` do ERP já é o valor à vista no Pix e o `d` é o preço cheio. Helpers: `fullPrice(p)` = `promo.de || p.p`; `pixPrice(p)` = `p.p` em promoção (10% off arredondado só em item normal); `pixInfo(p)` = `{value}` se `value < fullPrice(p)` senão `null`; `installmentsInfo(p)` sobre `fullPrice(p)`. `.sku-de` não é mais renderizado; selo `−10%` só em item normal; preço principal do 0649 = R$ 37,90, Pix = R$ 33,90, parcelas = até 7x de R$ 5,41. Itens normais inalterados (regra I5). Detalhes em `iteration-log.md` (I6) e `divergence-matrix.md` (D-04/D-06/D-07).

> **Nota I7 (23/12/2026, pedido do usuário):** promoções sempre são para pagamento no Pix. Em promoção (`isPromoName`): "de R$ d" riscado (`.sku-de`), preço principal em vermelho = `pixPrice(p)` (o `p` do ERP, valor do Pix) com a marca `<small class="sku-price__pix">no Pix</small>`, sem `.sku-pix` separado e sem selo `−10%`; parcelas sobre `fullPrice(p)` (original `d`); faixa `OFERTA` + `−N%`. Itens normais inalterados (Pix 10% off arredondado + selo `−10%`). 0649: de R$ 37,90, R$ 33,90 cada no Pix, até 7x de R$ 5,41. Substitui a exibição da I6. Detalhes em `iteration-log.md` (I7) e `divergence-matrix.md` (D-04/D-06/D-07).

> **Nota I8 (23/12/2026, pedido do usuário):** seletor de forma de pagamento na "Minha lista" (painel e drawer): Crédito 1x padrão, Débito, PIX, Dinheiro, com parcelas no crédito (`1x..min(10, floor(total/5))`, mín. R$ 5) e preferência em `localStorage["cer_payment_v1"]` (omitida no padrão). Helpers em `app.js`: `paymentUiCopy`, `parsePaymentPref`, `normalizePaymentMethod`, `normalizeInstallments`, `priceToCents`, `fullPriceCents`, `maxInstallmentsFor`, `installmentValue`, `listTotals`, `buildQuoteMessage`, `buildInlinePriceHtml`; `syncQuotePaymentUI`/`updateQuoteUI` sincronizam painel+drawer; `sendQuoteWhatsApp` usa `buildQuoteMessage`. Regras: linhas da lista sempre no preço cheio (`fullPrice`); crédito = subtotal cheio; PIX/dinheiro = 10% nos normais + `(d − p)` nas promoções; débito = 5,5% sobre o cheio; desconto em múltiplo de R$ 0,10 (meio sobe). Promoção inline (`de R$ d` riscado + valor do Pix em vermelho) nos 4 pontos compactos: bench do hero, mini-spec do setor, preview da busca e paleta de comandos. `tests/test_cards_ui.mjs` passou a 23 checagens. Fora do escopo (inalterado): calculadora, `hydrateKitPrices`, `minPrice` dos setores. Detalhes em `iteration-log.md` (I8).

> **Status (23/12/2026): implementado e validado localmente (V4 local).** Desvios em relação ao plano inicial:
> - o helper de unidade virou `productUnitLabel(u)` (`"cada"` para UN, `"/<u>"` para demais, `""` quando vazia) e é usado no card **e** no modal;
> - o breakpoint de 2 colunas no desktop ficou `(max-width: 1359px) and (min-width: 961px)` (em vez de 1280px), e 821–960 (layout empilhado) usa 3 colunas;
> - `sizes` do `srcset`: `(max-width: 820px) 46vw, (max-width: 960px) 31vw, (max-width: 1359px) 300px, 240px` (medido contra a largura real do card nos 8 viewports);
> - contraste ajustado após 1ª rodada Playwright: `--emerald-text`, `.sku-offer__pct` creme/vermelho, `.sku-pix__badge` com `--emerald-text`, override dark `--ink-secondary` para textos pequenos de preço/parcelas;
> - `tools/check.mjs` tem 14 checagens (check #14 = `tests/test_cards_ui.mjs`);
> - evidências finais em `iteration-log.md` (I1/I2), `divergence-matrix.md` e `acceptance-checklist.md`.

## 1. Dados e sync (`d` = preço regular anterior)
- Schema: `{c,n,u,p,s,g[,f][,d]}` — `d` opcional, número finito com 2 casas, sempre `> p`, só quando o nome contém "PROMOÇÃO" (normalizado sem acento, palavra inteira; aceitar singular/plural).
- `sync_erp.py`:
  - `nome_em_promocao(nome) -> bool` (normaliza NFD, remove diacríticos, `\bpromoc(?:ao|oes)\b`).
  - `mapa_anteriores(existentes) -> dict[str, dict]` (código → item anterior).
  - `preco_regular_anterior(codigo, nome, preco, anteriores) -> float | None`:
    - nome sem promoção → `None`;
    - promoção em andamento com `d` anterior válido (`d > preco`) → mantém `round(d, 2)`;
    - promoção nova (anterior sem "PROMOÇÃO" no nome) com preço anterior > preço novo → `round(preco_anterior, 2)`;
    - caso contrário → `None` (faixa "OFERTA" sem %).
  - Em `sincronizar()`: usar mapa de `existentes`; após `f`, se `de` → `item["d"] = de`.
- `erp_server.py`: importar `nome_em_promocao`, `mapa_anteriores`, `preco_regular_anterior` de `sync_erp` e aplicar a mesma regra em `buscar_produtos_erp()` com `existentes = _carregar_produtos_disco()`.
- Seed: `produtos.json`/`produtos.js` com `"d":37.9` no `0649` (após `f`), idênticos; sem BOM, LF. Sem arquivo extra (o workflow do bot só versiona produtos + fotos).
- `tools/check.mjs`: aceitar `c,n,u,p,s,g[,f][,d]`; validar `d` finito > `p` e só com "PROMOÇÃO" no nome; atualizar comentário/checagens.

## 2. JS (`app.js`)
- Helpers puros:
  - `isPromoName(nome)` (mesma regra normalizada).
  - `promoInfo(p)` → `{ isPromo, de, pct }` (`de` válido = número > `p`; `pct = Math.round((de − p)/de×100)`, só se ≥ 1).
  - `pixPrice(p)` → `Math.round(p.p * 0.9 * 100) / 100` (atualizado em 23/12: múltiplo de R$ 0,10 mais próximo, meio sobe, em aritmética inteira — `floor((round(p*100)*9 + 50)/100)/10`; `pixInfo(p)` omite a linha Pix quando `valor >= p.p`).
  - `installmentsInfo(p)` → `{ n, value } | null`, `n = Math.min(10, Math.floor(p.p / 5))`, só `n ≥ 2`, `value = Math.round((p.p / n) * 100) / 100`.
  - `formatUnit(p)` → `"cada"` para UN; `"/" + u` para demais (com escape no markup).
- `parseProductDisplay`: remover token "PROMOÇÃO" do nome exibido (singular/plural, com/sem acento) antes de formatar; `p.n` intacto para busca.
- Markup:
  - `buildSkuCardMediaHtml(p)` substitui `buildSkuThumbHtml`: `.sku-card__media` (4:3), botão `.sku-card__photo[data-open-product]` com `.product-tile` + `<img class="sku-card__img" src="<hash>.webp" srcset="<hash>-t.webp 160w, <hash>.webp 1000w" sizes="..." loading="lazy" decoding="async" alt="">`; selo `.sku-offer` (absolute, `pointer-events:none`) só se `isPromo`: "OFERTA" + `−pct%`; pill de estoque `.sku-card__stock.sku-stock--in/out`.
  - `buildSkuPriceHtml(p)`: `.sku-de` (se `de`), `.sku-price` (`R$ X <small>cada|/UN</small>`, vermelho em `.is-promo`), `.sku-pix` (`R$ 0,9p à vista no Pix` + `10% off`), `.sku-installments` (`até Nx de R$ Y sem juros`).
  - `buildSkuCardHtml(p, rawQuery, qtyIn)`: `article.sku-card[data-code].is-promo/.is-out/.in-slip` = mídia + corpo (`.sku-meta`: `#código`, setor; `h3.sku-name > button.sku-name__btn`; specs) + preço + `.sku-controls` (`buildSkuControlsHtml`).
  - `buildSkuControlsHtml(p, qtyIn)`: `qtyIn > 0` → `.step-pill` (− qty +) + `.q-consult` (se sem estoque); senão botão `.sku-add[data-code][data-delta="1"]` "Adicionar à minha lista" + `.q-consult`.
  - `renderCatalog`: `#grid` recebe `slice.map(buildSkuCardHtml)`; `patchSkuRow`: `#grid .sku-card[data-code]` → toggle `.in-slip` + troca `.sku-controls`; handler `error` do grid: `.sku-card__img` → `.sku-card.is-broken`/`media.is-broken` + `hidden`.
  - `buildProductModalHtml`: mantém `.product-modal__price` (`R$ X<small>/UN</small>`), adiciona `.product-modal__offer` (faixa "OFERTA −x%" + "de R$ …") quando promo, `.product-modal__pix` e `.product-modal__installments`; mantém +1/+5, WhatsApp, fechar, specs.
  - Texto da lista vazia: "Adicione materiais pelos cards ou usando os kits prontos." (sem citar +1/+5).
- `index.html`: `#grid` passa de `class="sku-list"` para `class="sku-grid"`.

## 3. CSS (`styles.css`)
- Tokens de oferta em `:root` e `[data-theme="dark"]`: `--sale`, `--sale-ink`, `--sale-text`, `--sale-tint` (vermelho acessível nos dois temas; preço de oferta `--sale-text`).
- Grade: `.sku-grid` 3 colunas (desktop), 2 colunas em `(max-width:1280px) and (min-width:961px)` e `(max-width:820px)`; 2 colunas até 360px; cards `min-width:0`, `display:flex; flex-direction:column`.
- Card: `.sku-card` (surface-1, raio `--r-md`, `--shadow-surface`, overflow hidden); `.in-slip` ring âmbar; `.is-out` mídia atenuada e rótulo "Sob consulta".
- Mídia 4:3 com botão cobrindo a área, tile atrás, imagem `object-fit: contain` sobre branco; `.is-broken`/`[hidden]` esconde imagem.
- Faixa `.sku-offer` na base da mídia (vermelho, "OFERTA" à esquerda + pct à direita, `pointer-events:none`).
- Corpo: `.sku-meta` (código âmbar + setor truncado), nome 2 linhas (`line-clamp`), specs; bloco de preço com "de" riscado, preço grande + unidade, Pix + 10% off, parcelas; `.sku-card.is-promo .sku-price` vermelho.
- Controles: `.sku-controls` row; `.sku-add` botão principal (estilo CeR: `--ink`/`--bg`, dark: âmbar), `.step-pill` expandido, `.q-consult` mantido.
- Remover CSS morto de `.sku-list`, `.sku-row*`, `.sku-thumb*`, `.sku-title-line`; manter/reaproveitar `.sku-name`, `.sku-name__btn`, `.sku-specs`, `.spec-chip`, `.sku-code`, `.sku-sector`, `.sku-stock`, `.sku-price`, `.sku-controls`, `.q-add` (modal), `.step-pill`, `.q-consult`; renomear `.sku-row__meta` → `.sku-meta`.
- Hover (fine pointer) e `prefers-reduced-motion`; foco visível (`:focus-visible`) em foto, nome, CTA, stepper, consult.
- Modal: estilos de `.product-modal__offer`, `__pix`, `__installments`.
- Mobile ≤680: paddings/fontes compactos, permitir wrap no CTA; `@media (max-width:680px)` remove regras antigas de `.sku-row`.

## 4. Testes
- Atualizar `tests/test_fotos_ui.mjs` para a nova mídia do card + modal com Pix/parcelas/oferta (mantendo hash/URL/escape/sem foto/tile).
- Criar `tests/test_cards_ui.mjs` (helpers de preço/promoção/parcelas, `parseProductDisplay`, markup do card promo/normal/sem estoque/na lista/escape, controles, modal).
- Criar `tests/test_promocao.py` (unittest): `nome_em_promocao`, `preco_regular_anterior` (início, continuidade, fim, d inválido, sem anterior, preço igual/maior).
- `tools/check.mjs`: schema `d`, check #14 rodando `tests/test_cards_ui.mjs`, incluir novo teste na checagem de sintaxe.
- Rodar `node tools\check.mjs`, `node tests\...`, Python unittest e `node tools\stamp-assets.mjs`.

## 5. Validação visual/interação (Playwright local)
- Servir o projeto (ou fixture) com `http.server` em `127.0.0.1` (nunca `erp_server.py`).
- Viewports: 1440, 1280, 1160, 1024, 960, 768, 390, 360; temas claro/escuro; estados: `0649` promo (busca "cimento"), cards normais, sem foto, sem estoque, item adicionado (stepper), modal aberto, imagem quebrada (rota abortada), busca/filtros/ordenação, "Carregar mais".
- Checagens: sem overflow horizontal, sem erros de console/pageerror, faixa OFERTA só no 0649, textos de preço/Pix/parcelas corretos, foco por teclado, contraste, capturas para registro e comparação com REF-001 (matriz de divergências).
- Atualizar `.rfe/` (iteration-log, divergence-matrix, acceptance-checklist, README) e relatório final.

## 6. Riscos / armadilhas
- Workflow do bot roda `node tools/check.mjs` após o sync: `check.mjs`, `sync_erp.py` e seed precisam ir juntos no mesmo commit (deploy futuro).
- Bot pode rodar entre agora e o deploy e remover o `d` (sync antigo): reaplicar seed ao sincronizar com `origin/main` no deploy.
- `produtos.json` e `produtos.js` precisam continuar idênticos (inclusive seed).
- Não aninhar `<button>` (nome e foto são botões separados; faixa de oferta não é botão).
- Imagens 1000px em 48 cards: lazy + srcset; fallback tile em erro.
- `DISPLAY_CACHE` é limpo em `initCatalog`; título sem "Promoção" não pode afetar a busca (usa `p.n`).
- Cuidado com contraste de `--sale*` nos dois temas e com o painel "Minha lista" (348px) em 1440.
