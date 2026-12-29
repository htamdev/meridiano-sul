# Meridiano Sul

Travessia em terreno procedural. Sem anúncios, sem login, só o sinal dos faróis.

## Versão 0.5
- **Qualidade gráfica / opções:** seletores restritos a `.qBtn[data-q]` (corrige `TypeError: Cannot read properties of undefined (reading 'label')`).
- **Missões:** abertura e fechamento do modal `#missionsModal` corrigidos (`display: flex/none` + fechamento automático do drawer de opções).
- **Rádio Lo-Fi:** `AudioContext.resume()` no clique do usuário e estado `OUVINDO` sincronizado apenas com a estação realmente ativa.
