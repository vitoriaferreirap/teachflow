// ENTREGA 2 - API de Matrículas (tabela intermediária do N:N) e da Área do aluno.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../../config/db_sequelize');
const apiMatricula = require('../../controllers/api/apiMatricula');
const apiAluno = require('../../controllers/api/apiAluno');
const { criarResApi, registroEditavel } = require('../helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    mock.method(db.Usuario, 'findOne', async () => ({ id: 10 })); // por padrão, "é aluno" = sim
});
afterEach(() => mock.restoreAll());

describe('API /api/matriculas', () => {

    // POST: 201 quando o aluno_id é de um aluno.
    test('criar responde 201', async () => {
        mock.method(db.Matricula, 'create', async (d) => ({ id: 1, ...d }));
        const res = criarResApi();
        await apiMatricula.criar({ body: { aluno_id: 10, turma_id: 1 } }, res);
        assert.strictEqual(res.statusCode, 201);
        assert.deepStrictEqual(db.Usuario.findOne.mock.calls[0].arguments[0].where, { id: 10, perfil: 'aluno' });
    });

    // POST com quem não é aluno: 400.
    test('criar com quem não é aluno responde 400', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        const res = criarResApi();
        await apiMatricula.criar({ body: { aluno_id: 2, turma_id: 1 } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // POST repetida: o índice único gera 409.
    test('matrícula repetida responde 409', async () => {
        mock.method(db.Matricula, 'create', async () => { throw { name: 'SequelizeUniqueConstraintError', errors: [{ message: 'must be unique' }] }; });
        const res = criarResApi();
        await apiMatricula.criar({ body: { aluno_id: 10, turma_id: 1 } }, res);
        assert.strictEqual(res.statusCode, 409);
    });

    // GET: traz aluno e turma (include com dois models).
    test('listar traz aluno e turma', async () => {
        const findAll = mock.method(db.Matricula, 'findAll', async () => []);
        await apiMatricula.listar({}, criarResApi());
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].include.map(i => i.as), ['aluno', 'turma']);
    });

    // PUT trocando só a turma: não precisa conferir o perfil.
    test('atualizar trocando a turma responde 200', async () => {
        mock.method(db.Matricula, 'findByPk', async () => registroEditavel({ id: 1, aluno_id: 10, turma_id: 1 }));
        const res = criarResApi();
        await apiMatricula.atualizar({ params: { id: 1 }, body: { turma_id: 2 } }, res);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.corpo.turma_id, 2);
        assert.strictEqual(db.Usuario.findOne.mock.callCount(), 0);
    });
});

describe('API /api/minhas-turmas', () => {

    // Aluno: busca pelo id DO TOKEN com o N:N (turmasMatriculadas).
    test('aluno recebe só as turmas dele (N:N, id do token)', async () => {
        const findByPk = mock.method(db.Usuario, 'findByPk', async () => ({ turmasMatriculadas: [{ id: 1, nome: 'Básico' }] }));
        const res = criarResApi();
        await apiAluno.minhasTurmas({ usuario: { id: 10, perfil: 'aluno' } }, res);
        assert.strictEqual(findByPk.mock.calls[0].arguments[0], 10);
        assert.strictEqual(findByPk.mock.calls[0].arguments[1].include.as, 'turmasMatriculadas');
        assert.deepStrictEqual(res.corpo, [{ id: 1, nome: 'Básico' }]);
    });

    // Admin: recebe todas as turmas.
    test('admin recebe todas as turmas', async () => {
        const findAll = mock.method(db.Turma, 'findAll', async () => [{ id: 1 }, { id: 2 }]);
        const res = criarResApi();
        await apiAluno.minhasTurmas({ usuario: { id: 1, perfil: 'admin' } }, res);
        assert.strictEqual(findAll.mock.callCount(), 1);
        assert.strictEqual(res.corpo.length, 2);
    });

    // Turma com aulas e materiais (include aninhado); inexistente -> 404.
    test('turma traz aulas e materiais; inexistente responde 404', async () => {
        const findByPk = mock.method(db.Turma, 'findByPk', async () => ({ id: 1, aulas: [] }));
        await apiAluno.turma({ params: { id: 1 } }, criarResApi());
        const include = findByPk.mock.calls[0].arguments[1].include;
        assert.strictEqual(include[1].as, 'aulas');
        assert.strictEqual(include[1].include.as, 'materiais');

        db.Turma.findByPk.mock.mockImplementation(async () => null);
        const res = criarResApi();
        await apiAluno.turma({ params: { id: 999 } }, res);
        assert.strictEqual(res.statusCode, 404);
    });
});
