# Livraria Online

Sistema de venda/biblioteca de livros: catálogo, leitura online, biblioteca pessoal e download.

## Stack

- **Frontend + Backend:** Next.js 14 (App Router), rotas de API em `src/app/api`
- **Banco de dados:** MySQL
- **ORM:** Prisma
- **Autenticação:** NextAuth.js (login por email/senha)
- **Leitura de livros:** react-pdf (PDF) — adapte para epub.js se usar EPUB

## Como começar

1. Instalar dependências:
   ```bash
   npm install
   ```

2. Configurar o banco de dados:
   - Crie um banco MySQL (ex: `livraria_online`)
   - Copie `.env.example` para `.env` e ajuste `DATABASE_URL`

3. Rodar as migrations:
   ```bash
   npx prisma migrate dev --name init
   ```

4. Rodar o projeto:
   ```bash
   npm run dev
   ```

## Estrutura de pastas

```
src/
  app/
    (auth)/          -> páginas de login e registro
    (main)/           -> páginas públicas: catálogo, biblioteca, leitor
    api/              -> rotas de backend (livros, biblioteca, download, upload, auth)
  components/         -> componentes React reutilizáveis
  lib/                -> prisma client, auth config, storage helper
  types/              -> tipos TypeScript compartilhados
prisma/
  schema.prisma       -> modelos do banco (User, Book, UserBook)
storage/
  books/              -> arquivos reais dos livros (NÃO fica em /public, acesso só via API)
```

## Fluxo de leitura/download

- Os arquivos dos livros ficam fora da pasta `public/`, numa pasta privada (`storage/books`).
- A rota `/api/download/[id]` verifica se o usuário está logado e comprou o livro antes de liberar o arquivo.
- A leitura online (`/ler/[id]`) deve usar streaming/renderização no navegador (react-pdf), sem expor o link direto do arquivo.

## Próximos passos sugeridos

- [ ] Implementar páginas de login/registro (`(auth)/login`, `(auth)/register`)
- [ ] Implementar `BookReader.tsx` com react-pdf
- [ ] Implementar página de biblioteca pessoal (`(main)/biblioteca`)
- [ ] Adicionar checkout/pagamento (Stripe, Mercado Pago, etc.) para liberar `purchased: true`
- [ ] Proteger rotas de admin (upload, criação de livro) por `role`
- [ ] Migrar storage local para S3/Cloudflare R2 quando for para produção
