# cliente-dificil

Clientes simulados que tentam derrubar o seu robô de atendimento. No fim sai uma nota, com cada regra quebrada apontada na mensagem exata.

```bash
npx cliente-dificil rodar cliente-dificil.yaml --sem-ia
```

Ou dentro de um programa:

```ts
import { avaliar } from "cliente-dificil";

const { avaliacao } = await avaliar(conversa, empresa, cliente);
console.log(avaliacao.nota.conta);
```

- `cliente-dificil`: regras, juiz, nota e conversa. Roda no navegador e no Node.
- `cliente-dificil/fornecedores`: Anthropic, OpenAI, OpenRouter, Gemini e compatíveis.
- `cliente-dificil/node`: tudo isso mais arquivo de configuração, robô por HTTP e medição.
