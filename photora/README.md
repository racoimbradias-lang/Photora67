# Photora — Etapas 1 e 2 (backend e galeria)

## Stack
- Next.js 15 (App Router) + React 19 + TypeScript
- PostgreSQL (driver `pg`), bcryptjs, zod
- Fotos guardadas em disco (`STORAGE_DIR`), fora do código-fonte

## Executar localmente
1. Suba o banco. Os dois arquivos em `db/` são aplicados no primeiro start de um volume vazio:
   ```bash
   docker compose up -d
   ```
   Se o banco já existia, aplique a migração manualmente:
   `psql "$DATABASE_URL" -f db/002_photos.sql`
2. `cp .env.example .env.local`, depois `npm install` e `npm run dev`.

## Testes
```bash
npm test
```
Os testes unitários rodam com Node 22.6 ou superior (usa `--experimental-strip-types`) e não precisam de banco. Os testes de rotas com banco ainda não existem.

## Variáveis de ambiente
| Nome | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | Conexão com o PostgreSQL |
| `STORAGE_DIR` | não | Pasta das fotos (padrão `./storage`) |
| `APP_URL` | não | Endereço público, usado nos links de compartilhamento e de e-mail |
| `SMTP_URL` | sim em produção | Ex.: `smtp://usuario:senha@servidor:587`. Sem ela, em desenvolvimento, o e-mail aparece no terminal |
| `MAIL_FROM` | não | Remetente, ex.: `Photora <contato@seudominio.com>` |

## Rotas da API
Todas as rotas abaixo exigem sessão, exceto `/s/[token]`.

| Método | Rota | Função |
|---|---|---|
| GET | `/api/photos` | Lista fotos. Filtros: `q`, `album`, `favorite=1`, `days`, `limit`, `offset` |
| POST | `/api/photos` | Envia uma foto (`multipart/form-data`, campo `file`, opcional `title`) |
| PATCH | `/api/photos/[id]` | Edita título, descrição ou favorito |
| DELETE | `/api/photos/[id]` | Exclui a foto e o arquivo |
| GET | `/api/photos/[id]/file` | Entrega o arquivo (`?download=1` para baixar) |
| GET / POST | `/api/photos/[id]/share` | Lista links ativos / cria um link (`{"days": 7}` opcional) |
| DELETE | `/api/share/[linkId]` | Revoga um link |
| GET | `/api/albums` | Lista álbuns com contagem de fotos |
| POST | `/api/albums` | Cria álbum (`{"name": "..."}`) |
| DELETE | `/api/albums/[id]` | Exclui o álbum (as fotos ficam) |
| POST | `/api/albums/[id]/photos` | Adiciona foto (`{"photoId": "..."}`) |
| DELETE | `/api/albums/[id]/photos?photoId=...` | Remove foto do álbum |
| GET | `/s/[token]` | Imagem pública do link (sem login) |

## Segurança desta etapa
- Toda consulta filtra por `user_id` da sessão. Foto de outra pessoa responde 404, sem revelar que existe.
- Tipo do arquivo validado pela assinatura binária (JPEG, PNG, WebP), não pelo nome.
- Limite de 15 MB, nomes de arquivo gerados pelo servidor e caminho de disco protegido contra saída da pasta.
- Links de compartilhamento: token aleatório de 256 bits, só o hash é guardado, revogação imediata, expiração opcional e `X-Robots-Tag: noindex`.
- Respostas de arquivo com `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`.

## Contas e e-mail
- Confirmação de e-mail: enviada no cadastro; reenviável pelo painel. Não bloqueia o uso do app nesta etapa.
- Recuperação de senha: `/forgot` envia um link válido por 30 minutos. Ao trocar a senha, todas as sessões são encerradas.
- Tokens são de uso único e guardados só como hash.
- Aplique a migração manualmente em bancos existentes: `psql "$DATABASE_URL" -f db/003_auth_tokens.sql`.

## Carregamento
- A galeria carrega 60 fotos por vez e busca mais ao rolar a página (rolagem infinita, usando `limit` e `offset` da API).
- Enquanto carrega, aparecem blocos animados no lugar das fotos. Cada miniatura aparece com fade-in quando termina de baixar.

## Transições
- Cada troca de página tem uma entrada suave (`src/app/template.tsx`). A tela de login entra em etapas e a mensagem de erro treme uma vez.
- Quem tem "reduzir movimento" ativado no sistema não vê as animações.

## Seleção em lote
- Na galeria, clique em **Selecionar**. Toque nas fotos para marcá-las e use a barra de ações: favoritar, tirar dos favoritos, adicionar ou remover de um álbum e excluir (com confirmação).
- Endpoint: `POST /api/photos/bulk` com `action` = `favorite`, `album` ou `delete`, e até 200 ids. Todas as operações checam o dono.
- Download em lote não está incluído nesta etapa.

## Perfil e ajustes
- `/settings`: nome de exibição, biografia, foto de perfil (até 2 MB), tema (sistema, claro ou escuro), troca de senha e exclusão da conta.
- Trocar a senha encerra as outras sessões. Excluir a conta exige a senha e apaga fotos, álbuns, links e arquivos.
- A migração `db/005_profile.sql` adiciona as colunas de perfil. Em bancos existentes: `psql "$DATABASE_URL" -f db/005_profile.sql`.

## Limites e miniaturas
- Miniaturas WebP de até 480 px são geradas no envio com `sharp`. A galeria as usa; a visualização em tela cheia usa o original.
- Limites em memória: login (10 tentativas por IP e e-mail a cada 15 min), cadastro (10 por IP por hora), recuperação de senha (3 por IP e e-mail por hora) e envios (200 por usuário por hora). Em mais de uma instância, use um armazenamento compartilhado.
- Atrás de proxy, configure o proxy para repassar o IP real em `x-forwarded-for`. Sem proxy, esse cabeçalho pode ser forjado e os limites por IP perdem efeito.

## Ainda não implementado
- Armazenamento em serviço de objetos (S3, R2 ou Supabase Storage). Hoje as fotos ficam em disco.
- Miniaturas de fotos enviadas antes desta etapa (elas usam o original).
- Remoção de dados de localização (EXIF) dos originais.
- Galeria em Next.js: rota `/gallery`, com envio, álbuns, favoritos, busca, edição, links e exclusão.
- Testes automatizados.
