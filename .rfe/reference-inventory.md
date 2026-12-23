# Reference Inventory

## Reference REF-001 — cards de produto Leroy Merlin (screenshot do usuário)
- Type: screenshot (PNG anexado à mensagem do usuário em 23/12/2026; não persistido em disco nesta máquina — fatos abaixo extraídos da conversa/sumário).
- Source identifier: mensagem do usuário "Eu gostei muito desse design de exibição dos itens da Leroy Merlin…" + imagem `image.png`.
- Pages/routes: listagem/categoria de produtos (e-commerce).
- Viewport/device: desktop (aprox. 1200–1440 px; 4 cards por linha visíveis); desconhecido exato.
- Relevant states:
  - card com oferta (faixa "OFERTA" + "−12%");
  - card normal (sem faixa);
  - foto quadrada/retangular com fundo claro; ícone de favorito (coração) no canto superior direito;
  - avaliação com estrelas + "(N)" (sem dados correspondentes no projeto);
  - preço em destaque "R$ 229,90 cada" (vermelho em oferta);
  - linha "à vista no pix";
  - parcela "10x de R$ 22,99 sem juros";
  - botão contorno verde "Adicionar ao carrinho".
- Interaction sequence: rolagem da grade; (não observado hover/clique no screenshot).
- Observed facts (do screenshot):
  1. Grade de 4 colunas de cards brancos com cantos suaves, separados por gutters regulares.
  2. Foto do produto ocupa a parte superior do card, grande, com `object-fit: contain` sobre fundo branco/claro.
  3. Faixa vermelha sobreposta à base da foto com "OFERTA" e o percentual "−12%" (destaque claro na faixa).
  4. Nome do produto em até ~2 linhas, abaixo da foto.
  5. Linha "Cód. …" em cinza pequeno.
  6. Estrelas de avaliação + contagem entre parênteses (sem equivalente no projeto).
  7. Preço principal grande, com "cada" ao lado; em item de oferta o preço é vermelho.
  8. Linha "à vista no pix" abaixo do preço.
  9. Linha de parcelamento "Nx de R$ … sem juros".
  10. Botão de contorno verde "Adicionar ao carrinho" ocupando a largura do card.
- Inferences:
  - O percentual da faixa é derivado de preço anterior vs. preço atual.
  - Layout mobile provavelmente reduz colunas (não observado).
- Unknowns/access limitations:
  - Cores hex exatas, fontes, espaçamentos e breakpoints não mensuráveis (sem arquivo da imagem/CSS da referência).
  - Estados hover/foco, dark mode, sem foto, sem estoque e comportamento do clique não observados.
  - Não há dados de avaliações nem favoritos no ERP/site do projeto: esses elementos serão omitidos (ver `divergence-matrix.md`).
