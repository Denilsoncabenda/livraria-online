# Diretrizes de Segurança e Dívida Técnica — Livraria Online

Este documento consolida as práticas de segurança implementadas no projeto e o plano de dívida técnica para dependências com CVEs identificadas.

---

## 🛡️ 1. Proteções Implementadas

### 1.1 Proteção de Conteúdo de Livros (Anti-Pirataria e Hotlinking)
- **Token Assinado Temporário (URLs Assinadas)**: O streaming e download de livros agora exigem tokens JWT criptograficamente assinados (`jose`) com validade máxima de **1 hora** via endpoint `/api/livros/[id]/token`.
- **Verificação de Compra Contínua**: Cada requisição de streaming ou download confere no banco de dados (`prisma.userBook`) se o usuário autenticado possui o status `purchased: true` para o livro solicitado (ou role `ADMIN`).
- **Bloqueio de Hotlinking**: As rotas de streaming e download inspecionam o cabeçalho `Referer` e `Origin`, bloqueando requisições vindas de outros sites ou iframes externos.
- **Cache Privado**: Ficheiros são servidos com `Cache-Control: private, no-cache, no-store, must-revalidate` e `X-Content-Type-Options: nosniff`.

### 1.2 Rate Limiting & Proteção contra Brute Force
- Utilitário em memória (`src/lib/rate-limit.ts`) configurado nas rotas críticas:
  - **Login**: Máximo de 5 tentativas a cada 15 minutos por email com bloqueio temporário.
  - **Registo de Leitores**: Máximo de 5 tentativas por 15 minutos por IP.
  - **Registo de Administradores**: Máximo de 3 tentativas por 30 minutos por IP + Chave Secreta Obrigatória.
  - **Checkout / Compras**: Máximo de 10 requisições por minuto por utilizador/IP.
  - **Tokens de Leitura**: Máximo de 30 tokens por 5 minutos por IP.

### 1.3 Anti-CSRF & Validação de Origem
- Todas as rotas de mutação da API (`POST`, `PUT`, `DELETE`) validam os cabeçalhos `Origin` e `Referer` através de `src/lib/security.ts` (`validateOrigin`) para garantir que as requisições vêm exclusivamente do domínio da aplicação.

### 1.4 Política de Senhas Fortes
- Validação no registo impedindo senhas comuns e fracas (lista negra com dicionário de senhas vulneráveis), exigindo no mínimo 8 caracteres para leitores e 10 para administradores.

### 1.5 Logs de Auditoria para Administradores
- Todas as ações do painel administrativo (cadastro de livro, edição, exclusão, alteração de configurações e atualização de banners) são gravadas com timestamp, ID e e-mail do admin em `storage/logs/admin-audit.log` via `src/lib/audit-log.ts`.

### 1.6 Tratamento Seguro de Erros em Produção
- Utilitário `getSafeErrorMessage()` garante que detalhes de consultas SQL, mensagens internas do Prisma ou caminhos do servidor nunca sejam vazados para o cliente quando `NODE_ENV === "production"`.

### 1.7 Backup Automatizado da Base de Dados
- Script criado em `scripts/backup-db.js` com rotação automática dos últimos 15 backups em `storage/backups/`.
- Execução rápida via comando:
  ```bash
  npm run db:backup
  ```

---

## 📋 2. Dívida Técnica: Atualização de Dependências

### Vulnerabilidades reportadas no `npm audit`:
- **`react-pdf` / `pdfjs-dist` / `canvas` / `tar`**

| Pacote | Versão Atual | Ação Recomendada | Impacto / Breaking Changes |
|---|---|---|---|
| `react-pdf` | `^7.7.1` | Atualizar para `v9+` | O componente `<Document>` e `<Page>` alteram a sintaxe de carregamento de workers e dependência do React 19. |
| `pdfjs-dist` | Subdependência | Será resolvido ao migrar o `react-pdf` | Alteração de API de streaming de fontes. |
| `tar` | `6.2.1` | Atualizar para `7.x` | Utilizado internamente por ferramentas de build. |

> **Nota de Mitigação Atual**:
> Os ficheiros PDF são lidos apenas pelo `BookReader` dentro de um `iframe` seguro com `sandbox` e sanitizados pelo `storage.ts` contra Path Traversal, eliminando o vetor de ataque de upload arbitrário não autenticado.
