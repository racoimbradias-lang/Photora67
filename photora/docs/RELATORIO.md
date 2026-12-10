# PHOTORA: relatório técnico

## 1. Arquitetura

O app é um projeto Next.js 15 com App Router. As páginas protegidas verificam a sessão no servidor antes de renderizar, e as rotas de API são route handlers que também checam a sessão em cada chamada. A galeria, os formulários de login e cadastro e a visualização de fotos são componentes de cliente. Os dados ficam no PostgreSQL: usuários, sessões, fotos, álbuns, vínculos entre álbuns e fotos, links de compartilhamento e tokens de uso único. Os arquivos (originais e miniaturas) ficam em disco, na pasta indicada por `STORAGE_DIR`.

O controle de acesso é feito por usuário. Toda consulta a fotos, álbuns e links filtra pelo `user_id` da sessão, e uma foto de outra pessoa responde 404, sem revelar que ela existe. A única exceção é o link público `/s/[token]`, que não exige login e só aceita um token válido, não revogado e não expirado.

Existe também uma versão separada da interface, publicada no claude.ai, que usa a conta do claude.ai e guarda as fotos na própria conta. Ela não compartilha dados com o banco PostgreSQL do projeto Next.js.

## 2. Tecnologias

| Área | Escolha |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Estilo | Tailwind CSS v4 |
| Banco | PostgreSQL 16, driver `pg` |
| Senhas | bcryptjs, 12 rounds |
| Validação | zod, com checagens adicionais de assinatura de arquivo |
| Imagens | sharp (miniaturas WebP de até 480 px) |
| E-mail | nodemailer, via SMTP |
| Testes | módulo `node:test` nativo do Node |

## 3. Funcionalidades

| Área | Situação |
|---|---|
| Cadastro, login e logout | Implementado |
| Sessão persistente e proteção de rotas | Implementado |
| Confirmação de e-mail | Implementado (aviso, sem bloqueio de uso) |
| Recuperação e redefinição de senha | Implementado, com encerramento de sessões |
| Envio de fotos (JPEG, PNG, WebP, até 15 MB) | Implementado, com validação pela assinatura do arquivo |
| Galeria, busca, filtros e agrupamento por data | Implementado |
| Álbuns (criar, excluir, adicionar e remover fotos) | Implementado |
| Favoritos | Implementado |
| Edição de título e descrição | Implementado |
| Exclusão de foto, com confirmação | Implementado |
| Download do original | Implementado |
| Links de compartilhamento com validade e revogação | Implementado |
| Limite de tentativas em login, cadastro, recuperação e envios | Implementado, em memória |
| Perfil, configurações e painel inicial | Implementado na versão do claude.ai; no projeto Next.js, só o painel básico |
| Foto de perfil, troca de senha dentro da conta, troca de tema no projeto Next.js | Não implementado |

## 4. Estrutura de arquivos

```
db/002_photos.sql
db/003_auth_tokens.sql
db/004_thumbs.sql
db/schema.sql
src/app/api/albums/[id]/photos/route.ts
src/app/api/albums/[id]/route.ts
src/app/api/albums/route.ts
src/app/api/auth/login/route.ts
src/app/api/auth/logout/route.ts
src/app/api/auth/register/route.ts
src/app/api/photos/[id]/file/route.ts
src/app/api/photos/[id]/route.ts
src/app/api/photos/[id]/share/route.ts
src/app/api/photos/route.ts
src/app/api/share/[linkId]/route.ts
src/app/dashboard/page.tsx
src/app/forgot/page.tsx
src/app/gallery/page.tsx
src/app/globals.css
src/app/layout.tsx
src/app/login/page.tsx
src/app/page.tsx
src/app/register/page.tsx
src/app/reset/[token]/page.tsx
src/app/s/[token]/route.ts
src/app/verify/[token]/page.tsx
src/components/AuthForm.tsx
src/components/AuthShell.tsx
src/components/Gallery.tsx
src/components/LogoutButton.tsx
src/lib/accountMail.ts
src/lib/api.ts
src/lib/auth.ts
src/lib/db.ts
src/lib/images.ts
src/lib/mailer.ts
src/lib/rateLimit.ts
src/lib/storage.ts
src/lib/tokens.ts
src/lib/validation.ts
tests/unit/images.test.ts
tests/unit/rateLimit.test.ts
tests/unit/storage.test.ts
```

## 5. Banco de dados

As migrações estão em `db/` e devem ser aplicadas nesta ordem: `schema.sql` (usuários e sessões), `002_photos.sql` (fotos, álbuns e links), `003_auth_tokens.sql` (tokens de e-mail e senha) e `004_thumbs.sql` (miniaturas). Em um volume novo do Docker Compose, todas são aplicadas automaticamente. Em um banco que já existe, aplique cada uma com `psql "$DATABASE_URL" -f`.

## 6. Variáveis de ambiente

| Nome | Obrigatória | Função |
|---|---|---|
| `DATABASE_URL` | sim | Conexão com o PostgreSQL |
| `STORAGE_DIR` | não | Pasta das fotos (padrão `./storage`) |
| `APP_URL` | não | Endereço público, usado em links de compartilhamento e de e-mail |
| `SMTP_URL` | sim em produção | Servidor de envio de e-mail |
| `MAIL_FROM` | não | Remetente dos e-mails |

## 7. Como executar

Suba o banco com `docker compose up -d`, copie `.env.example` para `.env.local`, rode `npm install` e depois `npm run dev`. Para validar a base antes da interface, rode `npm run typecheck`, `npm test` e `npm run build`.

## 8. Resultado dos testes

Os testes unitários cobrem a validação de assinatura de imagens, o limite de tentativas, a leitura do IP do cliente e o armazenamento em disco, incluindo a proteção contra caminhos que saem da pasta de arquivos. Eles rodaram neste ambiente com Node 22.23: 11 testes, 11 aprovados. Durante a execução, um deles encontrou um bug real: a leitura de arquivo lançava erro de forma síncrona para caminhos inválidos, o que fazia a rota responder 500 em vez de 404. O bug foi corrigido.

Não foram executados neste ambiente: `npm run typecheck`, `npm run build`, testes de rotas com banco, testes de interface e o envio real de e-mail. Esses itens dependem de internet e de um PostgreSQL em execução, que não estavam disponíveis aqui.

## 9. Limitações conhecidas

As fotos ficam em disco local. Para várias instâncias da aplicação, é preciso um serviço de objetos e um armazenamento compartilhado para os limites de tentativas. Os originais mantêm os metadados EXIF, inclusive a localização, se a câmera a registrou. Fotos enviadas antes da migração 004 não têm miniatura. A confirmação de e-mail não bloqueia o uso do app. Os links públicos mostram só a imagem e não têm página própria. A versão do claude.ai e a versão Next.js são independentes, e os dados não se misturam entre elas. Não há testes de interface nem de integração com o banco. O painel do projeto Next.js ainda é básico, sem perfil, configurações completas nem troca de senha dentro da conta.
