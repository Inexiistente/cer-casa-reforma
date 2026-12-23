# Publicar `cercasaereforma.com.br` gratuitamente (Cloudflare Pages / GitHub Pages + ERP Automático)

Tudo já está pronto neste diretório (`CNAME`, `sync_erp.py`, `.github/workflows/sync-erp.yml` e metadados SEO/WhatsApp para `https://cercasaereforma.com.br/`).

---

## Passo 1 — Subir o projeto para o GitHub

1. Crie um repositório no GitHub (ex.: `cer-casa-reforma`). Pode ser **público** (GitHub Pages grátis) ou **privado** (Cloudflare Pages grátis).
2. No terminal dentro desta pasta, rode:

```powershell
git init
git add .
git commit -m "feat: site CeR Casa e Reforma com sync automatico do ERP"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/cer-casa-reforma.git
git push -u origin main
```

---

## Passo 2 — Configurar a sincronização automática com o ERP (GitHub Secrets)

No seu repositório no GitHub, vá em **Settings → Secrets and variables → Actions → New repository secret** e crie os 4 segredos abaixo:

| Nome do Secret | Valor |
| :--- | :--- |
| `ERP_URL` | `https://app.centaurocloud.com.br` |
| `ERP_EMPRESA` | `casareforma` |
| `ERP_USER` | *(seu usuário de login do CentauroCloud)* |
| `ERP_PASS` | *(sua senha de login do CentauroCloud)* |

Pronto! O workflow **Sincronizar Catálogo ERP (CentauroCloud)** está configurado para rodar **de 30 em 30 minutos entre 08h e 18h** (horário de Brasília, nos minutos :07 e :37), e você também pode disparar manualmente a qualquer momento em **Actions → Sincronizar Catálogo ERP → Run workflow**.

> **Dica de confiabilidade (100% pontual a cada 30 min):** o agendador nativo (`schedule`) do GitHub Actions funciona em modo *best-effort* e pode atrasar ou pular horários sob carga. Para disparo garantido no minuto exato (08:00, 08:30, ..., 18:00 BRT), crie um agendamento gratuito no [cron-job.org](https://cron-job.org/):
> - **URL:** `https://api.github.com/repos/Inexiistente/cer-casa-reforma/actions/workflows/sync-erp.yml/dispatches`
> - **Método:** `POST`
> - **Headers:** `Accept: application/vnd.github+json`, `Authorization: Bearer SEU_TOKEN_GITHUB`, `Content-Type: application/json`, `X-GitHub-Api-Version: 2022-11-28`
> - **Body:** `{"ref":"main"}`
> - **Horário (America/Sao_Paulo):** minutos `0, 30` · horas `8..18` (ou `0, 30` das `8` às `17` + `0` às `18`).
> - O token é um **Fine-grained Personal Access Token** do GitHub com permissão apenas em `Inexiistente/cer-casa-reforma` → **Actions: Read and write**.

---

## Passo 3 — Publicar gratuitamente no domínio `cercasaereforma.com.br`

### Opção A — Cloudflare Pages (Recomendado: CDN mais rápida + aceita repo privado)
1. Acesse [dash.cloudflare.com](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Selecione o repositório `cer-casa-reforma`.
3. Em **Build settings**, deixe **Framework preset: None**, **Build command** em branco e **Build output directory: `/`** → clique em **Save and Deploy**.
4. Em **Custom domains → Set up a custom domain**, digite `cercasaereforma.com.br` (e `www.cercasaereforma.com.br`).
5. Aponte os DNS do domínio `cercasaereforma.com.br` (no Registro.br ou onde registrou) para os nameservers da Cloudflare. O SSL/HTTPS ativa sozinho em poucos minutos.

### Opção B — GitHub Pages (Mais direto ainda, se o repo for público)
1. No GitHub, vá em **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch** → Branch `main` → pasta `/ (root)` → **Save**.
3. O arquivo `CNAME` já configura `cercasaereforma.com.br` automaticamente. Marque **Enforce HTTPS**.
4. No painel DNS do seu domínio (ex.: Registro.br), adicione os registros oficiais do GitHub Pages:
   - **4 registros `A`** (para `cercasaereforma.com.br` / `@`):
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - **1 registro `CNAME`** para `www` apontando para `SEU_USUARIO.github.io`.

---

## Servidor local (opcional) — `start_server.bat` / `erp_server.py`

O site funciona sozinho (estático). Para rodar localmente com o catálogo e as APIs
do ERP (`/api/produtos`, `/api/erp/status`, `/api/erp/sync`), use:

```powershell
cmd /c "start_server.bat --check"   # mostra qual Python será usado (não sobe o servidor)
cmd /c "start_server.bat"           # sobe em http://localhost:8000 (ou defina PORT)
```

- **Sem caminhos fixos:** o servidor procura o projeto irmão do ERP nesta ordem:
  variável de ambiente `CENTAURO_SYNC_DIR` → `..\centauro-sync` →
  `..\centauro-sync-master` → `.\centauro-sync` (precisa conter `app/erp/centauro.py`
  e `app/storage.py`). Se não achar, mostra os caminhos testados e como corrigir.
- **Python:** o `.bat` usa o `.venv` do projeto irmão encontrado
  (`..\centauro-sync-master\.venv\Scripts\python.exe` por padrão nesta máquina) e
  valida `fastapi`, `uvicorn` e `playwright`. Sem venv irmão, tenta `py -3`/`python`.
  Para um ambiente próprio: `python -m venv .venv` e
  `.venv\Scripts\python -m pip install -r requirements.txt` (inclui `pillow`, usado
  para gerar as fotos WebP; o `playwright install chromium` só é necessário para
  sincronização ao vivo).
- O `sync_erp.py`/servidor ao vivo **não** deve ser disparado sem as credenciais
  `ERP_URL`, `ERP_EMPRESA`, `ERP_USER`, `ERP_PASS` (ele abre o navegador e faz login
  no CentauroCloud).

## Verificação local (antes de publicar)

```powershell
node tools\check.mjs                 # checagens do site/catálogo/fotos/cards (zero dependências)
node tools\stamp-assets.mjs          # atualiza ?v=<hash> de styles.css, app.js e assets/balcao.jpg
node tools\stamp-assets.mjs --check  # falha se algum token estiver defasado
$py = "..\centauro-sync-master\.venv\Scripts\python.exe"
& $py -X utf8 -m unittest discover -s tests -t . -v
& $py -X utf8 tools\reclassificar_catalogo.py        # deve reportar 0 mudanças
```

- Sempre que editar `styles.css`, `app.js` ou `assets/balcao.jpg`, rode
  `node tools\stamp-assets.mjs` para trocar os tokens `?v=` em `index.html`.
  `produtos.js`/`produtos.json` **não** recebem token (o bot do ERP os regrava a
  cada 30 min).
- `classificador.py` é a fonte de verdade do setor (`g`): após alterar regras, rode
  `tools\reclassificar_catalogo.py --apply` e confirme que o dry-run seguinte dá
  0 mudanças; os testes Python garantem `g gravado == classificar_produto(n)`.
- **Fotos:** o sync lê o campo `arquivo` do datatable, extrai a foto real
  (`data:image/...;base64,...`), grava `f` no item e gera
  `assets/produtos/<f>-t.webp` (160px) e `<f>.webp` (até 1000px) com Pillow.
  A primeira execução após publicar gera todas as fotos (~2.222 WebPs, ~17,7 MB;
  levou ~1,5 min dentro do timeout de 10 min do workflow); as seguintes só
  processam fotos novas/alteradas e removem órfãos. O download das fotos não
  depende de URL pública — vem embutido em base64 no próprio datatable.
- **Cards e ofertas:** o catálogo mostra cards (foto, faixa `OFERTA` quando o nome
  do ERP contém "PROMOÇÃO" e há `d` = preço regular anterior; promoções são
  sempre para pagamento no Pix — em promoção o `p` do ERP já é o valor à vista no
  Pix: "de R$ d" riscado, preço principal em vermelho = valor do Pix com a marca
  "no Pix", sem linha Pix separada e sem selo `−10%`, parcelas sobre o preço
  original `d`; nos itens normais o Pix é 10% off arredondado para o múltiplo de
  R$ 0,10 mais próximo — linha Pix omitida quando o valor arredondado não fica
  abaixo do preço cheio — e a linha Pix normal traz o selo `−10%`; em ambos os
  casos as parcelas vão até 10x sem juros com parcela mínima de R$ 5 sobre o preço
  cheio). O `d` é gravado pelo `sync_erp.py`
  a partir do catálogo anterior: itens que entram em promoção no ERP ganham `d` no
  sync seguinte e o perdem quando a palavra sai do nome; `tools\check.mjs` valida o
  schema `{c,n,u,p,s,g[,f][,d]}` (`d > p` e só com "PROMOÇÃO" no nome). Os testes
  `tests\test_cards_ui.mjs`, `tests\test_fotos_ui.mjs` e `tests\test_promocao.py`
  cobrem a regra e a UI.
- **Forma de pagamento da "Minha lista" (I8):** o painel lateral e o drawer têm
  seletor de forma de pagamento (Crédito 1x padrão, Débito, PIX, Dinheiro) com
  parcelas no crédito (até `min(10, floor(total/5))`, mín. R$ 5) e preferência em
  `localStorage["cer_payment_v1"]` (omitida no padrão crédito 1x). As linhas da
  lista ficam sempre no preço cheio (`fullPrice`: em promoção usa `d`); os
  descontos ficam no bloco de totais: PIX/dinheiro = 10% nos itens normais +
  `(d − p)` nas promoções; débito = 5,5% sobre o cheio; arredondamento ao
  múltiplo de R$ 0,10 mais próximo (meio sobe). Ex.: 0649 → crédito R$ 37,90
  (até 7x de R$ 5,41), PIX/dinheiro R$ 33,90 (desconto R$ 4,00), débito R$ 35,80
  (desconto R$ 2,10). A mensagem do WhatsApp inclui forma de pagamento, parcelas
  (crédito), subtotal, desconto e total. Os preços compactos (bench do hero,
  mini-spec do setor, preview da busca e paleta de comandos) também exibem
  "de R$ d" riscado + valor do Pix em vermelho para itens com "PROMOÇÃO" no nome.
  Coberto por `tests\test_cards_ui.mjs` (23 checagens).

## Estado da produção (verificado em 23/12/2026)

- Repositório `Inexiistente/cer-casa-reforma` (público) com secrets `ERP_URL`,
  `ERP_EMPRESA`, `ERP_USER`, `ERP_PASS` configurados.
- Workflow **Sincronizar Catálogo ERP (CentauroCloud)** executando com sucesso
  (agendado + manual), commitando catálogo e `assets/produtos/` como `CeR ERP Bot`.
- GitHub Pages `built` em `https://cercasaereforma.com.br/` com HTTPS forçado.
- Publicado em 23/12/2026 (`691f30c`): busca por nome, reclassificação,
  cache-busting e **fotos de produtos** (miniatura na lista + modal com foto maior
  e fallback de tile do setor). 1º sync com fotos (`ef3ba87`): 1846/3004 itens com
  `f` (1111 hashes únicos), 2222 WebPs em `assets/produtos/`, 0 falhas; o sync
  seguinte reaproveitou todos (0 gerados, sem novo commit).
- Passada de copy visível (`57dde6c`, correção `d6f6330`): "Comanda" → "Minha
  lista", "Corredores" → "Setores" e remoção do jargão interno
  (ERP/SKU/insumos/Dimensionador/CentauroCloud/"ordem de retirada") sem tocar em
  IDs/classes/lógica; "Pronta entrega" e "Sob consulta" mantidos; pill dinâmica
  `Atualizado · <data do sync>` e contador `1 ITEM ENCONTRADO`. Tokens
  `styles.css?v=7d69fdf9` e `app.js?v=3351ba9b`. Em `styles.css`: header compacto
  em ≤1120px/≤1020px (sem overflow horizontal em 981–1100px) e telemetria mobile
  ≤680px legível em 360–390px. Validado em produção: 0 erros de rede/console e
  auditoria de texto visível sem termos proibidos.
- **Cards do catálogo + oferta do ERP (23/12/2026, `6b79787`)**: linhas `.sku-row`
  substituídas por cards `.sku-card` em grade (foto 4:3 com `srcset` 160/1000 ou
  tile do setor, faixa vermelha `OFERTA` + `−N%` só quando o nome do ERP contém
  "PROMOÇÃO" e há `d` = preço regular anterior, "de R$ …" riscado, preço "cada",
  Pix −10%, parcelas até 10x sem juros com mín. R$ 5, botão "Adicionar à minha
  lista" → stepper, modal com oferta/Pix/parcelas/unidade). `sync_erp.py` grava
  `d` (`{c,n,u,p,s,g[,f][,d]}`), `tools\check.mjs` valida o schema (check #14) e o
  seed `0649: d=37.9` foi aplicado no catálogo de `origin/main`. Em 15:30 o bot
  rodou com o sync novo e preservou `d=37.9`. Tokens `styles.css?v=84990049` e
  `app.js?v=ba13455c`.
- **Hotfix das fotos dos cards (23/12/2026, `1970f2a`)**: a `<img>` dentro do
  botão `display:grid` assumia a altura intrínseca da foto e estourava a mídia
  4:3 (cortada pelo `overflow:hidden`); troca para `display:block` +
  `object-position:center`, mantendo `object-fit:contain`. Validado em produção
  (1440/390, light/dark): 23/23 checagens Playwright.
- **Pix arredondado (23/12/2026, `afcd347`)**: o valor do Pix (10% off) é
  arredondado para o múltiplo de R$ 0,10 mais próximo (meio sobe; aritmética
  inteira em centavos; ex.: 33,90 → 30,50; 8,10 → 7,30; 1,50 → 1,40;
  26,55 → 23,90) e a linha Pix é omitida quando o valor arredondado não fica
  abaixo do preço cheio (55 itens de R$ 0,20–0,50; ex.: `0019` → sem linha Pix).
  Card e modal usam a mesma regra (`pixPrice`/`pixInfo`). Token
  `app.js?v=0425adb8`. Validado em produção: `prod_check.py` OK e
  `prod_validate.py` 24/24 PASS (0649 Pix R$ 30,50; 0647 R$ 7,30; 0019 sem Pix).
- **Pix de promoção (23/12/2026, `4619f26`)**: em item com "PROMOÇÃO" no nome o
  `p` do ERP já é o valor à vista no Pix e o `d` é o preço cheio. O `0649` passa a
  exibir cheio R$ 37,90 em vermelho, linha "R$ 33,90 à vista no Pix" sem selo
  `−10%`, faixa `OFERTA −11%`, sem "de" riscado e parcelas sobre o cheio (até 7x
  de R$ 5,41 sem juros); itens normais inalterados (`0647` R$ 8,10 → Pix R$ 7,30
  com selo `−10%`; 55 itens baratos seguem sem linha Pix). Promoção sem `d` válido
  fica sem linha Pix. Token `app.js?v=0500cb09` (`styles.css?v=84990049`
  inalterado; `.sku-de` órfão no CSS). Validado em produção: `prod_check.py` OK
  (15 checks) e `prod_validate.py` **24/24 PASS** (Pages run `51419600500`
  `success`). Fora do escopo (inalterado): "Minha lista" (total/linhas), bench,
  `spec-mini-row`, `pop-row__price` e `cmd-item__price` seguem exibindo `p`
  (R$ 33,90 no `0649`).
- **Promoção sempre no Pix (23/12/2026, `bef9247`)**: em item com "PROMOÇÃO" no
  nome, "de R$ 37,90" riscado, preço principal em vermelho = valor do Pix
  (R$ 33,90) com a marca "no Pix", sem linha Pix separada e sem selo `−10%`,
  parcelas sobre o preço original (até 7x de R$ 5,41 sem juros) e faixa
  `OFERTA −11%`; promoção sem `d` válido fica com o preço `p` no Pix, sem "de" e
  sem linha Pix. Itens normais inalterados (`0647` R$ 8,10 → Pix R$ 7,30 com selo
  `−10%`; 55 itens baratos seguem sem linha Pix). Tokens `styles.css?v=095306ec` e
  `app.js?v=f91caad3` (`assets/balcao.jpg?v=7a5e32f3`). Validado em produção:
  Pages run `51424503362` `success`, `prod_check.py` OK (15 checks) e
  `prod_validate.py` **24/24 PASS**.
- **Forma de pagamento na "Minha lista" + promoção nos preços compactos
  (23/12/2026, `81a8b90`)**: seletor Crédito (1x padrão) / Débito / PIX /
  Dinheiro no painel e no drawer, com parcelas no crédito (1x..min(10,
  floor(total/5)), mín. R$ 5) e preferência em `cer_payment_v1`; linhas da lista
  no preço cheio; totais por método (crédito sem desconto; PIX/dinheiro 10% nos
  normais + `(d − p)` nas promoções; débito 5,5% sobre o cheio; desconto em
  múltiplo de R$ 0,10, meio sobe): 0649 → crédito R$ 37,90 (até 7x de R$ 5,41),
  PIX/dinheiro R$ 33,90 (−R$ 4,00), débito R$ 35,80 (−R$ 2,10); 0647 no PIX
  8,10 → 7,30; combo 0649+0647 → 46,00 / 41,20 / 43,50; mensagem do WhatsApp
  com pagamento, parcelas (crédito), subtotal, desconto e total; preços
  compactos (bench do hero, mini-spec do setor, preview da busca, paleta de
  comandos) com "de R$ d" riscado + valor do Pix em vermelho. Tokens
  `styles.css?v=2c36d904` e `app.js?v=0377e869` (`assets/balcao.jpg?v=7a5e32f3`).
  Validado em produção: Pages run `51436373652` `success`, `prod_check.py` OK
  (17 checks) e `prod_validate.py` **34/34 PASS**.
- Nada mais é necessário para o sync de produção.
