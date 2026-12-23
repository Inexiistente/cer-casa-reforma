# AGENTS.md — CeR Casa e Reforma (site estático)

Guia para agentes/devs que forem mexer neste repositório. Leia antes de editar.

## Visão geral

Site estático da loja **CeR Casa e Reforma** (materiais de construção, Belo Horizonte)
publicado em `https://cercasaereforma.com.br/` via GitHub Pages
(`Inexiistente/cer-casa-reforma`, branch `main`, pasta raiz).

- `index.html` + `styles.css` + `app.js` — interface (vanilla JS, sem build/bundler).
- `produtos.json` / `produtos.js` / `produtos-meta.json` — catálogo publicado
  (~3.004 SKUs `{c,n,u,p,s,g[,f][,d]}`; `f` = hash8 da foto, opcional; `d` = preço
  regular anterior, opcional e só em promoção). **Gerados pelo bot do ERP** a cada
  30 min; não editar à mão (exceto reclassificação em lote via
  `tools/reclassificar_catalogo.py`).
- `assets/produtos/` — fotos dos produtos geradas pelo sync: `<hash8>-t.webp`
  (miniatura 160px) e `<hash8>.webp` (até 1000px), content-addressed, deduplicadas
  por hash. Não editar à mão; a poda de órfãos é automática no sync.
- `classificador.py` — regras regex ordenadas que definem o setor (`g`) de cada
  produto a partir do nome (`n`). **Fonte de verdade do campo `g`.**
- `sync_erp.py` — sync Playwright → CentauroCloud (roda no GitHub Actions).
- `erp_server.py` + `start_server.bat` + `requirements.txt` — servidor local
  opcional (FastAPI) que serve o site e expõe `/api/produtos` e `/api/erp/*`.
- `.github/workflows/sync-erp.yml` — workflow agendado (`schedule` + `workflow_dispatch`).
- `PUBLICAR.md` — instruções de publicação e produção.
- `tools/` — `reclassificar_catalogo.py`, `stamp-assets.mjs`, `check.mjs`.
- `tests/` — testes Python (stdlib `unittest`: classificador, catálogo, fotos e
  promoção) e testes Node sem dependências (`test_busca.mjs`, `test_fotos_ui.mjs`,
  `test_cards_ui.mjs`).

## Comandos úteis

Requerem apenas Node 18+ (sem dependências npm):

```powershell
node tools\check.mjs              # checagens do site/catálogo/fotos (exit 0 = PASS; inclui busca, UI de fotos e cards)
node tests\test_busca.mjs         # só a regressão da busca do catálogo
node tests\test_fotos_ui.mjs      # só a regressão da UI de fotos (mídia do card + modal)
node tests\test_cards_ui.mjs      # só a regressão dos cards (oferta, Pix, parcelas, unidade, markup) e da "Minha lista" I8 (pagamento, totais, WhatsApp, preço inline)
node tools\stamp-assets.mjs       # atualiza ?v=<hash> em index.html
node tools\stamp-assets.mjs --check
node --check app.js               # sintaxe JS
```

Python (use um Python 3.11+ com `fastapi`, `uvicorn`, `playwright`, `pillow` para o
servidor/sync; nos testes basta a stdlib e, para os casos de geração de imagem em
`test_fotos.py`, Pillow — sem ele esses casos são pulados). Nesta máquina o `python`
não está no PATH; o venv funcional fica em
`..\centauro-sync-master\.venv\Scripts\python.exe`:

```powershell
$py = "..\centauro-sync-master\.venv\Scripts\python.exe"
& $py -X utf8 -m unittest discover -s tests -t . -v     # testes Python
& $py -X utf8 tools\reclassificar_catalogo.py            # dry-run do classificador
& $py -X utf8 tools\reclassificar_catalogo.py --apply    # regrava produtos.json/.js
cmd /c "start_server.bat --check"                       # mostra o Python escolhido
cmd /c "start_server.bat"                               # sobe servidor local
```

## Convenções e armadilhas

### Classificação (`classificador.py`)

- A ordem de `_RULES` importa: regras específicas vêm antes das genéricas
  (ex.: EPI antes de "luva" hidráulica; Casa antes de Ferramentas).
- Os padrões **começam** com `\b` (wrapper), mas **não terminam** com `\b`. O `\b`
  final rejeitava alternativas terminadas em caractere não-alfanumérico (`c/`)
  ou que são prefixo de palavra maior (`esg` em "ESGOTO", `reducao 1` em
  "REDUÇÃO 100"). Não recoloque `\b` no fim do wrapper.
- Cuidado com alternativas "soltas" que roubam itens de outro setor:
  qualifique termos curtos (`te\s+`, `reg\.?\s+`, `escova\s+sanitaria`,
  `varao\s+multiuso`, `cunha\s+c/`, `tela\s+...`, `capa\s+de\s+chuva`).
- `Diversos` é o fallback e também tem regra explícita (regra 2) para itens
  intencionalmente diversos (pilhas, lonas, arame, caixa de correio, etc.).
- Fluxo seguro para mexer nas regras:
  1. edite `classificador.py`;
  2. `python tools\reclassificar_catalogo.py` (dry-run) e revise a matriz de
     transições + amostras;
  3. `python tools\reclassificar_catalogo.py --apply` (só o campo `g` muda);
  4. rode de novo o dry-run (deve dar 0 mudanças) e os testes Python;
  5. atualize `tests/test_classificador.py` com casos novos/armadilhas.
- O teste `tests/test_classificacao_catalogo.py` garante o invariante
  `g gravado == classificar_produto(n)` para todos os itens.

### Catálogo e cache

- `produtos.js` é exatamente `window.CER_PRODUCTS=<json>;\n` com o mesmo JSON de
  `produtos.json` (sem espaços, UTF-8). O check valida a igualdade.
- **Não** versione `produtos.js`/`produtos.json` com `?v=`: o bot do ERP regrava
  esses arquivos a cada 30 min sem passar pelo stamp.
- Depois de editar `styles.css`, `app.js` ou `assets/balcao.jpg`, rode
  `node tools/stamp-assets.mjs` (ou `npm run stamp`) para atualizar
  `styles.css?v=`, `app.js?v=` e `assets/balcao.jpg?v=` em `index.html`.
  `node tools/check.mjs` falha se os tokens estiverem defasados.
- `index.html` usa UTF-8 sem BOM. Evite regravá-lo com ferramentas que mudem
  encoding/line endings; o `stamp-assets.mjs` troca apenas os tokens.
- **Busca do catálogo (`app.js`):** `productMatchesQuery()` compara o texto
  somente com o nome do produto (`p.n`); o setor (`p.g`) fica de fora de
  propósito (buscar "cimento" não pode trazer todos os itens da categoria
  "Cimento, Blocos e Telhas"). O código (`p.c`) só é comparado quando o termo
  vem com `#` (`#2795`). A mesma função é usada pelo grid, pelo preview do hero
  e pela paleta de comandos; o teste `tests/test_busca.mjs` protege isso.

### Fotos de produtos (`f` e `assets/produtos/`)

- **Origem:** no `/produtos/datatable`, o campo `arquivo` (já pedido pelo sync)
  vem como HTML `<img src="...">`: foto real = `data:image/...;base64,...`
  (o mime declarado é sempre `image/jpeg`, mas o formato real pode ser JPEG,
  WebP, PNG ou AVIF); sem foto = placeholder `produto-sem-imagem.jpg`. Não há URL
  pública da foto.
- **Catálogo:** cada item com foto real ganha o campo opcional `f` (8 hex =
  `sha256(bytes originais)[:8]`); itens em promoção podem ganhar `d` (preço regular
  anterior) depois de `f`. A ordem é fixa: `{c,n,u,p,s,g[,f][,d]}` (item sem foto
  nem promoção fica `{c,n,u,p,s,g}`; sem foto e com promoção, `{c,n,u,p,s,g,d}`).
- **Arquivos:** `assets/produtos/<f>-t.webp` (miniatura, lado máx. 160px, q72) e
  `assets/produtos/<f>.webp` (foto maior, lado máx. 1000px, q80). Nomes imutáveis
  por conteúdo → cache pode ser eterno; **não** recebem `?v=` no `index.html` e
  não devem ser editados à mão. `assets/produtos/.gitkeep` mantém o diretório
  versionado mesmo sem fotos.
- **Pipeline (`sync_erp.py`):** `registrar_foto()` (no mesmo laço de coleta dos
  produtos, após os filtros) extrai o `src` e decodifica o base64 →
  `fotos_raw[hash]`; `materializar_fotos()` gera só o que falta (par existente é
  reaproveitado sem abrir a imagem nem importar Pillow; sem upscale; fundo branco
  para alpha; EXIF transpose; falha individual → item fica sem `f` e o sync
  continua) e remove `f` de hashes sem par válido; depois de gravar
  `produtos.json/.js/-meta`, `podar_fotos_orfas()` remove `^[0-9a-f]{8}(-t)?\.webp$`
  não referenciados (preserva `.gitkeep` e nomes fora do padrão).
- **`erp_server.py`:** `buscar_produtos_erp()` reutiliza os mesmos helpers e
  `_executar_sync()` poda órfãos após `_salvar_produtos_disco()` — sem isso o sync
  local apagaria `f`. A rota estática já serve `assets/produtos/`.
- **Workflow:** instala `playwright` + `pillow`; roda `python sync_erp.py` e só
  então `node tools/check.mjs` (pós-sync, antes do publish — o próprio sync repara
  fotos, evitando deadlock); o publish usa
  `git add -A -- produtos.json produtos.js produtos-meta.json assets/produtos` e
  `git diff --cached --quiet` para detectar inclusões/remoções.
- **Check (`tools/check.mjs`):** aceita `{c,n,u,p,s,g[,f][,d]}`, valida `f` com
  `^[0-9a-f]{8}$`, exige `<f>.webp` e `<f>-t.webp` não vazios, reprova órfãos em
  `assets/produtos/` e executa `tests/test_fotos_ui.mjs` e `tests/test_cards_ui.mjs`
  (check #14). Para `d`: número finito `> p` e só com "PROMOÇÃO" no nome.
- **UI (`app.js`/`styles.css`):** o catálogo é uma grade de cards `.sku-grid` >
  `.sku-card` (3 colunas ≥1360px; 2 em 961–1359px e ≤820px; 3 no layout empilhado
  821–960px), no lugar das antigas linhas `.sku-row`. Cada card tem: mídia 4:3
  (`.sku-card__media`) com o tile do setor (`getSectorCadSvg(p.g)`) atrás da foto
  (`<f>.webp` com `srcset` `<f>-t.webp 160w`/`<f>.webp 1000w`, `loading="lazy"`,
  `decoding="async"`), pill de estoque (`Pronta entrega`/`Sob consulta`), faixa
  `OFERTA` (só em promoção), meta `#código` + setor, nome (`.sku-name__btn`, clamp
  de 2 linhas), preço principal (`R$ X` + unidade: `p`; em promoção é o valor do
  Pix `p` em vermelho com a marca "no Pix" e o `d` como "de" riscado), linha Pix
  (só em item normal; omitida quando o arredondamento não fica abaixo do preço
  cheio), parcelas e o controle: botão
  "Adicionar à minha lista" (`.sku-add`) que vira stepper `− qty +` (`.step-pill`)
  quando o item está na lista; sem estoque mantém o link de consulta no WhatsApp
  (`.q-consult`). Helpers puros testados em Node/vm: `productPhotoHash/ThumbUrl/
  PhotoUrl`, `buildSkuCardMediaHtml`, `buildSkuPriceHtml`, `buildSkuCardHtml`,
  `buildSkuControlsHtml`, `buildProductModalHtml`, `promoInfo`, `fullPrice`,
  `pixPrice`, `pixInfo`, `installmentsInfo`, `productUnitLabel`; na "Minha lista"
  (I8): `paymentUiCopy`, `parsePaymentPref`, `normalizePaymentMethod`,
  `normalizeInstallments`, `listTotals`, `buildQuoteMessage`,
  `buildInlinePriceHtml`, `buildSlipItemMarkup` e `syncQuotePaymentUI`. Imagem quebrada é capturada no `#grid`
  (`error` em `.sku-card__img` → `img.hidden = true` + `.sku-card__media.is-broken`
  revela o tile). No modal, clicar na foto (`.sku-card__photo`) ou no nome abre um
  `<dialog class="product-dialog">` criado dinamicamente com a foto maior
  (`<f>.webp`), oferta (faixa + "de" riscado)/Pix/parcelas, dados do produto, +1/+5 e WhatsApp; fecha
  com Esc, × ou clique fora, devolve o foco ao gatilho e fecha antes de
  `mutateQuote`/`toast` (o `<dialog>` fica na top layer).

### Promoção e preço de exibição (`d` e regras de preço)

- **Detecção:** o ERP sinaliza oferta pela palavra "PROMOÇÃO"/"PROMOÇÕES" no nome
  (`n`), reconhecida sem acento/caixa (`nome_em_promocao()` em `sync_erp.py`,
  `isPromoName()` em `app.js`, `nomeEmPromocao()` em `tools/check.mjs`). O título
  exibido remove a palavra (`parseProductDisplay`), mas a busca continua usando `p.n`
  inteiro (buscar "promocao" acha os itens).
- **Campo `d`:** preço regular anterior (número `> p`, arredondado a 2 casas),
  gravado pelo sync em `sync_erp.py` (`mapa_anteriores` + `preco_regular_anterior`)
  e replicado em `erp_server.py`. Regras: promoção nova (item antes normal) usa o
  preço anterior; promoção em andamento (anterior já com "PROMOÇÃO" no nome) mantém
  o `d` anterior se ainda for `> p` (não usa preço de promoção como "de"); se a
  palavra sair do nome, `d` deixa de existir; sem referência válida, o item fica só
  com a faixa `OFERTA` (sem percentual). No catálogo publicado, o seed inicial
  `0649` tem `d: 37.9` (aplicado no clone de deploy/ambiente de teste — o
  `produtos.json` local defasado não tem `d`).
- **Exibição (`app.js`):** `promoInfo(p)` → `{isPromo, de, pct}` (`de` = `d`
  válido > `p`; `pct = round((de-p)/de*100)`, só com `pct >= 1`);
  `fullPrice(p)` = preço cheio/original (base das parcelas, do "de" e da
  comparação do Pix): `promo.de` quando há `d` válido (em promoção o `p` do ERP
  já é o valor à vista no Pix e o `d` é o preço original), senão `p.p`;
  `pixPrice(p)` = valor à vista no Pix: em promoção é o próprio `p.p` (sem
  aplicar 10% de novo); nos itens normais, 10% off arredondado para o múltiplo
  de R$ 0,10 mais próximo (meio sobe), em aritmética inteira (`cents =
  round(p*100)`; `tenths = floor((cents*9 + 50)/100)`; retorna `tenths/10`;
  ex.: 8,10 → 7,3; 1,50 → 1,4; 26,55 → 23,9; 0,45 → 0,4); `pixInfo(p)` →
  `{value}` ou `null` quando `value >= fullPrice(p)` (nos normais, itens de
  R$ 0,20 a R$ 0,50 empatam e p=0,39 arredonda para cima; em promoção sem `d`
  válido não há preço original conhecido: sem "de" e sem linha Pix);
  `installmentsInfo(p)` = até `min(10, floor(fullPrice(p)/5))` parcelas
  sem juros sobre o preço original, só com `n >= 2` (parcela mínima R$ 5; ex.:
  0649 original 37,90 → 7x de R$ 5,41);
  `productUnitLabel(u)` = `"cada"` para `UN`/`un`, `"/<u>"` para as demais e `""`
  quando vazia. **Promoção (promoções são sempre no Pix):** faixa vermelha
  `OFERTA` + `−N%`, `de R$ d` riscado (`.sku-de`, quando `d` válido), preço
  principal em `--sale-text` = `pixPrice(p)` (o `p` do ERP, valor do Pix) com a
  marca "no Pix" (`<small class="sku-price__pix">no Pix</small>`), sem `.sku-pix`
  separado e sem selo `−10%`; ex.: 0649 → de R$ 37,90, R$ 33,90 cada no Pix, até
  7x de R$ 5,41. **Item normal:** preço principal = `p.p` em `--ink`, sem "de" e
  sem marca; linha `.sku-pix` = `R$ pixPrice à vista no Pix` com selo `−10%`
  (`title="10% de desconto no Pix"`), omitida quando `pixInfo` é `null`. O modal
  usa as mesmas regras (unidade incluída; `.sku-de` dentro de
  `.product-modal__offer`).
- **Testes:** `tests/test_promocao.py` (regra do `d` no sync; `sync_erp.py` e
  `erp_server.py` compartilham os helpers), `tests/test_cards_ui.mjs` (23
  checagens: helpers/markup dos cards + 8 checks I8) e `tests/test_fotos_ui.mjs`
  (mídia/modal).

### Forma de pagamento e totais da "Minha lista" (I8)

- **Seletor:** painel (`#comandaPanel`) e drawer (`#drawer`) têm o mesmo bloco
  `.pay-picker` com 4 rádios `input[data-pay-method]` (`name="pay-method-panel"` /
  `"pay-method-drawer"`, valores `credito`, `debito`, `pix`, `dinheiro`; **Crédito
  1x é o padrão**, marcado com `checked` no HTML) e o `select[data-inst-select]`
  de parcelas (`#comandaInst` / `#drawerInst`), visível só no crédito com 2+
  parcelas possíveis (`[data-inst-wrap][hidden]`). Um listener `change` delegado
  em `document` (em `wireInteractions`) atualiza `paymentMethod` /
  `creditInstallments`, chama `persistPayment()` e `updateQuoteUI(true)`;
  `syncQuotePaymentUI(totals)` sincroniza os dois painéis (rádios, selects,
  linhas de subtotal/desconto, rótulos e `hidden`).
- **Preferência:** `localStorage["cer_payment_v1"]` = `{"method","installments"}`
  (omitido quando crédito 1x; `parsePaymentPref` cai para crédito com JSON
  inválido e preserva `installments` normalizado; `normalizeInstallments` limita
  a 1..10; método inválido → crédito). `savedPayment` é lido no topo do script
  (antes do boot).
- **Regras de preço (`listTotals(entries, method, installments)`, aritmética em
  centavos):** as linhas da lista (`buildSlipItemMarkup`) ficam sempre no preço
  cheio (`fullPrice`: promoção com `d` → `d`; senão `p`), em todos os métodos; os
  descontos aparecem só no bloco de totais. **Crédito:** subtotal cheio, sem
  desconto; parcelas `1x..min(10, floor(total/5))` (≥ 2, senão 1x), parcela
  `round(total/n)`; `installments` efetivo = `clamp(pedido, 1, máx)`.
  **PIX/dinheiro:** 10% sobre os itens normais + `(d − p)` dos itens em promoção
  com `d` válido (promoção sem `d` entra com `p` e sem desconto), arredondado ao
  múltiplo de R$ 0,10 mais próximo (meio sobe): `floor((normalCents + 50)/100)*10`
  + `Σ qty×(d−p)`. **Débito:** 5,5% sobre o subtotal cheio, mesmo arredondamento:
  `floor((subtotalCents×55 + 5000)/10000)*10`. `total = subtotal − desconto`.
  Exemplos: 0649 crédito = 37,90 (até 7x de 5,41); PIX/dinheiro = 37,90 − 4,00 =
  33,90; débito = 37,90 − 2,10 = 35,80; 0647 no PIX = 8,10 − 0,80 = 7,30; combo
  0649+0647: crédito 46,00 (até 9x de 5,11), PIX 46,00 − 4,80 = 41,20, débito
  46,00 − 2,50 = 43,50.
- **Rótulos (`paymentUiCopy`):** crédito → "SUBTOTAL DE PRATELEIRA" / "Total";
  PIX → "DESCONTO (10%)" / "TOTAL NO PIX" / "Total no PIX"; dinheiro →
  "DESCONTO (10%)" / "TOTAL EM DINHEIRO" / "Total em dinheiro"; débito →
  "DESCONTO (5,5%)" / "TOTAL NO DÉBITO" / "Total no débito". Lista vazia mostra
  "SUBTOTAL DE PRATELEIRA" e R$ 0,00 (mantém o rádio escolhido); a linha de
  desconto só aparece quando `> 0`.
- **Uso do total:** `#comandaTotal`, `#drawerTotal`, `#quoteTotal` (dock) e o
  badge/contador usam `totals.total`; `sendQuoteWhatsApp` monta a mensagem com
  `buildQuoteMessage(entries, method, installments)` (linhas no preço cheio;
  `Pagamento: Cartão de crédito — Nx de R$ Y sem juros` ou o rótulo do método;
  `Subtotal`; `Desconto (P%)` com `−` quando houver; `Total ...`).
- **Preço inline em promoção (I8):** `buildInlinePriceHtml(p, withSlashUnit)` é
  usado nos 4 pontos compactos — hero/bench (`#heroLiveSample .bench-item__price`,
  `.is-promo`), mini-spec do setor (`#specItems .spec-mini-row strong`), preview
  da busca (`#heroPreview .pop-row__price`) e paleta de comandos
  (`#cmdResults .cmd-item__price`): em promoção mostra
  `<small class="promo-inline__de">de R$ d</small>` riscado (só com `d` válido) +
  `<b class="promo-inline__now">R$ p[/UN]</b>` em vermelho (`--sale-on-dark`
  `#ff8a80` no escuro/bench/spec; `--sale-text` no claro do preview/paleta; "de"
  em `#bdb6a8` no escuro e `--ink-muted`/`--ink-secondary` no claro); item normal
  mantém o texto de sempre (`brl.format(p.p)`). O card e o modal não usam esse
  helper (seguem a regra I7 própria).
- **CSS:** `--sale-on-dark: #ff8a80`; `.pay-picker` / `.pay-opt*` / `.pay-inst*`
  / `.order-slip__totals` / `.sheet-drawer__totals` (após `.order-slip__note`);
  `.promo-inline__*` / `.is-promo` (após `.cmd-item__price`), com `[data-theme="dark"]`
  para o "de" no preview/paleta.
- **Testes:** `tests/test_cards_ui.mjs` (8 checagens I8: `paymentUiCopy`,
  `parsePaymentPref`/normalização, `listTotals` crédito/PIX-dinheiro/débito,
  `buildQuoteMessage`, `buildInlinePriceHtml`, `buildSlipItemMarkup`).

### Servidor local (`erp_server.py` / `start_server.bat`)

- Sem caminhos fixos: `CENTAURO_SYNC_DIR` é resolvido por
  `CENTAURO_SYNC_DIR` (env) → `../centauro-sync` → `../centauro-sync-master` →
  `./centauro-sync` (validando `app/erp/centauro.py` + `app/storage.py`).
- `start_server.bat` procura o Python em `%CENTAURO_SYNC_DIR%\.venv`,
  `..\centauro-sync\.venv`, `..\centauro-sync-master\.venv`, `..\.venv`, depois
  `py -3` / `python`, sempre validando `fastapi`, `uvicorn`, `playwright`.
  Use `start_server.bat --check` para diagnosticar. O `.bat` deve permanecer
  **somente ASCII** (o `check.mjs` reprova bytes > 0x7F).
- Para criar um ambiente próprio: `python -m venv .venv` e
  `.venv\Scripts\python -m pip install -r requirements.txt`
  (`playwright install chromium` só é necessário para sync ao vivo).
- **Nunca** dispare sync ao vivo (`/api/produtos?sync=1`, `POST /api/produtos/sync`,
  ou `python sync_erp.py`) sem credenciais/OK explícito: abre navegador e faz login
  no ERP real.

### Produção / ERP

- O sync de produção roda no GitHub Actions com os secrets `ERP_URL`,
  `ERP_EMPRESA`, `ERP_USER`, `ERP_PASS` e commita `produtos.json`, `produtos.js`,
  `produtos-meta.json` e `assets/produtos/` (autor `CeR ERP Bot`). Não altere o
  workflow nem faça push para `main` sem pedido explícito do responsável.
- Alterações locais neste diretório não vão para produção sozinhas: o deploy é
  feito por commit/push em `Inexiistente/cer-casa-reforma` (Pages).

### Estilo / escopo

- Evite refactor amplo em `app.js`/`styles.css` sem pedido; mudanças devem ser
  pequenas e reversíveis.
- Console do Windows (PowerShell) pode exibir acentos corrompidos ao ler arquivos
  UTF-8; os arquivos em si permanecem UTF-8. Para salvar saídas use
  `Out-File -Encoding utf8` / `Set-Content -Encoding utf8`.
- Não use `>` no PowerShell para gerar arquivos de texto (gera UTF-16/BOM).
