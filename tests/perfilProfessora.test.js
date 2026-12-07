// Testes da divisão de perfis: a professora gerencia só ALUNOS (admin gerencia todos os usuários).
// Acesso: middleware podeGerenciarUsuario (o mesmo no MVC e na API).
// Dado: o controller grava sempre perfil "aluno" quando quem cadastra ou edita é a professora.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const middlewares = require('../middlewares/middlewares');
const controllerUsuario = require('../controllers/controllerUsuario');
const apiUsuario = require('../controllers/api/apiUsuario');
const { criarRes, criarResApi, registroEditavel } = require('./helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

const PROFESSORA_MVC = { perfil: 'professora', usuarioId: 2 };   // req.session no MVC
const PROFESSORA_API = { id: 2, perfil: 'professora' };          // req.usuario (token) na API

describe('Middleware podeGerenciarUsuario (MVC)', () => {

    // Admin: passa direto, nem consulta o banco.
    test('admin passa sem consultar o banco', async () => {
        const findByPk = mock.method(db.Usuario, 'findByPk', async () => ({ perfil: 'admin' }));
        const next = mock.fn();
        await middlewares.podeGerenciarUsuario({ session: { perfil: 'admin' }, params: { id: 7 }, body: {} }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
        assert.strictEqual(findByPk.mock.callCount(), 0);
    });

    // Professora mexendo em um aluno: passa.
    test('professora passa quando o alvo é aluno', async () => {
        mock.method(db.Usuario, 'findByPk', async () => ({ id: 7, perfil: 'aluno' }));
        const next = mock.fn();
        await middlewares.podeGerenciarUsuario({ session: PROFESSORA_MVC, params: { id: 7 }, body: {} }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Professora tentando excluir/editar outra professora ou um admin pela URL: 403 com a tela "Acesso negado".
    test('professora recebe 403 quando o alvo é professora ou admin', async () => {
        for (const perfilAlvo of ['professora', 'admin']) {
            mock.method(db.Usuario, 'findByPk', async () => ({ id: 9, perfil: perfilAlvo }));
            const res = criarRes();
            const next = mock.fn();
            await middlewares.podeGerenciarUsuario({ session: PROFESSORA_MVC, params: { id: 9 }, body: {} }, res, next);
            assert.strictEqual(res.statusCode, 403, 'alvo ' + perfilAlvo);
            assert.strictEqual(res.view, 'acessoNegado');
            assert.strictEqual(next.mock.callCount(), 0, 'o controller não pode ser chamado');
        }
    });

    // No POST /usuarioUpdate o id vem no corpo do formulário (req.body.id), não na URL.
    test('usa o id do formulário quando não há id na URL', async () => {
        const findByPk = mock.method(db.Usuario, 'findByPk', async () => ({ id: 9, perfil: 'professora' }));
        const res = criarRes();
        await middlewares.podeGerenciarUsuario({ session: PROFESSORA_MVC, params: {}, body: { id: '9' } }, res, mock.fn());
        assert.strictEqual(findByPk.mock.calls[0].arguments[0], '9');
        assert.strictEqual(res.statusCode, 403);
    });

    // Usuário inexistente: deixa o controller decidir (ele volta para a lista).
    test('alvo inexistente segue para o controller', async () => {
        mock.method(db.Usuario, 'findByPk', async () => null);
        const next = mock.fn();
        await middlewares.podeGerenciarUsuario({ session: PROFESSORA_MVC, params: { id: 999 }, body: {} }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });
});

describe('Middleware podeGerenciarUsuario (API)', () => {

    // Na API o mesmo middleware responde JSON (sabe que é API porque existe req.usuario).
    test('professora contra professora na API: 403 em JSON', async () => {
        mock.method(db.Usuario, 'findByPk', async () => ({ id: 9, perfil: 'professora' }));
        const res = criarResApi();
        const next = mock.fn();
        await middlewares.podeGerenciarUsuario({ usuario: PROFESSORA_API, params: { id: 9 }, body: {} }, res, next);
        assert.strictEqual(res.statusCode, 403);
        assert.ok(res.corpo.erro);
        assert.strictEqual(next.mock.callCount(), 0);
    });

    // Professora contra aluno na API: passa.
    test('professora contra aluno na API: passa', async () => {
        mock.method(db.Usuario, 'findByPk', async () => ({ id: 7, perfil: 'aluno' }));
        const next = mock.fn();
        await middlewares.podeGerenciarUsuario({ usuario: PROFESSORA_API, params: { id: 7 }, body: {} }, criarResApi(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Id que não é número: 400 na API.
    test('id inválido na API: 400', async () => {
        mock.method(db.Usuario, 'findByPk', async () => { throw new Error('invalid input syntax'); });
        const res = criarResApi();
        await middlewares.podeGerenciarUsuario({ usuario: PROFESSORA_API, params: { id: 'abc' }, body: {} }, res, mock.fn());
        assert.strictEqual(res.statusCode, 400);
    });
});

describe('Regras de dado da professora (controllers)', () => {

    // MVC: a lista da professora traz só alunos.
    test('getList da professora filtra perfil aluno', async () => {
        const findAll = mock.method(db.Usuario, 'findAll', async () => []);
        await controllerUsuario.getList({ session: PROFESSORA_MVC }, criarRes());
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].where, { perfil: 'aluno' });
    });

    // MVC: mesmo enviando "admin" no formulário, a professora cadastra um aluno.
    test('postCreate da professora grava perfil aluno', async () => {
        const create = mock.method(db.Usuario, 'create', async () => ({}));
        await controllerUsuario.postCreate({ session: PROFESSORA_MVC, body: { nome: 'X', email: 'x@x.com', senha: 'abc', perfil: 'admin' } }, criarRes());
        assert.strictEqual(create.mock.calls[0].arguments[0].perfil, 'aluno');
    });

    // MVC: a professora não consegue promover um aluno a professora na edição.
    test('postUpdate da professora mantém perfil aluno', async () => {
        const update = mock.method(db.Usuario, 'update', async () => [1]);
        await controllerUsuario.postUpdate({ session: PROFESSORA_MVC, body: { id: 7, nome: 'X', email: 'x@x.com', senha: '', perfil: 'professora' } }, criarRes());
        assert.strictEqual(update.mock.calls[0].arguments[0].perfil, 'aluno');
    });

    // API: lista filtrada, cadastro e edição sempre com perfil aluno.
    test('API da professora: lista só alunos e grava perfil aluno', async () => {
        const findAll = mock.method(db.Usuario, 'findAll', async () => []);
        await apiUsuario.listar({ usuario: PROFESSORA_API }, criarResApi());
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].where, { perfil: 'aluno' });

        const create = mock.method(db.Usuario, 'create', async (d) => registroEditavel({ id: 8, ...d }));
        const resCriar = criarResApi();
        await apiUsuario.criar({ usuario: PROFESSORA_API, body: { nome: 'X', email: 'x@x.com', senha: 'abc', perfil: 'admin' } }, resCriar);
        assert.strictEqual(create.mock.calls[0].arguments[0].perfil, 'aluno');
        assert.strictEqual(resCriar.statusCode, 201);

        const aluno = registroEditavel({ id: 7, nome: 'X', perfil: 'aluno' });
        mock.method(db.Usuario, 'findByPk', async () => aluno);
        await apiUsuario.atualizar({ usuario: PROFESSORA_API, params: { id: 7 }, body: { perfil: 'admin' } }, criarResApi());
        assert.strictEqual(aluno.perfil, 'aluno');
    });

    // O admin continua escolhendo o perfil.
    test('admin continua escolhendo o perfil', async () => {
        const create = mock.method(db.Usuario, 'create', async () => ({}));
        await controllerUsuario.postCreate({ session: { perfil: 'admin' }, body: { nome: 'X', email: 'x@x.com', senha: 'abc', perfil: 'professora' } }, criarRes());
        assert.strictEqual(create.mock.calls[0].arguments[0].perfil, 'professora');
    });
});
