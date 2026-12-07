// Testes do aviso de remarcação de aula (MVC e API).
// O aviso não é uma tabela: fica na própria aula (data_anterior, confirmados, recusados).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerAula = require('../controllers/controllerAula');
const controllerAluno = require('../controllers/controllerAluno');
const controllerHome = require('../controllers/controllerHome');
const apiAula = require('../controllers/api/apiAula');
const apiAluno = require('../controllers/api/apiAluno');
const { criarRes, criarResApi, registroFalso, registroEditavel } = require('./helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

// Monta uma aula como se tivesse vindo do banco (raw: true), sem precisar de banco.
function aulaDoBanco(dados) {
    return db.Aula.build({ id: 5, titulo: 'Verb to be', turma_id: 3, data_anterior: null, confirmados: [], recusados: [], ...dados }, { isNewRecord: false, raw: true });
}

describe('Model Aula: hook de remarcação', () => {

    // Mudou a data: guarda a data antiga e zera as respostas.
    test('mudar a data cria o aviso e zera as respostas', async () => {
        const aula = aulaDoBanco({ data: '2026-12-08', confirmados: [10], recusados: [11] });
        aula.set({ data: '2026-12-10' });
        await db.Aula.runHooks('beforeUpdate', aula); // roda o hook como o aula.update() faria
        assert.strictEqual(aula.data_anterior, '2026-12-08');
        assert.deepStrictEqual(aula.confirmados, []);
        assert.deepStrictEqual(aula.recusados, []);
    });

    // Mudou só o título: nada de aviso.
    test('mudar outro campo não cria aviso', async () => {
        const aula = aulaDoBanco({ data: '2026-12-08' });
        aula.set({ titulo: 'Verb to be (revisão)', data: '2026-12-08' });
        await db.Aula.runHooks('beforeUpdate', aula);
        assert.strictEqual(aula.data_anterior, null);
    });

    // responderAviso: a resposta nova substitui a antiga.
    test('responderAviso coloca o aluno só na lista certa', async () => {
        const aula = aulaDoBanco({ data: '2026-12-10', data_anterior: '2026-12-08', confirmados: [10], recusados: [] });
        const update = mock.method(aula, 'update', async (valores) => Object.assign(aula, valores));
        await aula.responderAviso(10, false); // o aluno 10 tinha confirmado e mudou para "não posso"
        assert.deepStrictEqual(update.mock.calls[0].arguments[0], { confirmados: [], recusados: [10] });
    });
});

describe('MVC: avisos na lista de aulas e na área do aluno', () => {

    // A lista de aulas separa os alunos da turma em confirmaram / não podem / sem resposta.
    test('getList monta os avisos com as respostas dos alunos', async () => {
        mock.method(db.Aula, 'findAll', async (opcoes) => opcoes.where ? [{
            id: 5, titulo: 'Verb to be', data: '2026-12-10', data_anterior: '2026-12-08',
            confirmados: [10], recusados: [11],
            turma: { nome: 'Básico', alunos: [{ id: 10, nome: 'Bia' }, { id: 11, nome: 'Caio' }, { id: 12, nome: 'Duda' }] }
        }] : []);
        const res = criarRes();
        await controllerAula.getList({}, res);
        const aviso = res.dados.avisos[0];
        assert.strictEqual(aviso.de, '08/12/2026');
        assert.strictEqual(aviso.para, '10/12/2026');
        assert.deepStrictEqual(aviso.confirmaram, ['Bia']);
        assert.deepStrictEqual(aviso.recusaram, ['Caio']);
        assert.deepStrictEqual(aviso.pendentes, ['Duda']);
    });

    // Encerrar o aviso limpa os 3 campos e volta para a lista.
    test('postEncerrarAviso limpa os campos do aviso', async () => {
        const update = mock.method(db.Aula, 'update', async () => [1]);
        const res = criarRes();
        await controllerAula.postEncerrarAviso({ params: { id: 5 } }, res);
        assert.deepStrictEqual(update.mock.calls[0].arguments[0], { data_anterior: null, confirmados: [], recusados: [] });
        assert.deepStrictEqual(update.mock.calls[0].arguments[1], { where: { id: 5 } });
        assert.strictEqual(res.redirecionou, '/aulaList');
    });

    // Na página da turma, a aula remarcada traz o aviso com a resposta deste aluno.
    test('getTurma mostra o aviso e a resposta do aluno', async () => {
        mock.method(db.Turma, 'findByPk', async () => registroFalso({
            id: 3, nome: 'Básico', professora: { nome: 'Ana' },
            aulas: [{ id: 5, titulo: 'Verb to be', data: '2026-12-10', data_anterior: '2026-12-08', confirmados: [10], recusados: [], materiais: [] }]
        }));
        const res = criarRes();
        await controllerAluno.getTurma({ params: { id: '3' }, session: { usuarioId: 10, perfil: 'aluno' } }, res);
        assert.deepStrictEqual(res.dados.turma.aulas[0].aviso, { de: '08/12/2026', confirmou: true, recusou: false });
        assert.strictEqual(res.dados.podeResponder, true);
    });

    // O aluno responde "confirmo": usa o método do model e volta para a turma.
    test('postResposta registra a resposta do aluno', async () => {
        const aula = { data_anterior: '2026-12-08', responderAviso: mock.fn(async () => {}) };
        const findOne = mock.method(db.Aula, 'findOne', async () => aula);
        const res = criarRes();
        await controllerAluno.postResposta({ params: { id: '3' }, body: { aula_id: '5', resposta: 'confirmo' }, session: { usuarioId: 10 } }, res);
        // A aula precisa ser da turma da URL
        assert.deepStrictEqual(findOne.mock.calls[0].arguments[0].where, { id: '5', turma_id: '3' });
        assert.deepStrictEqual(aula.responderAviso.mock.calls[0].arguments, [10, true]);
        assert.strictEqual(res.redirecionou, '/minhasTurmas/3');
    });

    // Aula sem aviso: não registra nada.
    test('postResposta em aula sem aviso não faz nada', async () => {
        const aula = { data_anterior: null, responderAviso: mock.fn(async () => {}) };
        mock.method(db.Aula, 'findOne', async () => aula);
        await controllerAluno.postResposta({ params: { id: '3' }, body: { aula_id: '5', resposta: 'confirmo' }, session: { usuarioId: 10 } }, criarRes());
        assert.strictEqual(aula.responderAviso.mock.callCount(), 0);
    });

    // A Home do aluno lista só os avisos que ele ainda não respondeu.
    test('Home do aluno mostra só avisos sem resposta', async () => {
        mock.method(db.Matricula, 'findAll', async () => [{ turma_id: 3 }]);
        mock.method(db.Aula, 'count', async () => 0);
        mock.method(db.Material, 'count', async () => 0);
        mock.method(db.Aula, 'findAll', async (opcoes) => opcoes.where.data_anterior ? [
            { titulo: 'Respondida', data: '2026-12-10', data_anterior: '2026-12-08', confirmados: [10], recusados: [], turma: registroFalso({ id: 3, nome: 'Básico' }) },
            { titulo: 'Pendente', data: '2026-12-12', data_anterior: '2026-12-09', confirmados: [], recusados: [], turma: registroFalso({ id: 3, nome: 'Básico' }) }
        ] : []);
        const res = criarRes();
        await controllerHome.getHome({ session: { perfil: 'aluno', usuarioId: 10 } }, res);
        assert.strictEqual(res.dados.avisos.length, 1);
        assert.strictEqual(res.dados.avisos[0].titulo, 'Pendente');
        assert.strictEqual(res.dados.avisos[0].de, '09/12/2026');
    });
});

describe('API: avisos de remarcação', () => {

    // Resposta diferente de "confirmo" / "nao_posso": 400.
    test('POST /minhas-turmas/:id/resposta com resposta inválida responde 400', async () => {
        const res = criarResApi();
        await apiAluno.responder({ params: { id: 3 }, body: { aula_id: 5, resposta: 'talvez' }, usuario: { id: 10 } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // Aula que não é da turma: 404. Aula sem aviso: 400.
    test('responder: aula de outra turma 404, aula sem aviso 400', async () => {
        mock.method(db.Aula, 'findOne', async () => null);
        const res404 = criarResApi();
        await apiAluno.responder({ params: { id: 3 }, body: { aula_id: 99, resposta: 'confirmo' }, usuario: { id: 10 } }, res404);
        assert.strictEqual(res404.statusCode, 404);

        db.Aula.findOne.mock.mockImplementation(async () => ({ id: 5, data_anterior: null }));
        const res400 = criarResApi();
        await apiAluno.responder({ params: { id: 3 }, body: { aula_id: 5, resposta: 'confirmo' }, usuario: { id: 10 } }, res400);
        assert.strictEqual(res400.statusCode, 400);
    });

    // Resposta válida: usa o id do aluno que está no token.
    test('responder registra a resposta com o id do token', async () => {
        const aula = { id: 5, data_anterior: '2026-12-08', confirmados: [10], recusados: [], responderAviso: mock.fn(async () => {}) };
        mock.method(db.Aula, 'findOne', async () => aula);
        const res = criarResApi();
        await apiAluno.responder({ params: { id: 3 }, body: { aula_id: 5, resposta: 'nao_posso' }, usuario: { id: 10 } }, res);
        assert.deepStrictEqual(aula.responderAviso.mock.calls[0].arguments, [10, false]);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.corpo.resposta, 'nao_posso');
    });

    // DELETE /aulas/:id/aviso: 204 e limpa os campos; aula inexistente: 404.
    test('DELETE /aulas/:id/aviso encerra o aviso (204) ou 404', async () => {
        const aula = registroEditavel({ id: 5, data: '2026-12-10', data_anterior: '2026-12-08', confirmados: [10], recusados: [] });
        mock.method(db.Aula, 'findByPk', async () => aula);
        const res = criarResApi();
        await apiAula.encerrarAviso({ params: { id: 5 } }, res);
        assert.strictEqual(res.statusCode, 204);
        assert.strictEqual(aula.data_anterior, null);
        assert.deepStrictEqual(aula.confirmados, []);

        db.Aula.findByPk.mock.mockImplementation(async () => null);
        const res404 = criarResApi();
        await apiAula.encerrarAviso({ params: { id: 999 } }, res404);
        assert.strictEqual(res404.statusCode, 404);
    });
});
