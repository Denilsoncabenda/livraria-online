# Seguranca e operacao

## Instalacao e contas

- `INSTALLATION_MODE=locked` bloqueia sign-in e devolve sessao vazia, mesmo com marcador presente. `auto` so permite autenticacao se a consulta ao marcador `FIRST_ADMIN` concluir e o encontrar. Valor invalido, tabela ausente ou falha de conexao fecha o acesso.
- O registo normal e a criacao de leitor por Google OAuth usam o mesmo estado de instalacao. Google OAuth so e registado quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estao definidos.
- O bootstrap CLI valida a confirmacao, o nome da base, as 11 tabelas vazias e a politica de password. O marcador com chave primaria e o administrador sao gravados na mesma transacao. O CLI nao cria livros, utilizadores de exemplo nem registo de auditoria.
- `ADMIN_REGISTRATION_ENABLED` deve ficar `false`. A rota publica nao consegue criar um segundo administrador depois do marcador existir.
- O bootstrap usa bcryptjs com factor 12 para guardar passwords. Segredos de bootstrap nunca devem ser impressos, guardados no Git ou deixados no ambiente permanente.

## Livros e uploads

- PDFs/EPUBs futuros usam Blob privado; capas e banners usam Blob publico com token separado.
- O servidor valida tipo, extensao, assinatura e tamanho apos o upload directo do browser. O endpoint de upload exige sessao ADMIN e validacao de origem.
- Downloads e streams consultam a base de dados para validar sessao, conta activa, permissao e compra. Pedidos HTTP Range passam pela mesma verificacao.
- Tokens HMAC de acesso a livros usam `NEXTAUTH_SECRET`; nao existe chave fixa de fallback. A geracao falha se o segredo estiver ausente ou tiver menos de 32 caracteres.
- `BOOKS_STORAGE_PATH` e apenas para desenvolvimento local. Em Vercel, sem Blob configurado, novos uploads falham de forma explicita. Nao configure o caminho para a pasta antiga.

## Dados de instalacoes anteriores

- O codigo de banners e definicoes usa dados da base de dados ou defaults no codigo, sem fallback para `storage/hero-banners.json` ou `storage/platform-settings.json`.
- PDFs, backups, logs de auditoria e capas locais antigos sao excluidos por `.vercelignore`; `next.config.js` e `scripts/sanitize-traces.js` retiram referencias aos mesmos dos traces de funcoes.
- `.env`, backups SQL, `env.txt` e logs nao devem ser publicados. `.env.example` contem nomes e valores vazios de configuracao, nunca credenciais.
- Nao restaure dumps antigos nem reutilize uma base anterior para instalar este projecto.

## Limites conhecidos

- `src/lib/rate-limit.ts` usa memoria do processo. Em Vercel com varias instancias, o limite pode nao ser compartilhado entre instancias; nao deve ser tratado como protecao distribuida contra brute force. Antes de expor volume relevante, integrar um armazenamento de rate limit partilhado e testar esse comportamento.
- Os testes unitarios nao provam atomicidade em servidores reais. A migration e o bootstrap ainda precisam de execucao em bases descartaveis MySQL e TiDB, incluindo concorrencia e rollback.
- A compatibilidade SQL prevista usa tabela InnoDB, chave primaria e transacao Prisma. A semantica operacional da combinacao exacta de versoes/planos MySQL e TiDB ainda requer validacao real.
- As credenciais de Production, Preview e Development devem ser separadas e verificadas no painel Vercel pelo operador. Este repositorio nao configura esses ambientes.
