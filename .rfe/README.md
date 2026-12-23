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
- Current iteration: I2 — implementação + revisão adversarial + validação local concluídas.
- Current validation level (V0–V4): **V4 local** — `node tools/check.mjs` 14/14 (projeto e `cards-site`), `test_busca` 11/11, `test_fotos_ui` 12/12, `test_cards_ui` 13/13, `unittest` 47 OK (skipped=1), `stamp --check` OK (`styles.css?v=59fe90c1`, `app.js?v=ba13455c`), `verifier` PASS, `critic-alt` sem P0 (P1/P2/P3 tratados; P2 de `sizes` refutado com medição), Playwright 128/128 PASS (0 FAIL; 8 viewports, light/dark, interações, foco, contraste AA, imagem quebrada).
- Highest-priority open issues: **deploy pendente de OK explícito do usuário** (nada commitado/pushado; `deploy-cer` limpo em `3aa3dc8`). No deploy: atualizar o clone a partir de `origin/main`, reaplicar o seed `d: 37.9` no `0649` do `produtos.json/.js` mais recente (o bot pode ter rodado com o sync antigo), copiar só os arquivos de código/testes/docs (nunca `produtos.*`/assets locais), rodar `node tools\check.mjs` no clone e publicar.
- Known limitations: screenshot da referência (REF-001) não está em disco (fatos transcritos em `reference-inventory.md`); subagentes `architect`/`critic` falharam por cota gratuita do provedor (plano pelo orquestrador; revisão por `critic-alt`); fotos reais do ERP têm largura natural pequena (~160–300px).

## Files
- `reference-inventory.md`: fontes e estados da referência (REF-001).
- `project-baseline.md`: arquitetura e baseline do projeto antes da mudança.
- `divergence-matrix.md`: matriz de divergências referência × projeto.
- `iteration-log.md`: histórico de mudanças e validações.
- `acceptance-checklist.md`: critérios de conclusão verificáveis.
- `implementation-plan.md`: plano de implementação (o subagente `architect` falhou por limite de uso gratuito em 23/12/2026).
