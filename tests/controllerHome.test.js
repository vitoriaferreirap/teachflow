// Testes do controllerHome (painel da Home). O banco é simulado com mock.method.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerHome = require('../controllers/controllerHome');
const { criarRes } = require('./helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

describe('controllerHome', () => {

    // Admin/professora: conta turmas, alunos, aulas e materiais do sistema inteiro.
    test('getHome (professora) mostra os números do sistema', async () => {
        mock.method(db.Turma, 'count', async () => 3);
        mock.method(db.Usuario, 'count', async () => 12);
        mock.method(db.Aula, 'count', async () => 20);
        mock.method(db.Material, 'count', async () => 41);
        mock.method(db.Aula, 'findAll', async () => []);
        const res = criarRes();
        await controllerHome.getHome({ session: { perfil: 'professora', usuarioId: 2 } }, res);

        assert.strictEqual(res.view, 'home');
        assert.deepStrictEqual(res.dados.numeros.map(n => n.valor), [3, 12, 20, 41]);
        // Alunos: conta só quem tem perfil aluno
        assert.deepStrictEqual(db.Usuario.count.mock.calls[0].arguments[0].where, { perfil: 'aluno' });
    });

    // Próximas aulas: só de hoje em diante, em ordem de data, no máximo 5, com a folhinha (dia/mês).
    test('getHome busca as próximas aulas e separa dia e mês', async () => {
        for (const model of [db.Turma, db.Usuario, db.Aula, db.Material]) mock.method(model, 'count', async () => 0);
        const findAll = mock.method(db.Aula, 'findAll', async () => [
            { data: '2026-12-08', toJSON: () => ({ id: 1, titulo: 'Verb to be', data: '2026-12-08' }) }
        ]);
        const res = criarRes();
        await controllerHome.getHome({ session: { perfil: 'admin', usuarioId: 1 } }, res);

        const opcoes = findAll.mock.calls[0].arguments[0];
        assert.deepStrictEqual(opcoes.order, [['data', 'ASC']]);
        assert.strictEqual(opcoes.limit, 5);
        assert.ok(opcoes.where.data, 'filtra pela data (>= hoje)');
        assert.strictEqual(res.dados.proximasAulas[0].dia, '08');
        assert.strictEqual(res.dados.proximasAulas[0].mes, 'dez');
    });

    // Aluno: os números e as aulas são só das turmas em que ele está matriculado.
    test('getHome (aluno) usa só as turmas das matrículas dele', async () => {
        mock.method(db.Matricula, 'findAll', async () => [{ turma_id: 4 }, { turma_id: 7 }]);
        mock.method(db.Aula, 'count', async () => 6);
        mock.method(db.Material, 'count', async () => 9);
        const findAll = mock.method(db.Aula, 'findAll', async () => []);
        const res = criarRes();
        await controllerHome.getHome({ session: { perfil: 'aluno', usuarioId: 10 } }, res);

        assert.deepStrictEqual(db.Matricula.findAll.mock.calls[0].arguments[0].where, { aluno_id: 10 });
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].where.turma_id, [4, 7]);
        assert.deepStrictEqual(res.dados.numeros.map(n => n.valor), [2, 6, 9]);
    });

    // Se o banco falhar, a Home abre mesmo assim, com um aviso.
    test('getHome com erro no banco mostra a Home com aviso', async () => {
        mock.method(db.Turma, 'count', async () => { throw new Error('banco fora do ar'); });
        const res = criarRes();
        await controllerHome.getHome({ session: { perfil: 'admin', usuarioId: 1 } }, res);
        assert.strictEqual(res.view, 'home');
        assert.ok(res.dados.erro);
    });
});
