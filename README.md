# Livraria Online

Sistema de venda/biblioteca de livros: catalogo, leitura online, biblioteca pessoal e download.

## Stack

- **Frontend + Backend:** Next.js 14 (App Router), rotas de API em `src/app/api`
- **Banco de dados:** MySQL
- **ORM:** Prisma
- **Autenticacao:** NextAuth.js (login por email/senha)
- **Leitura de livros:** react-pdf (PDF); adapte para epub.js se usar EPUB

## Como comecar

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Configurar o banco de dados:
   - Crie um banco MySQL, por exemplo `livraria_online`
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

```text
src/
  app/
    (auth)/          -> paginas de login e registro
    (main)/          -> paginas publicas: catalogo, biblioteca, leitor
    api/             -> rotas de backend (livros, biblioteca, download, upload, auth)
  components/        -> componentes React reutilizaveis
  lib/               -> prisma client, auth config, storage helper
  types/             -> tipos TypeScript compartilhados
prisma/
  schema.prisma      -> modelos do banco (User, Book, UserBook)
storage/
  books/             -> arquivos locais dos livros em desenvolvimento
```

## Fluxo de leitura/download

- Em desenvolvimento, os arquivos dos livros ficam fora da pasta `public/`, em `storage/books`.
- Em producao na Vercel, os livros e capas devem ser gravados no Vercel Blob.
- A rota `/api/download/[id]` verifica se o usuario esta logado e comprou o livro antes de liberar o arquivo.
- A leitura online (`/ler/[id]`) usa a API de stream para nao expor diretamente um arquivo local.

## Deploy na Vercel

- A Vercel nao permite gravar arquivos persistentes dentro de `/var/task`; esse filesystem e somente leitura.
- Para upload de livros e capas em producao, crie/conecte um Blob Store no dashboard da Vercel em `Storage -> Blob -> Connect Project`.
- Confirme que a variavel `BLOB_READ_WRITE_TOKEN` foi adicionada nas variaveis de ambiente do projeto e faca um novo deploy.
- Sem `BLOB_READ_WRITE_TOKEN`, o upload em producao retorna um erro de configuracao em vez de tentar gravar em `storage/books`.

## Notificacoes e e-mail

- As notificacoes internas ficam guardadas no MySQL e aparecem no centro de notificacoes do utilizador ou administrador.
- Os e-mails ficam numa outbox persistente. O processador pode ser executado em `/api/internal/notification-deliveries` com `Authorization: Bearer <CRON_SECRET>` ou manualmente no painel administrativo.
- Para envio real, configure `RESEND_API_KEY`, `RESEND_FROM_EMAIL` com um remetente de dominio verificado e `CRON_SECRET`. Sem estas variaveis, as notificacoes internas continuam disponiveis e as entregas mostram falha/pendencia.
- Configure um agendador externo para chamar o endpoint a cada minuto; cada execucao processa ate 25 entregas e repete falhas com atraso progressivo.
- A migration `20261223120000_add_notifications_and_outbox` e aditiva. Aplique-a no banco local de desenvolvimento antes de usar o sistema.

## Proximos passos sugeridos

- [ ] Implementar paginas de login/registro (`(auth)/login`, `(auth)/register`)
- [ ] Implementar `BookReader.tsx` com react-pdf
- [ ] Implementar pagina de biblioteca pessoal (`(main)/biblioteca`)
- [ ] Adicionar checkout/pagamento (Stripe, Mercado Pago, etc.) para liberar `purchased: true`
- [ ] Proteger rotas de admin (upload, criacao de livro) por `role`
- [x] Usar Vercel Blob para storage persistente em producao
