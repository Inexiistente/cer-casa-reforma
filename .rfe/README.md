# Reference Fidelity Engineering — Project Record

## Scope
- Project: CeR Casa e Reforma — site estático (`index.html`, `styles.css`, `app.js`, `produtos.json/js`) + sync do ERP (`sync_erp.py`, `erp_server.py`).
- Reference(s): REF-001 — screenshot Leroy Merlin enviado pelo usuário na conversa (cards de produto em grade, foto grande, faixa vermelha "OFERTA −%", nome, código, preço "cada", "à vista no pix", parcelas e botão "Adicionar ao carrinho").
- Target routes/features: seção `#catalogo` (`#grid`, sidebar de setores, painel "Minha lista") + modal do produto + dados de preço/promoção do catálogo.
- Acceptance criteria:
  1. Itens do catálogo exibidos como cards com foto grande (não mais linhas `.sku-row`), mantendo busca, filtros de disponibilidade, ordenação, setores, kits, paginação "Carregar mais", "Minha lista" (painel, drawer, dock), modal, WhatsApp e persistência (`cer_quote_v1`).
  2. Card mostra: foto (ou tile do setor), selo "OFERTA" + `−%` **somente** em itens em promoção no ERP, nome, código, setor, estoque ("Pronta entrega"/"Sob consulta"), preço cheio com unidade, valor à vista no Pix com 10% de desconto, parcelas sem juros (até 10x, parcela mínima R$ 5, preço cheio) e botão "Adicionar à minha lista" (vira stepper `− qty +` quando na lista; `+5/+10` permanecem no modal).
  3. Regra de promoção: nome do ERP contém a palavra "PROMOÇÃO" → item em oferta; campo opcional `d` (preço regular anterior) mantido pelo sync; `0649` semeado com `d = 37.90` (de R$ 37,90 por R$ 33,90 → "OFERTA −11%"); ao sair "PROMOÇÃO" do nome, `d` some e o item volta ao normal.
  4. Layout responsivo (1440/1280/1160/1024/960/768/390/360), dark theme, foco visível/teclado, `prefers-reduced-motion`, fallback de imagem quebrada.
  5. `node tools/check.mjs` PASS; testes Node/Python PASS; Playwright local nos viewports/estados; sem regressão de busca/fotos/lista.
  6. Nada publicado em produção sem OK do usuário.
- Known constraints:
  - Identidade CeR preservada (paleta bege/âmbar/escuro; faixa OFERTA e preço de oferta em vermelho; botão no estilo CeR) — decisão do usuário.
  - Sem dados de avaliações/estrelas nem favoritos no site: não inventar; omitir esses elementos da referência.
  - CTA fala "Minha lista" (não "carrinho"); WhatsApp é o canal de fechamento.
  - ERP só é acessível via GitHub Actions/secrets; localmente não chamar `erp_server.py` para testes de UI — usar fixtures com `http.server`.
  - `sync_erp.py` é o caminho de produção (workflow `sync-erp.yml`); `erp_server.py` é o servidor local/admin e reutiliza funções de `sync_erp.py`.
  - Workflow do bot só versiona `produtos.json`, `produtos.js`, `produtos-meta.json`, `assets/produtos` — o preço `d` vive dentro do próprio catálogo (sem arquivo extra).

## Current status
- Last updated: 23/12/2026
- Current iteration: I8 — forma de pagamento na "Minha lista" (Crédito 1x padrão, Débito, PIX, Dinheiro) com totais/descontos/parcelas por método, preferência em `cer_payment_v1` e mensagem de WhatsApp com pagamento/desconto/total; promoção ("de R$ d" riscado + valor do Pix em vermelho) também nos 4 pontos compactos (bench do hero, mini-spec do setor, preview da busca, paleta de comandos). I8 publicada em `81a8b90` e validada em produção.
- Current validation level (V0–V4): **V4 local + V4 em produção** — local: `node tools/check.mjs` 14/14 (projeto e `cards-site`), `test_fotos_ui` 13/13, `test_cards_ui` 23/23 (8 checks I8), `test_busca` 11/11, `unittest` 47 OK, Playwright local **198/198 PASS** (C2 painel 1440, C3 drawer 390/360, C4 promoção inline; `critic-alt` sem P0/P1, P2 refutado com teste e P3 corrigido); produção (I8, `81a8b90`, Pages `51436373652`): `prod_check.py` OK (17 checks) e `prod_validate.py` **34/34 PASS** (painel crédito R$ 37,90/1x..7x, PIX 37,90/−4,00/33,90, WhatsApp PIX, débito 35,80/−2,10, dinheiro 33,90, preview/paleta 0649 `de R$ 37,90` + `R$ 33,90`, drawer 390 PIX 33,90 sem overflow; tokens `styles.css?v=2c36d904`/`app.js?v=0377e869`).
- Produção: commits `6b79787` (cards + promoção + testes/docs), `95b3007` (bot 15:30, preservou `d=37.9` com o sync novo), `1970f2a` (hotfix: imagem contida/centralizada na mídia 4:3), `45cde93` (docs), `9e64c24` (bot 16:00, só `produtos-meta.json`), `afcd347` (Pix arredondado/omitido), `33c8d27` (docs), `7c32296` (testes/docs), `9556ed2` (bot 16:30, só `produtos-meta.json`), `4619f26` (Pix de promoção = `p` do ERP, cheio = `d`), `df50f83` (docs), `bef9247` (promoção no Pix = preço principal, "de" riscado, parcelas no original), `2ba1936` (docs I7), `7a14d04`/`2b22791` (bot 17:01/17:30, catálogo/meta) e `81a8b90` (I8: forma de pagamento na "Minha lista" + promoção nos preços compactos). Workflows Pages e sync `success` (Pages `51436373652`).
- Highest-priority open issues: nenhum bloqueador conhecido. Backlog opcional: `sizes` do `srcset` é conservador em 1024 (207,8 px reais vs hint 300 px — sem impacto, pois o hint é sempre ≥ 160 px e o navegador escolhe `<f>.webp`); screenshot da referência não persistido em disco; P3 pré-existente: `.toast-viewport` (z-index 130) fica acima do drawer (70) — o toast transitório "+1 …" (2,4 s) pode sobrepor o rodapé do drawer se aberto logo após adicionar (não é regressão do I8).
- Known limitations: screenshot da referência (REF-001) não está em disco (fatos transcritos em `reference-inventory.md`); subagentes `architect`/`critic` falharam por cota gratuita do provedor (plano pelo orquestrador; revisão por `critic-alt`); fotos reais do ERP têm largura natural pequena (~160–300px).

## Files
- `reference-inventory.md`: fontes e estados da referência (REF-001).
- `project-baseline.md`: arquitetura e baseline do projeto antes da mudança.
- `divergence-matrix.md`: matriz de divergências referência × projeto.
- `iteration-log.md`: histórico de mudanças e validações.
- `acceptance-checklist.md`: critérios de conclusão verificáveis.
- `implementation-plan.md`: plano de implementação (o subagente `architect` falhou por limite de uso gratuito em 23/12/2026).
