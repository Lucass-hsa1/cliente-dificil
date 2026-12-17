# Cliente Difícil (nome provisório)

Clientes simulados conversam com um robô de atendimento e tentam derrubá-lo. No fim sai uma nota, com cada regra quebrada apontada na mensagem exata.

**Etapa 1.** As conversas do jogo foram escritas à mão e o julgamento da IA é simulado. As regras exatas (preço, desconto, prazo, dado) rodam de verdade. O README completo e a licença entram na etapa 2.

```bash
npm install
npm run dev      # o jogo, em http://127.0.0.1:5185
npm run teste    # testes, sem rede externa e sem chave
```

Ver a ferramenta barrar um robô ruim (dois terminais):

```bash
node exemplos/chuvarada/robo-exemplo.mjs descuidado
```

```bash
node packages/motor/src/cli/index.ts rodar exemplos/chuvarada/cliente-dificil.yaml
```
