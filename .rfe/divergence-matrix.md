# Divergence Matrix

Legenda de status: `Aberto`, `Planejado`, `Em andamento`, `Resolvido`, `Aceito (fora de escopo)`. Severidade: `P0` (quebra), `P1` (alto impacto visual/funcional), `P2` (médio), `P3` (polimento).

| ID | Área | Referência (REF-001) | Projeto (CeR) | Decisão / Adaptação | Severidade | Status |
|----|------|----------------------|---------------|---------------------|------------|--------|
| D-01 | Layout da listagem | Grade de 4 colunas de cards | Lista vertical de linhas `.sku-row` | Grade de cards na coluna central (3 col ≥1360px; 2 col em 961–1359px e ≤820px; 3 col no layout empilhado 821–960px), mantendo sidebar de setores e painel "Minha lista" | P1 | Resolvido |
| D-02 | Card | Foto grande no topo, nome, código, preço, pix, parcelas, botão | Miniatura 56 px, meta, nome, preço `/UN`, botões +1/+5/+10 | Card com mídia 4:3 (`<img srcset>` 160/1000 px ou tile do setor), corpo, bloco de preço e CTA | P1 | Resolvido |
| D-03 | Selo de oferta | Faixa vermelha "OFERTA" + "−12%" na base da foto | Inexistente | Faixa vermelha "OFERTA" + `−N%` somente quando o nome do ERP contém "PROMOÇÃO"; `N = round((d − p) / d × 100)`; sem `d` válido → "OFERTA" sem % | P1 | Resolvido |
| D-04 | Preço "de" | Não visível no screenshot | Inexistente | ~~Mostrar "de R$ 37,90" riscado~~ → **removido em I6 (23/12)**: em promoção o `p` do ERP já é o valor à vista no Pix e o `d` vira o preço cheio exibido (decisão do usuário); `.sku-de` não é mais renderizado (CSS órfão) | P2 | Resolvido |
| D-05 | Preço principal | "R$ 229,90 cada" (vermelho em oferta) | "R$ X /UN" (escuro) | `R$ X` + "cada" para UN (unidades MT/PC/GR/RL/KG mantêm `/<unidade>`; unidade vazia não mostra barra); vermelho em oferta, escuro nos demais; mesma regra no modal | P1 | Resolvido |
| D-06 | Pix | Linha "à vista no pix" | Inexistente | Item normal: `R$ (p × 0,9) à vista no Pix −10%`, com o valor arredondado para o múltiplo de R$ 0,10 mais próximo (meio sobe; aritmética inteira em centavos), omitido quando o valor arredondado não fica abaixo do preço cheio (ex.: R$ 0,20–0,50); ex.: 8,10 → 7,30; 1,50 → 1,40; 139,70 → 125,70. **Em promoção (I6, 23/12)**: o `p` do ERP já é o valor à vista no Pix — linha `R$ p à vista no Pix` sem selo `−10%`, exibida só com `d` válido (cheio = `d`); ex.: 0649 → cheio R$ 37,90, Pix R$ 33,90 | P1 | Resolvido |
| D-07 | Parcelas | "Nx de R$ Y sem juros" | Inexistente | "até Nx de R$ Y sem juros" sobre o preço cheio (`fullPrice(p)`: `d` em promoção com `d` válido, senão `p`), `N = min(10, floor(cheio / 5))`, só se `N ≥ 2` (parcela mínima R$ 5); ex.: 0649 cheio R$ 37,90 → até 7x de R$ 5,41; item normal R$ 12,50 → 2x de R$ 6,25 | P1 | Resolvido |
| D-08 | CTA | Botão contorno verde "Adicionar ao carrinho" | Botões +1/+5/+10 (`.q-add`) | Botão "Adicionar à minha lista" (estilo CeR) → stepper `− qty +` quando na lista; +5/+10 permanecem no modal; item sem estoque mantém link "Consultar no WhatsApp" | P1 | Resolvido |
| D-09 | Avaliações | Estrelas + "(N)" | Sem dados | Omitir (não inventar dados) | P2 | Aceito (fora de escopo) |
| D-10 | Favoritos | Coração no canto da foto | Sem dados/conta | Omitir (não há backend de favoritos) | P3 | Aceito (fora de escopo) |
| D-11 | Cores/identidade | Cards brancos, botão verde, preço vermelho | Paleta bege/âmbar/escuro | Identidade CeR: cards claros (`surface-1`), botão escuro/âmbar, faixa e preço de oferta em vermelho | P2 | Resolvido |
| D-12 | Setor/estoque | Apenas "Cód." | Código + setor + "Pronta entrega"/"Sob consulta" | Manter código + setor + estoque de forma compacta no card (informação do projeto) | P2 | Resolvido |
| D-13 | Responsividade | Não observado | Breakpoints 1160/980/960/680 | Grade 3 col (1440) → 2 col (1280/1160/1024) → 3 col no layout empilhado (960/821–960) → 2 col (768/390/360); testado em 1440/1280/1160/1024/960/768/390/360 | P1 | Resolvido |
| D-14 | Dark theme | Não observado | Tokens `[data-theme="dark"]` | Novos tokens de oferta/preço com contraste AA nos dois temas (ajustado após 1ª rodada Playwright) | P2 | Resolvido |
| D-15 | Modal | Não observado | Foto + título + preço + +1/+5 | Incluir no modal as mesmas informações de oferta/Pix/parcelas/unidade (consistência) | P2 | Resolvido |
| D-16 | Dados de promoção | — | Sem campo; promoção só no nome | Campo opcional `d` (preço regular anterior) no catálogo, mantido por `sync_erp.py` e `erp_server.py`; seed `0649: 37.9`; remover `d` quando "PROMOÇÃO" sair do nome | P1 | Resolvido |
| D-17 | Nome do item em oferta | Nome sem "OFERTA" no texto | "CIMENTO CP3 32 liz PROMOÇÃO" | Remover o token "PROMOÇÃO" do título exibido (mantém `p.n` para busca) | P2 | Resolvido |
| D-18 | Copy da lista vazia | — | "Adicione materiais clicando em +1, +5…" | Atualizar para refletir o botão do card ("Adicione materiais pelos cards ou usando os kits prontos.") | P3 | Resolvido |

## Notas de fechamento (23/12/2026)
- Todos os itens de escopo estão implementados e validados localmente (`node tools/check.mjs` 14/14 no projeto e no `cards-site`; testes Node 11/12/13; Python 47 OK; Playwright 128/128 PASS, 0 FAIL).
- Evidências de layout: colunas por viewport = 1440:3, 1280:2, 1160:2, 1024:2, 960:3, 768:2, 390:2, 360:2; sem overflow horizontal; cards da mesma linha alinhados (base e controles); mídia 4:3; contraste AA em todos os pares medidos (claro e escuro).
- Contraste/ cores: faixa `#c62828` com texto `#fff8f6` e `%` em creme/vermelho (5,36); Pix `−10%` com `--emerald-text` (6,36 claro / 7,67 escuro); textos pequenos no escuro via `--ink-secondary` (8,58).
- `sizes` do `srcset` conferido contra a largura real do card nos 8 viewports (ver `iteration-log.md` I2): nunca subestima de forma relevante e fica sempre ≥ 160px (o navegador escolhe `<f>.webp`).
- Pendências fora do escopo local: deploy em produção (aguarda OK explícito do usuário) e screenshot original da referência não persistido em disco.

## Notas I5/I6 (23/12/2026)
- **I5 (Pix arredondado):** D-06 atualizado — arredondamento para múltiplo de R$ 0,10 (meio sobe) e omissão da linha Pix quando o valor não fica abaixo do preço cheio (55 itens de R$ 0,20–0,50). Publicado em `afcd347`; `prod_validate.py` 24/24 PASS.
- **I6 (Pix de promoção):** D-04/D-06/D-07 atualizados — em promoção o `p` do ERP é o Pix e o `d` é o preço cheio; sem "de" riscado; parcelas sobre o cheio (0649 → até 7x de R$ 5,41); selo `−10%` só em item normal. Itens normais inalterados. Escopo não tocado (por decisão): total/linhas da "Minha lista", `bench-item__price`, `spec-mini-row`, `pop-row__price`, `cmd-item__price` continuam exibindo `p` (R$ 33,90 no 0649). Publicado em `4619f26` (Pages `51419600500` `success`); `prod_check.py` OK e `prod_validate.py` 24/24 PASS.
