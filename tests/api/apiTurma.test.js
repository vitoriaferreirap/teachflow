// ENTREGA 2 - API de Turmas (inclui GET /api/turmas/:id/alunos, que usa o N:N).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../../config/db_sequelize');
const apiTurma = require('../../controllers/api/apiTurma');
const { criarResApi, registroEditavel } = require('../helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    mock.method(db.Usuario, 'findOne', async () => ({ id: 2 })); // por padrão, "é professora" = sim
});
afterEach(() => mock.restoreAll());

describe('API /api/turmas', () => {

    // GET: lista as turmas com a professora (include).
    test('listar traz a professora (include)', async () => {
        const findAll = mock.method(db.Turma, 'findAll', async () => []);
        await apiTurma.listar({}, criarResApi());
        assert.strictEqual(findAll.mock.calls[0].arguments[0].include.as, 'professora');
    });

    // POST: 201 quando a professora_id é de uma professora.
    test('criar responde 201', async () => {
        mock.method(db.Turma, 'create', async (d) => ({ id: 1, ...d }));
        const res = criarResApi();
        await apiTurma.criar({ body: { nome: 'Básico', professora_id: 2 } }, res);
        assert.strictEqual(res.statusCode, 201);
        assert.deepStrictEqual(db.Usuario.findOne.mock.calls[0].arguments[0].where, { id: 2, perfil: 'professora' });
    });

    // POST com professora_id de quem não é professora: 400 e não grava.
    test('criar com quem não é professora responde 400', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        const create = mock.method(db.Turma, 'create', async () => ({}));
        const res = criarResApi();
        await apiTurma.criar({ body: { nome: 'Básico', professora_id: 9 } }, res);
        assert.strictEqual(res.statusCode, 400);
        assert.strictEqual(create.mock.callCount(), 0);
    });

    // PUT sem trocar a professora: nem consulta o perfil.
    test('atualizar sem professora_id não confere perfil', async () => {
        mock.method(db.Turma, 'findByPk', async () => registroEditavel({ id: 1, nome: 'A', professora_id: 2 }));
        const res = criarResApi();
        await apiTurma.atualizar({ params: { id: 1 }, body: { descricao: 'tarde' } }, res);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.corpo.descricao, 'tarde');
        assert.strictEqual(db.Usuario.findOne.mock.callCount(), 0);
    });

    // PUT trocando para quem não é professora: 400.
    test('atualizar trocando para quem não é professora responde 400', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        mock.method(db.Turma, 'findByPk', async () => registroEditavel({ id: 1, professora_id: 2 }));
        const res = criarResApi();
        await apiTurma.atualizar({ params: { id: 1 }, body: { professora_id: 9 } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // GET /api/turmas/:id/alunos: usa o N:N (include 'alunos', sem colunas da intermediária).
    test('listarAlunos usa o N:N e devolve os alunos', async () => {
        const findByPk = mock.method(db.Turma, 'findByPk', async () => ({ alunos: [{ id: 3, nome: 'Bia' }] }));
        const res = criarResApi();
        await apiTurma.listarAlunos({ params: { id: 1 } }, res);
        const include = findByPk.mock.calls[0].arguments[1].include;
        assert.strictEqual(include.as, 'alunos');
        assert.deepStrictEqual(include.through, { attributes: [] });
        assert.deepStrictEqual(res.corpo, [{ id: 3, nome: 'Bia' }]);
    });

    // DELETE inexistente: 404.
    test('excluir inexistente responde 404', async () => {
        mock.method(db.Turma, 'destroy', async () => 0);
        const res = criarResApi();
        await apiTurma.excluir({ params: { id: 999 } }, res);
        assert.strictEqual(res.statusCode, 404);
    });
});
