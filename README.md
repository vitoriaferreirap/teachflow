# TeachFlow — Sistema de Aulas de Inglês

Sistema web para uma professora de inglês organizar suas turmas. Ela cadastra alunos, organiza os alunos
em turmas e publica aulas com materiais (links de PDF ou vídeo). Os alunos fazem login e acessam as aulas
e os materiais das turmas em que estão matriculados.

Trabalho de **Programação para Web 2 (2026)**:
- **Entrega 1:** Sistema Web MVC (telas Handlebars, login com sessão)
- **Entrega 2:** API REST das mesmas tabelas (login com token JWT, documentação Swagger)

As duas rodam juntas, no mesmo servidor e no mesmo banco.

## Tecnologias

- **Node.js** + **Express 4**: servidor e rotas
- **Handlebars** (`express-handlebars`): views renderizadas no servidor
- **PostgreSQL** + **Sequelize**: banco relacional e ORM
- **express-session**: login com sessão
- **bcrypt**: senhas guardadas como hash
- **jsonwebtoken**: token de login da API (Entrega 2)
- **swagger-ui-express**: página da documentação da API (Entrega 2)
- **Bootstrap 4** (CDN): interface
- **node:test**: testes unitários (nativo do Node, sem biblioteca extra)

## Como rodar

**Pré-requisitos:** Node.js 20.12 ou superior e PostgreSQL rodando, com um banco vazio já criado.

1. Instale as dependências:
   ```
   npm install
   ```
2. Crie um arquivo `.env` na raiz do projeto com os dados do seu PostgreSQL:
   ```
   PG_HOST=localhost
   PG_DATABASE=nome_do_banco
   PG_USER=postgres
   PG_PASSWORD=sua_senha
   PORT=8081
   SESSION_SECRET=qualquer_texto_aleatorio_e_longo
   JWT_SECRET=outro_texto_aleatorio_e_longo
   ```
   O `.env` está no `.gitignore` e nunca deve ir para o repositório.
3. Suba o servidor:
   ```
   node app.js
   ```
   Na primeira execução, o Sequelize cria as tabelas (`sync()`) e um administrador inicial.
4. Acesse `http://localhost:8081` e entre com:
   - **Email:** `admin@admin.com`
   - **Senha:** `1234` (troque pela tela de editar usuário)

## Testes

```
npm test
```

São 160 testes unitários, na pasta [tests/](tests/) (os da API ficam em [tests/api/](tests/api/)). Eles testam
models, relacionamentos, middlewares e controllers **sem banco e sem servidor**: o `req` e o `res` são objetos falsos e os métodos do Sequelize
são simulados com `mock.method`.

## Requisitos da Entrega 1

| # | Requisito | Onde está |
|---|---|---|
| 1 | Mínimo de 1 relacionamento N:N e 3 relacionamentos 1:N | [config/db_sequelize.js](config/db_sequelize.js) (veja o modelo de dados abaixo) |
| 2 | Mínimo de 3 perfis com permissões diferentes | Campo `perfil` em [models/relational/usuario.js](models/relational/usuario.js): `admin`, `professora` e `aluno` |
| 3 | CRUD de todas as tabelas | Um controller por tabela em [controllers/](controllers/), **inclusive a intermediária** ([controllerMatricula.js](controllers/controllerMatricula.js)) |
| 4 | Permissões validadas por middleware | [middlewares/middlewares.js](middlewares/middlewares.js): `sessionControl`, `permitir(...perfis)` e `alunoMatriculado` |
| 5 | Arquitetura MVC com front-end | `models/` (Model), `views/` (View, Handlebars) e `controllers/` (Controller) |
| 6 | Node.js | Express + Sequelize |

## Modelo de dados

```
usuarios (id, nome, email único, senha [hash], perfil)
   │ 1:N  (professora_id)                     N:N  (pela tabela matriculas)
   ▼                                        ┌──────────────────────────────┐
turmas (id, nome, descricao, professora_id) ◄─ matriculas (id, aluno_id, turma_id) ─► usuarios (alunos)
   │ 1:N  (turma_id)
   ▼
aulas (id, titulo, descricao, data, turma_id)
   │ 1:N  (aula_id)
   ▼
materiais (id, titulo, tipo [pdf|video], url, aula_id)
```

| Relacionamento | Tipo | Sequelize |
|---|---|---|
| Professora → Turmas | 1:N | `Usuario.hasMany(Turma)` / `Turma.belongsTo(Usuario, { as: 'professora' })` |
| Turma → Aulas | 1:N | `Turma.hasMany(Aula)` / `Aula.belongsTo(Turma)` |
| Aula → Materiais | 1:N | `Aula.hasMany(Material)` / `Material.belongsTo(Aula)` |
| Alunos ↔ Turmas | **N:N** | `Usuario.belongsToMany(Turma, { through: Matricula })` e o inverso |

- **Exclusão em cascata** (`onDelete: 'CASCADE'`): excluir uma turma apaga as aulas, os materiais e as
  matrículas dela; excluir um usuário apaga as turmas (se for professora) e as matrículas (se for aluno).
- **Matrícula única:** um índice único em `(aluno_id, turma_id)` impede matricular o mesmo aluno duas vezes
  na mesma turma.

## Perfis e permissões

| Tela | admin | professora | aluno |
|---|:---:|:---:|:---:|
| Usuários (CRUD) | ✅ | ❌ | ❌ |
| Turmas, Aulas, Materiais e Matrículas (CRUD) | ✅ | ✅ | ❌ |
| Minhas turmas → aulas → materiais (leitura) | ✅ vê todas as turmas | ❌ | ✅ só as turmas em que está matriculado |

Quem bloqueia o acesso são os **middlewares**, e não o menu (o menu só esconde os links):

- `sessionControl`: sem login, qualquer página volta para a tela de login.
- `permitir('admin', 'professora')`: se o perfil da sessão não está na lista, responde **403**.
- `alunoMatriculado`: o aluno só abre `/minhasTurmas/:id` se tiver uma matrícula nessa turma. Trocar o
  número na URL dá **403**.

Além disso, os controllers conferem no servidor que a responsável por uma turma tem perfil `professora` e
que só usuários com perfil `aluno` são matriculados, mesmo que o formulário seja alterado no navegador.

## Fluxo de uma requisição

Exemplo: o aluno abre uma turma (`GET /minhasTurmas/3`).

1. **Rota** ([routers/route.js](routers/route.js)):
   `route.get("/minhasTurmas/:id", permitir('aluno', 'admin'), alunoMatriculado, controllerAluno.getTurma)`
2. **Middlewares**, em sequência: `sessionControl` (está logado?) → `permitir` (o perfil pode?) →
   `alunoMatriculado` (está matriculado nessa turma?)
3. **Controller**: `getTurma` chama o model
4. **Model → banco**: `Turma.findByPk(3, { include: aulas → materiais })` vira um SELECT com JOINs
5. **View**: `res.render('aluno/turmaDetalhe', { turma })` monta o HTML com o Handlebars

## Estrutura de pastas

```
app.js                  configuração do Express, sessão, Handlebars e middlewares globais
config/db_sequelize.js  conexão com o PostgreSQL, models e relacionamentos
models/relational/      models do Sequelize (usuario, turma, aula, material, matricula)
controllers/            um controller por tabela + controllerAluno (área do aluno)
controllers/api/        controllers da API (Entrega 2), espelhando os da Entrega 1
middlewares/            log, sessão e permissões (middlewaresApi.js: token e permissões da API)
routers/route.js        rotas do MVC, com os middlewares de permissão
routers/api.js          rotas da API REST (Entrega 2)
docs/swagger.js         documentação da API (OpenAPI 3), exibida em /api-docs
views/                  telas Handlebars (layouts/, uma pasta por tabela e aluno/)
public/css/estilo.css   estilos próprios (complementam o Bootstrap)
tests/                  testes unitários (node:test); tests/api/ para a API
```

## Roteiro de demonstração

1. **Admin** (`admin@admin.com`): crie uma professora e dois alunos. Na lista, a senha não aparece; no banco
   ela está como hash do bcrypt.
2. **Professora:** o menu não tem "Usuários". Digite `/usuarioList` na URL e veja o **403** do middleware.
3. Ainda como professora: crie 2 turmas, uma aula e 2 materiais (PDF e vídeo). Matricule o aluno 1 só na
   turma A e tente matriculá-lo de novo, para ver o aviso do índice único.
4. **Aluno 1:** em "Minhas turmas", ele vê só a turma A. Abra as aulas e um material.
5. Troque o número na URL para o id da turma B e veja o **403** do `alunoMatriculado`.
6. **Cascata:** como professora, exclua a turma A. As aulas, os materiais e as matrículas dela somem.
7. Rode `npm test`.

## Limitações conhecidas

- A exclusão usa `GET` (por exemplo `/turmaDelete/5`), seguindo o molde da disciplina. Na API REST
  (Entrega 2), a exclusão usa o verbo `DELETE`.
- Se o admin excluir a própria conta ou mudar o próprio perfil, a sessão atual só se atualiza no próximo login.
- Se uma professora mudar de perfil, as turmas que já eram dela continuam ligadas a ela.

## Entrega 2: API REST

A API usa as mesmas tabelas, models e relacionamentos do MVC. Todas as rotas começam com `/api`, recebem
e devolvem **JSON**, e usam os verbos HTTP do REST.

### Documentação interativa (Swagger)

Com o servidor rodando, abra **http://localhost:8081/api-docs**. A página lista todas as rotas, com os
parâmetros, o formato do corpo, as respostas e os códigos de status. Para testar por ela:

1. Abra `POST /login`, clique em **Try it out** e envie o email e a senha.
2. Copie o `token` da resposta.
3. Clique em **Authorize** (cadeado no topo), cole o token e confirme.
4. Agora as outras rotas podem ser executadas com esse usuário.

### Autenticação

1. `POST /api/login` com `{ "email": "admin@admin.com", "senha": "1234" }`
2. A resposta traz `{ "token": "...", "usuario": { id, nome, email, perfil } }`. O token vale 2 horas.
3. Nas outras rotas, envie o cabeçalho `Authorization: Bearer <token>`.

O token é assinado com o `JWT_SECRET` do `.env` e guarda o id, o nome e o perfil do usuário. O middleware
`verificarToken` confere a assinatura em toda requisição. Não há sessão: cada requisição se identifica sozinha.

### Rotas

| Recurso | Rotas | Quem pode |
|---|---|---|
| Login | `POST /api/login` | público |
| Usuários | `GET /api/usuarios`, `POST /api/usuarios`, `GET/PUT/DELETE /api/usuarios/:id` | admin |
| Turmas | `GET /api/turmas`, `POST /api/turmas`, `GET/PUT/DELETE /api/turmas/:id` | admin, professora |
| Alunos da turma (N:N) | `GET /api/turmas/:id/alunos` | admin, professora |
| Aulas | `GET /api/aulas[?turma_id=]`, `POST /api/aulas`, `GET/PUT/DELETE /api/aulas/:id` | admin, professora |
| Materiais | `GET /api/materiais[?aula_id=]`, `POST /api/materiais`, `GET/PUT/DELETE /api/materiais/:id` | admin, professora |
| Matrículas | `GET /api/matriculas`, `POST /api/matriculas`, `GET/PUT/DELETE /api/matriculas/:id` | admin, professora |
| Minhas turmas | `GET /api/minhas-turmas` | aluno, admin |
| Turma do aluno | `GET /api/minhas-turmas/:id` (aulas e materiais) | aluno matriculado, admin |

- `POST` cria e devolve **201** com o registro criado.
- `PUT` é parcial: altera só os campos enviados e devolve **200**.
- `DELETE` devolve **204**, sem corpo. A exclusão em cascata funciona igual ao MVC.
- A senha nunca aparece nas respostas.

### Códigos de status

| Código | Quando |
|---|---|
| 200 | Sucesso (GET, PUT) |
| 201 | Registro criado (POST) |
| 204 | Registro excluído (DELETE) |
| 400 | Dados inválidos: campo obrigatório faltando, validação do model, JSON malformado, `professora_id` que não é professora, `aluno_id` que não é aluno |
| 401 | Sem token, token inválido ou expirado, ou email/senha errados no login |
| 403 | Perfil sem permissão, ou aluno tentando ver uma turma em que não está matriculado |
| 404 | Registro ou rota não encontrados |
| 409 | Email repetido, ou aluno já matriculado na turma |
| 500 | Erro inesperado no servidor |

Os erros vêm sempre no formato `{ "erro": "mensagem" }`. Os erros de validação também trazem `"detalhes": [...]`.

### Fluxo de uma requisição da API

Exemplo: a professora cria uma aula com `POST /api/aulas`.

1. **Rota** (`routers/api.js`): `router.post('/aulas', gestao, apiAula.criar)`
2. **Middleware** `verificarToken`: lê o `Authorization: Bearer`, valida o JWT e guarda o usuário em `req.usuario` (sem token: 401)
3. **Middleware** `permitir('admin', 'professora')`: confere `req.usuario.perfil` (outro perfil: 403)
4. **Controller** `apiAula.criar`: pega só os campos permitidos do `req.body`
5. **Model → banco**: `Aula.create(...)` valida os dados e faz o INSERT
6. **Resposta**: `res.status(201).json(aula)`. Em vez de renderizar uma view, devolve JSON.

**MVC × API:** os dois usam os mesmos models e as mesmas regras. A diferença está na entrada (formulário e
sessão no MVC, JSON e token na API) e na saída (HTML renderizado no MVC, JSON com código de status na API).
