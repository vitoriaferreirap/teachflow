# TeachFlow — Plataforma para Professores Autônomos

Sistema web para professores autônomos, de qualquer matéria (música, idiomas, reforço escolar...),
organizarem suas turmas. O(a) professor(a) cadastra alunos, organiza os alunos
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
- **Bootstrap 4** e **Bootstrap Icons** (CDN): interface e ícones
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
   ADMIN_SENHA=senha_do_primeiro_admin
   ```
   O `.env` está no `.gitignore` e nunca deve ir para o repositório.
3. Suba o servidor:
   ```
   node app.js
   ```
   Na primeira execução, o Sequelize cria as tabelas (`sync()`) e um administrador inicial com a senha de
   `ADMIN_SENHA`. A senha não fica escrita no código: se o banco já tiver o admin, a variável não é usada.
4. Acesse `http://localhost:8081` e entre com:
   - **Email:** `admin@admin.com`
   - **Senha:** a que você colocou em `ADMIN_SENHA` (pode ser trocada depois pela tela de editar usuário)

## Testes

```
npm test
```

São 177 testes unitários, na pasta [tests/](tests/) (os da API ficam em [tests/api/](tests/api/)). Eles testam
models, relacionamentos, middlewares e controllers **sem banco e sem servidor**: o `req` e o `res` são objetos falsos e os métodos do Sequelize
são simulados com `mock.method`.

## Requisitos da Entrega 1

| # | Requisito | Onde está |
|---|---|---|
| 1 | Mínimo de 1 relacionamento N:N e 3 relacionamentos 1:N | [config/db_sequelize.js](config/db_sequelize.js) (veja o modelo de dados abaixo) |
| 2 | Mínimo de 3 perfis com permissões diferentes | Campo `perfil` em [models/relational/usuario.js](models/relational/usuario.js): `admin`, `professora` e `aluno` |
| 3 | CRUD de todas as tabelas | Um controller por tabela em [controllers/](controllers/), **inclusive a intermediária** ([controllerMatricula.js](controllers/controllerMatricula.js)) |
| 4 | Permissões validadas por middleware | [middlewares/middlewares.js](middlewares/middlewares.js): `sessionControl`, `permitir(...perfis)`, `alunoMatriculado` e `podeGerenciarUsuario` |
| 5 | Arquitetura MVC com front-end | `models/` (Model), `views/` (View, Handlebars) e `controllers/` (Controller) |
| 6 | Node.js | Express + Sequelize |

## Requisitos da Entrega 2

| # | Requisito | Onde está |
|---|---|---|
| 1 | Autenticação e controle de acesso por token | [controllers/api/apiAuth.js](controllers/api/apiAuth.js) cria o JWT no `POST /api/login`; [middlewares/middlewaresApi.js](middlewares/middlewaresApi.js): `verificarToken` (401), `permitir(...perfis)` e `alunoMatriculado` (403); `podeGerenciarUsuario` (403), o mesmo middleware do MVC |
| 2 | CRUD das mesmas tabelas e relacionamentos da Entrega 1 | [routers/api.js](routers/api.js): GET, POST, PUT e DELETE para usuários, turmas, aulas, materiais e **matrículas** (o N:N), mais `GET /api/turmas/:id/alunos` e `/api/minhas-turmas`. Controllers em [controllers/api/](controllers/api/) |
| 3 | Documentação completa da API | [docs/swagger.js](docs/swagger.js), exibida em `/api-docs`: rotas, parâmetros, corpo das requisições, respostas, autenticação (Bearer) e códigos 200/201/204/400/401/403/404/409/500 |
| 4 | Princípios REST | URLs com substantivos no plural, verbo HTTP para cada operação, códigos de status corretos, JSON, sem sessão (o token vai em cada requisição) |

## Modelo de dados

```
usuarios (id, nome, email único, senha [hash], perfil)
   │ 1:N  (professora_id)                     N:N  (pela tabela matriculas)
   ▼                                        ┌──────────────────────────────┐
turmas (id, nome, descricao, professora_id) ◄─ matriculas (id, aluno_id, turma_id) ─► usuarios (alunos)
   │ 1:N  (turma_id)
   ▼
aulas (id, titulo, descricao, data, turma_id (pode ser null = "Sem turma"), data_anterior, confirmados, recusados)
   │ 1:N  (aula_id)
   ▼
materiais (id, titulo, tipo [pdf|video], url, aula_id)
```

| Relacionamento | Tipo | Sequelize |
|---|---|---|
| Professor(a) → Turmas | 1:N | `Usuario.hasMany(Turma)` / `Turma.belongsTo(Usuario, { as: 'professora' })` |
| Turma → Aulas | 1:N | `Turma.hasMany(Aula)` / `Aula.belongsTo(Turma)` |
| Aula → Materiais | 1:N | `Aula.hasMany(Material)` / `Material.belongsTo(Aula)` |
| Alunos ↔ Turmas | **N:N** | `Usuario.belongsToMany(Turma, { through: Matricula })` e o inverso |

- **Regras de exclusão** (definidas nas associações, com `onDelete`, e aplicadas pelo próprio banco):

  | Excluir | O que acontece | Regra |
  |---|---|---|
  | Turma | As **matrículas** da turma são apagadas. As **aulas não são apagadas**: ficam com `turma_id = null` e aparecem como **"Sem turma"**, com os materiais. O(a) professor(a) pode editar a aula e vinculá-la a outra turma. | matrículas: `CASCADE`; aulas: `SET NULL` |
  | Professor(a) | As turmas dele(a) são apagadas; com isso, as matrículas dessas turmas também, e as aulas ficam "Sem turma". | turmas: `CASCADE` |
  | Aluno | As matrículas dele são apagadas. As turmas e aulas continuam. | `CASCADE` |
  | Aula | Os materiais dela são apagados. | `CASCADE` |

  Criar ou editar uma aula sempre exige uma turma (no MVC e na API). A aula só fica "Sem turma" quando a
  turma dela é excluída.
- **Matrícula única:** um índice único em `(aluno_id, turma_id)` impede matricular o mesmo aluno duas vezes
  na mesma turma.

## Aviso de remarcação de aula

Quando o(a) professor(a) muda a **data** de uma aula, os alunos da turma recebem um aviso e respondem
"Confirmo" ou "Não posso". A data nova vale na hora.

- **Sem tabela nova:** o aviso fica na própria aula, em 3 campos: `data_anterior` (data antiga; `null` = sem
  aviso), `confirmados` e `recusados` (listas com os ids dos alunos, tipo `ARRAY` do PostgreSQL).
- **Hook do Sequelize** (`beforeUpdate` no model Aula): antes de salvar, se a data mudou (`changed('data')`),
  guarda a data antiga (`previous('data')`) e zera as respostas. Por isso funciona igual no MVC e na API.
- **Resposta:** o método `aula.responderAviso(alunoId, confirma)` do model tira o aluno das duas listas e o
  coloca na certa. Se o aluno mudar de ideia, a resposta nova substitui a anterior.
- **Onde aparece:** na lista de aulas do(a) professor(a) (confirmaram / não podem / sem resposta, com botão para
  encerrar), no painel do aluno (avisos sem resposta) e na página da turma (botões de resposta).
- **Troca de turma:** se a aula muda de turma (por exemplo, uma aula "Sem turma" vinculada a uma turma nova),
  o hook apaga o aviso, porque ele era para os alunos da turma antiga.
- **Turma excluída:** quem põe `turma_id = null` é o próprio banco (`ON DELETE SET NULL`), então o hook não roda.
  A aula mantém o aviso, que aparece na lista como "Sem turma" e sem alunos (as matrículas foram apagadas).
  O(a) professor(a) pode encerrá-lo, ou ele some sozinho quando a aula for vinculada a outra turma.
- **Banco já existente:** ao subir o servidor, a função `ajustarTabelaAulas()` em `routers/route.js`
  adiciona as 3 colunas do aviso e troca a regra da chave `aulas.turma_id` de `CASCADE` para `SET NULL`,
  só se ainda for preciso e sem apagar dados.

## Perfis e permissões

O sistema funciona como uma plataforma:

> **Nome do perfil:** no código e no banco o valor é `professora` (nome da primeira versão do sistema).
> Nas telas ele aparece como **"Professor(a)"** (`Usuario.TEXTO_PERFIL`, em
> [models/relational/usuario.js](models/relational/usuario.js)). A API continua usando `professora`.

- **admin**: dono da plataforma. Gerencia todos os usuários e tem acesso total ao resto. É o único que
  cadastra professores e outros admins.
- **professora** ("Professor(a)" nas telas): cliente da plataforma. Gerencia o próprio trabalho: seus alunos, turmas, aulas, materiais
  e matrículas. Não cria, não edita e não exclui admins nem outros professores.
- **aluno**: vê as turmas em que está matriculado, as aulas e os materiais, e responde aos avisos de remarcação.

| Tela | admin | professora | aluno |
|---|:---:|:---:|:---:|
| Usuários (CRUD) | ✅ todos | ✅ só alunos | ❌ |
| Turmas, Aulas, Materiais e Matrículas (CRUD) | ✅ | ✅ | ❌ |
| Minhas turmas → aulas → materiais (leitura) | ✅ vê todas as turmas | ❌ | ✅ só as turmas em que está matriculado |
| Responder aviso de remarcação | ❌ (só vê) | ❌ | ✅ nas turmas em que está matriculado |
| Acompanhar e encerrar avisos de remarcação | ✅ | ✅ | ❌ |

Quem bloqueia o acesso são os **middlewares**, e não o menu (o menu só esconde os links):

- `sessionControl`: sem login, qualquer página volta para a tela de login.
- `permitir('admin', 'professora')`: se o perfil da sessão não está na lista, responde **403**.
- `alunoMatriculado`: o aluno só abre `/minhasTurmas/:id` se tiver uma matrícula nessa turma. Trocar o
  número na URL dá **403**.
- `podeGerenciarUsuario`: ao abrir, editar ou excluir um usuário, busca o usuário alvo pelo id. O admin
  passa sempre; o(a) professor(a) só passa se o alvo for **aluno**. Tentar mexer em um admin ou em outro(a)
  professor(a) (pela URL ou pela API) dá **403**. É o mesmo middleware no MVC e na API.

Além disso, os controllers aplicam regras de **dado** (não de acesso), mesmo que o formulário seja alterado
no navegador:

- o(a) responsável por uma turma precisa ter perfil `professora`, e só usuários com perfil `aluno` são matriculados;
- quando o(a) professor(a) cadastra ou edita um usuário, o servidor grava sempre `perfil: 'aluno'`;
- a lista de usuários do(a) professor(a) traz só os alunos.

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
controllers/            um controller por tabela + controllerAluno (área do aluno) + controllerHome (painel)
controllers/api/        controllers da API (Entrega 2), espelhando os da Entrega 1
middlewares/            log, sessão e permissões (middlewaresApi.js: token e permissões da API)
routers/route.js        rotas do MVC, com os middlewares de permissão
routers/api.js          rotas da API REST (Entrega 2)
docs/swagger.js         documentação da API (OpenAPI 3), exibida em /api-docs
views/                  telas Handlebars (layouts/, uma pasta por tabela e aluno/)
public/css/estilo.css   estilos próprios (complementam o Bootstrap)
public/js/menu.js       destaca o item do menu da página aberta e abre o menu no celular
public/img/             logo e ilustrações em SVG
tests/                  testes unitários (node:test); tests/api/ para a API
```

## Roteiro de demonstração

1. **Admin** (`admin@admin.com`): crie um(a) professor(a) e dois alunos. Na lista, a senha não aparece; no banco
   ela está como hash do bcrypt.
2. **Professor(a):** no menu aparece "Alunos", e a lista mostra só os alunos. Cadastre um aluno: o perfil já vem
   travado em "aluno". Depois digite na URL `/usuarioDelete/ID_DE_OUTRO_PROFESSOR` e veja o **403** do
   `podeGerenciarUsuario`.
3. Ainda como professor(a): crie 2 turmas, uma aula e 2 materiais (PDF e vídeo). Matricule o aluno 1 só na
   turma A e tente matriculá-lo de novo, para ver o aviso do índice único.
4. **Aluno 1:** em "Minhas turmas", ele vê só a turma A. Abra as aulas e um material.
5. Troque o número na URL para o id da turma B e veja o **403** do `alunoMatriculado`.
6. **Remarcação:** como professor(a), edite a aula da turma A e mude a data. Na lista de aulas aparece o
   aviso com "Sem resposta". Entre como o aluno 1: o aviso aparece no painel e na turma. Clique em "Confirmo"
   e volte como professor(a) para ver o nome dele em "Confirmaram".
7. **Exclusão de turma:** como professor(a), exclua a turma A. As matrículas dela somem, mas as aulas continuam
   na lista como **"Sem turma"**, com os materiais. Edite uma delas, escolha a turma B e salve: ela volta a ter turma.

**API (Entrega 2)**, em `http://localhost:8081/api-docs`:

8. **Sem token:** execute `GET /turmas` e veja o **401**.
9. **Login:** em `POST /login`, entre como admin, copie o `token`, clique em **Authorize** e cole. Repita o
   `GET /turmas`: agora vem **200** com a lista em JSON.
10. **N:N pela API:** crie uma matrícula com `POST /matriculas` (**201**) e veja o aluno em
    `GET /turmas/{id}/alunos`. Abra `/matriculaList` no navegador: a matrícula aparece, porque o MVC usa o mesmo banco.
11. **Permissão:** faça login como aluno, use o token dele em `DELETE /turmas/{id}` e veja o **403**.

12. Rode `npm test`.

## Limitações conhecidas

- O(a) professor(a) não edita a própria conta (só gerencia alunos). Para trocar a senha de um(a) professor(a),
  quem faz é o admin.
- A exclusão usa `GET` (por exemplo `/turmaDelete/5`), seguindo o molde da disciplina. Na API REST
  (Entrega 2), a exclusão usa o verbo `DELETE`.
- Se o admin excluir a própria conta ou mudar o próprio perfil, a sessão atual só se atualiza no próximo login.
- Se um(a) professor(a) mudar de perfil, as turmas que já eram dele(a) continuam ligadas a ele(a).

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

1. `POST /api/login` com `{ "email": "admin@admin.com", "senha": "<ADMIN_SENHA>" }`
2. A resposta traz `{ "token": "...", "usuario": { id, nome, email, perfil } }`. O token vale 2 horas.
3. Nas outras rotas, envie o cabeçalho `Authorization: Bearer <token>`.

O token é assinado com o `JWT_SECRET` do `.env` e guarda o id, o nome e o perfil do usuário. O middleware
`verificarToken` confere a assinatura em toda requisição. Não há sessão: cada requisição se identifica sozinha.

### Rotas

| Recurso | Rotas | Quem pode |
|---|---|---|
| Login | `POST /api/login` | público |
| Usuários | `GET /api/usuarios`, `POST /api/usuarios`, `GET/PUT/DELETE /api/usuarios/:id` | admin (todos); professora (só alunos) |
| Turmas | `GET /api/turmas`, `POST /api/turmas`, `GET/PUT/DELETE /api/turmas/:id` | admin, professora |
| Alunos da turma (N:N) | `GET /api/turmas/:id/alunos` | admin, professora |
| Aulas | `GET /api/aulas[?turma_id=]`, `POST /api/aulas`, `GET/PUT/DELETE /api/aulas/:id` | admin, professora |
| Materiais | `GET /api/materiais[?aula_id=]`, `POST /api/materiais`, `GET/PUT/DELETE /api/materiais/:id` | admin, professora |
| Matrículas | `GET /api/matriculas`, `POST /api/matriculas`, `GET/PUT/DELETE /api/matriculas/:id` | admin, professora |
| Minhas turmas | `GET /api/minhas-turmas` | aluno, admin |
| Turma do aluno | `GET /api/minhas-turmas/:id` (aulas e materiais) | aluno matriculado, admin |
| Responder aviso de remarcação | `POST /api/minhas-turmas/:id/resposta` com `{ aula_id, resposta: "confirmo" | "nao_posso" }` | aluno matriculado |
| Encerrar aviso de remarcação | `DELETE /api/aulas/:id/aviso` | admin, professora |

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

Exemplo: o(a) professor(a) cria uma aula com `POST /api/aulas`.

1. **Rota** (`routers/api.js`): `router.post('/aulas', gestao, apiAula.criar)`
2. **Middleware** `verificarToken`: lê o `Authorization: Bearer`, valida o JWT e guarda o usuário em `req.usuario` (sem token: 401)
3. **Middleware** `permitir('admin', 'professora')`: confere `req.usuario.perfil` (outro perfil: 403)
4. **Controller** `apiAula.criar`: pega só os campos permitidos do `req.body`
5. **Model → banco**: `Aula.create(...)` valida os dados e faz o INSERT
6. **Resposta**: `res.status(201).json(aula)`. Em vez de renderizar uma view, devolve JSON.

**MVC × API:** os dois usam os mesmos models e as mesmas regras. A diferença está na entrada (formulário e
sessão no MVC, JSON e token na API) e na saída (HTML renderizado no MVC, JSON com código de status na API).
