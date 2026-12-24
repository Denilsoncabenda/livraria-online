# Livraria Online

Aplicacao Next.js para catalogo, biblioteca pessoal, leitura, compras, pedidos, notificacoes e gestao administrativa.

## Stack

- Next.js 14 App Router e React 18
- Prisma 5 com MySQL ou TiDB
- NextAuth v4 com password e Google OAuth opcional
- Vercel Blob publico para capas/banners e privado para livros
- Resend opcional para entrega de notificacoes por email

## Nova instalacao

Use uma base MySQL/TiDB nova e vazia. Nao importe dumps, backups, configuracoes, utilizadores, livros ou ficheiros da instalacao anterior. As migrations criam o schema e `installation_bootstrap`; nao carregam dados de exemplo. O schema usa chaves estrangeiras; a documentacao TiDB indica suporte desde 6.6 e disponibilidade geral desde 8.5, portanto prefira TiDB 8.5+ e confirme a configuracao do fornecedor.

1. Instale dependencias e prepare o ambiente local a partir de `.env.example`.
2. Gere um `NEXTAUTH_SECRET` aleatorio com pelo menos 32 caracteres. Configure `DATABASE_URL` para a base nova.
3. Na Vercel, mantenha `INSTALLATION_MODE=locked` e active Deployment Protection enquanto prepara o schema e o primeiro administrador.
4. Aplique apenas as migrations versionadas, depois de confirmar manualmente o host e o nome da nova base:

   ```bash
   npx prisma migrate deploy
   ```

5. Execute o bootstrap uma vez num terminal controlado, apontado para a mesma base. Defina temporariamente `BOOTSTRAP_ADMIN_CONFIRM=CREATE_FIRST_ADMIN`, o nome exacto em `BOOTSTRAP_ADMIN_DATABASE_NAME`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD`; depois execute:

   ```bash
   npm run bootstrap:admin
   ```

   O comando exige confirmacao explicita, compara o nome da base em `DATABASE_URL`, valida password e recusa qualquer linha existente nas 11 tabelas da aplicacao. Insere o marcador tecnico e o administrador na mesma transacao. Nao cria livros nem auditoria.

6. Remova as variaveis temporarias de bootstrap. Mantenha `ADMIN_REGISTRATION_ENABLED=false` e `ADMIN_REGISTRATION_SECRET` vazio. Mude `INSTALLATION_MODE` para `auto` e retire Deployment Protection apenas quando a verificacao operacional estiver concluida.

O seed configurado no Prisma e apenas um alias deste bootstrap protegido; nao existe seed de livros ou utilizadores ficticios. Nunca passe os segredos de bootstrap ao build ou a variaveis persistentes da Vercel.

## Variaveis de ambiente

| Variavel | Uso |
| --- | --- |
| `DATABASE_URL` | Obrigatoria: ligacao apenas a nova base MySQL/TiDB. |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | Obrigatorias para autenticacao; o segredo deve ter pelo menos 32 caracteres. |
| `INSTALLATION_MODE` | `locked` bloqueia sessoes e logins; `auto` exige marcador de bootstrap. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcionais em conjunto. Sem ambas, Google OAuth nao e registado. |
| `BLOB_READ_WRITE_TOKEN` | Opcional ate usar Blob publico para capas e banners. |
| `PRIVATE_BOOKS_BLOB_READ_WRITE_TOKEN` | Opcional ate usar Blob privado para PDFs/EPUBs. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET` | Opcionais para envio agendado de emails da outbox. |
| `BOOTSTRAP_ADMIN_*` | Temporarias para a execucao local unica; remover imediatamente depois. |
| `ADMIN_REGISTRATION_ENABLED`, `ADMIN_REGISTRATION_SECRET` | Registo administrativo publico permanece desligado. O bootstrap CLI nao usa esta rota. |
| `BOOKS_STORAGE_PATH` | Apenas desenvolvimento local; usar uma pasta nova, nunca a pasta antiga. |
| `ALLOWED_ORIGINS` | Opcional; origens adicionais separadas por virgula. |

Configure os valores permanentes separadamente em Development, Preview e Production. Use bases e segredos isolados por ambiente. Preview nao deve apontar para a base de Production. A Vercel fornece variaveis como `VERCEL`, `VERCEL_ENV` e `VERCEL_URL`; nao as copie manualmente. Nunca configure as variaveis temporarias de bootstrap na Vercel.

## Armazenamento

- Em desenvolvimento, livros novos usam `BOOKS_STORAGE_PATH` (por defeito `storage/books-current`) e capas podem usar `public/uploads`.
- Na Vercel, uploads novos usam o fluxo directo do browser para Blob. Livros ficam privados e capas/banners publicos, com tokens separados.
- A rota de leitura/download verifica sessao, estado activo, permissao e compra antes de servir ficheiros privados. O acesso e revalidado em cada pedido de stream, incluindo Range.
- O arranque nao le `storage/hero-banners.json`, `storage/platform-settings.json`, PDFs antigos ou backups. Banners e definicoes iniciais usam defaults presentes no codigo; depois podem ser guardados na base nova.

## Validacao local

```bash
npm test
npx tsc --noEmit --incremental false
npx prisma validate
npx prisma generate
npm run build
```

Os testes unitarios nao substituem testes reais com bases MySQL e TiDB descartaveis. Nao execute migrate, seed ou bootstrap sem confirmar o destino da ligacao. `.vercelignore`, Output File Tracing e a verificacao dos manifests NFT no fim do build excluem referencias aos ficheiros antigos; confirme tambem o manifesto do Vercel CLI quando estiver disponivel.
