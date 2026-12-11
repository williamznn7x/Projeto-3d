# Projeto-3d — Editor de plantas baixas paramétricas

Editor web de design de interiores com planta baixa 2D em escala métrica real (100 px = 1 m a 100%) e visualização 3D.

**Stack:** React 18 + TypeScript + Tailwind · react-konva (2D) · three / @react-three/fiber (3D) · Zustand + immer (estado com desfazer/refazer).

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # checagem de tipos + build de produção
npm test         # testes da geometria (vitest)
```

## Funcionalidades
- **Paredes paramétricas** em grafo de nós compartilhados (cantos sempre unidos, junção em miter). Desenho com encaixe em 0°/45°/90°, grade e nós; esticar pelas alças (Alt = livre), deslocar pelo losango central, comprimento exato no inspetor com âncora Início/Centro/Fim e opção "manter ângulos".
- Espessura, altura, cor e textura independentes por face (interna/externa).
- **Portas e janelas** com encaixe na parede, arco de abertura, dobradiça, sentido, peitoril e cor da esquadria.
- **Catálogo de móveis** pesquisável (Sala, Quarto, Cozinha, Banheiro, Escritório): arrastar para a planta, redimensionar por alças ou L/P/A numéricos, rotação com snaps de 15°, cor e material. Colisões com paredes e giro de portas em vermelho.
- **Cotas** internas/externas automáticas, distâncias móvel→parede, régua livre.
- **Ambientes** detectados automaticamente com área útil, perímetro, piso (porcelanato, madeira, vinílico, cimento) e tapetes.
- Exportar JSON/PNG, importar JSON, persistência local.

## Atalhos
`V` selecionar · `W` parede · `D` porta · `J` janela · `M` régua · `Ctrl+Z` / `Ctrl+Shift+Z` · `Del` excluir · `R` girar 90° (`Shift+R` 15°) · setas movem 1 cm (`Shift` 10 cm) · `G` grade · `S` snap · `F` enquadrar · Espaço/botão do meio = pan.
