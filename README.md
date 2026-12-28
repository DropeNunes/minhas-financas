# Minhas Finanças

App pessoal (PWA) para acompanhar metas, gastos e cartão. **Este repositório só tem o código.**
Os dados ficam no repositório privado `minhas-financas-dados` e são lidos pelo app com um token
do GitHub restrito a esse repositório, guardado apenas no iPhone. A escrita (Contents: Read and write) só é usada
para salvar as categorias trocadas no app, no `ajustes.json`.

Abrir: https://dropenunes.github.io/minhas-financas/ → Safari → Compartilhar → Adicionar à Tela de Início.

`casa/` é uma versão simples, só leitura (gastos do mês, cartão e uma meta). Lê outro repositório privado, que só tem o `casa.json`:
https://dropenunes.github.io/minhas-financas/casa/
