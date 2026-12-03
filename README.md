# Sinapse

Segundo cérebro pessoal no método de Tiago Forte (CODE e PARA), com a identidade visual da Drope Studio.

- **Front-end:** Next.js 16 (React 19), App Router.
- **Back-end:** Supabase (Postgres + Auth). Cada tabela tem Row Level Security: cada usuário só vê os próprios dados.

## Variáveis de ambiente

| Nome | Para quê |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (publishable) do Supabase |

## Rodar localmente

```bash
npm install
npm run dev
```
