// Testes da regra de exclusão de turma: as aulas não são apagadas, ficam "Sem turma" (turma_id = null).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerAula = require('../controllers/controllerAula');
const controllerMaterial = require('../controllers/controllerMaterial');
const apiAula = require('../controllers/api/apiAula');
const { criarRes, criarResApi } = require('./helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

// Monta uma aula como se tivesse vindo do banco (raw: true), sem precisar de banco.
function aulaDoBanco(dados) {
    return db.Aula.build({ id: 5, titulo: 'Verb to be', data: '2026-12-10', turma_id: 3, data_anterior: '2026-12-08', confirmados: [10], recusados: [11], ...dados }, { isNewRecord: false, raw: true });
}

describe('Aula sem turma: aviso de remarcação', () => {

    // Mudou de turma: o aviso era para os alunos da turma antiga, então é apagado.
    test('vincular a aula a outra turma apaga o aviso', async () => {
        const aula = aulaDoBanco({ turma_id: null }); // aula "Sem turma" com aviso antigo
        aula.set({ turma_id: '4' });                 // o formulário manda o id como texto
        await db.Aula.runHooks('beforeUpdate', aula);
        assert.strictEqual(aula.data_anterior, null);
        assert.deepStrictEqual(aula.confirmados, []);
        assert.deepStrictEqual(aula.recusados, []);
    });

    // Mesma turma, só que em texto ("3" e 3): não conta como troca, o aviso continua.
    test('salvar com a mesma turma (em texto) não apaga o aviso', async () => {
        const aula = aulaDoBanco({});
        aula.set({ turma_id: '3', data: '2026-12-10' });
        await db.Aula.runHooks('beforeUpdate', aula);
        assert.strictEqual(aula.data_anterior, '2026-12-08');
        assert.deepStrictEqual(aula.confirmados, [10]);
    });

    // Na lista de aulas, o aviso de uma aula sem turma aparece com "Sem turma" e sem alunos.
    test('getList mostra o aviso da aula sem turma, sem alunos', async () => {
        mock.method(db.Aula, 'findAll', async (opcoes) => opcoes.where ? [{
            id: 5, titulo: 'Verb to be', data: '2026-12-10', data_anterior: '2026-12-08',
            confirmados: [10], recusados: [], turma: null
        }] : []);
        const res = criarRes();
        await controllerAula.getList({}, res);
        const aviso = res.dados.avisos[0];
        assert.strictEqual(aviso.turma, 'Sem turma');
        assert.deepStrictEqual([aviso.confirmaram, aviso.recusaram, aviso.pendentes], [[], [], []]);
    });
});

describe('Aula sem turma: telas do MVC', () => {

    // Criar sem turma: volta para o formulário com o erro e não grava.
    test('postCreate sem turma mostra erro e não grava', async () => {
        mock.method(db.Turma, 'findAll', async () => []);
        const create = mock.method(db.Aula, 'create', async () => ({}));
        const res = criarRes();
        await controllerAula.postCreate({ body: { titulo: 'X', data: '2026-12-10', turma_id: '' } }, res);
        assert.strictEqual(res.view, 'aula/aulaCreate');
        assert.strictEqual(res.dados.erro, 'Escolha uma turma para a aula.');
        assert.strictEqual(create.mock.callCount(), 0);
    });

    // Editar uma aula sem turma e não escolher turma: erro, não salva.
    test('postUpdate sem turma mostra erro e não salva', async () => {
        mock.method(db.Turma, 'findAll', async () => []);
        const findByPk = mock.method(db.Aula, 'findByPk', async () => ({}));
        const res = criarRes();
        await controllerAula.postUpdate({ body: { id: '5', titulo: 'X', data: '2026-12-10', turma_id: '' } }, res);
        assert.strictEqual(res.view, 'aula/aulaUpdate');
        assert.strictEqual(res.dados.erro, 'Escolha uma turma para a aula.');
        assert.strictEqual(findByPk.mock.callCount(), 0);
    });

    // No formulário de material, a aula sem turma aparece como "Sem turma - Aula".
    test('formulário de material mostra "Sem turma" no nome da aula', async () => {
        mock.method(db.Aula, 'findAll', async () => [{ id: 1, titulo: 'Verb to be', turma: null }]);
        const res = criarRes();
        await controllerMaterial.getCreate({}, res);
        assert.strictEqual(res.dados.aulas[0].nome, 'Sem turma - Verb to be');
    });
});

describe('Aula sem turma: API', () => {

    // POST sem turma_id: 400.
    test('POST /api/aulas sem turma_id responde 400', async () => {
        const res = criarResApi();
        await apiAula.criar({ body: { titulo: 'X', data: '2026-12-10' } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // PUT tirando a turma (null): 400. PUT sem mandar turma_id: segue normal.
    test('PUT /api/aulas/:id com turma_id null responde 400', async () => {
        const res = criarResApi();
        await apiAula.atualizar({ params: { id: 5 }, body: { turma_id: null } }, res);
        assert.strictEqual(res.statusCode, 400);

        const aula = { update: mock.fn(async () => {}) };
        mock.method(db.Aula, 'findByPk', async () => aula);
        const res200 = criarResApi();
        await apiAula.atualizar({ params: { id: 5 }, body: { titulo: 'Novo título' } }, res200);
        assert.strictEqual(res200.statusCode, 200);
        assert.deepStrictEqual(aula.update.mock.calls[0].arguments[0], { titulo: 'Novo título' });
    });
});
