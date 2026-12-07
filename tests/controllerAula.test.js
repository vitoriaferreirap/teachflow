// ETAPA 5 - Controller de Aula: CRUD. O banco é simulado com mock.method (veja controllerUsuario.test.js).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerAula = require('../controllers/controllerAula');
const { criarRes, registroFalso, registroEditavel } = require('./helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    // Toda tela de formulário busca as turmas: simulamos duas.
    mock.method(db.Turma, 'findAll', async () => [{ id: 1, nome: 'Básico' }, { id: 2, nome: 'Avançado' }]);
});
afterEach(() => mock.restoreAll());

describe('CRUD de aulas', () => {

    // O formulário de cadastro recebe a lista de turmas para o <select>.
    test('getCreate renderiza o formulário com as turmas', async () => {
        const res = criarRes();
        await controllerAula.getCreate({}, res);
        assert.strictEqual(res.view, 'aula/aulaCreate');
        assert.deepStrictEqual(res.dados.turmas.map(t => t.nome), ['Básico', 'Avançado']);
    });

    // O cadastro grava título, descrição, data e a FK turma_id, e volta para a lista.
    test('postCreate cria a aula e redireciona para a lista', async () => {
        const create = mock.method(db.Aula, 'create', async () => ({}));
        const res = criarRes();
        const body = { titulo: 'Present Simple', descricao: 'Verbos', data: '2026-12-06', turma_id: '1' };
        await controllerAula.postCreate({ body }, res);
        assert.deepStrictEqual(create.mock.calls[0].arguments[0], body);
        assert.strictEqual(res.redirecionou, '/aulaList');
    });

    // Se o banco der erro, o formulário volta com mensagem e com a turma escolhida ainda selecionada.
    test('postCreate com erro volta ao formulário com mensagem', async () => {
        mock.method(db.Aula, 'create', async () => { throw new Error('falhou'); });
        const res = criarRes();
        await controllerAula.postCreate({ body: { titulo: 'X', data: 'errada', turma_id: '2' } }, res);
        assert.strictEqual(res.view, 'aula/aulaCreate');
        assert.ok(res.dados.erro);
        assert.strictEqual(res.dados.turmas.find(t => t.selecionado).nome, 'Avançado');
    });

    // A listagem traz a turma de cada aula (include) e a data no formato brasileiro.
    test('getList busca as aulas com a turma e formata a data', async () => {
        // findAll é chamado duas vezes: a lista de aulas e os avisos (where com data_anterior). Avisos: nenhum.
        const findAll = mock.method(db.Aula, 'findAll', async (opcoes) => opcoes.where ? [] : [
            registroFalso({ id: 1, titulo: 'Present Simple', data: '2026-12-06', turma: { nome: 'Básico' } })
        ]);
        const res = criarRes();
        await controllerAula.getList({}, res);
        assert.strictEqual(findAll.mock.calls[0].arguments[0].include.as, 'turma');
        assert.strictEqual(res.dados.aulas[0].turma.nome, 'Básico');
        assert.strictEqual(res.dados.aulas[0].dataFormatada, '06/12/2026');
    });

    // A edição abre com a turma atual da aula já selecionada.
    test('getUpdate abre o formulário com a turma atual selecionada', async () => {
        mock.method(db.Aula, 'findByPk', async () => registroFalso({ id: 4, titulo: 'X', data: '2026-12-06', turma_id: 2 }));
        const res = criarRes();
        await controllerAula.getUpdate({ params: { id: 4 } }, res);
        assert.strictEqual(res.view, 'aula/aulaUpdate');
        assert.strictEqual(res.dados.turmas.find(t => t.selecionado).nome, 'Avançado');
    });

    // Se a aula não existir, volta para a lista.
    test('getUpdate com id inexistente volta para a lista', async () => {
        mock.method(db.Aula, 'findByPk', async () => null);
        const res = criarRes();
        await controllerAula.getUpdate({ params: { id: 999 } }, res);
        assert.strictEqual(res.redirecionou, '/aulaList');
    });

    // A edição atualiza só a aula do id enviado no formulário.
    // Busca a aula pelo id e altera pela instância (aula.update), para o hook da remarcação funcionar.
    test('postUpdate busca a aula pelo id e altera pela instância', async () => {
        const aula = registroEditavel({ id: 4, titulo: 'Present Simple', data: '2026-12-06', turma_id: 1 });
        const findByPk = mock.method(db.Aula, 'findByPk', async () => aula);
        const res = criarRes();
        await controllerAula.postUpdate({ body: { id: '4', titulo: 'Past Simple', descricao: '', data: '2026-12-10', turma_id: '1' } }, res);
        assert.strictEqual(findByPk.mock.calls[0].arguments[0], '4');
        assert.strictEqual(aula.titulo, 'Past Simple');
        assert.strictEqual(res.redirecionou, '/aulaList');
    });

    // A exclusão apaga a aula do id da URL e volta para a lista.
    test('getDelete apaga pelo id e volta para a lista', async () => {
        const destroy = mock.method(db.Aula, 'destroy', async () => 1);
        const res = criarRes();
        await controllerAula.getDelete({ params: { id: 4 } }, res);
        assert.deepStrictEqual(destroy.mock.calls[0].arguments[0], { where: { id: 4 } });
        assert.strictEqual(res.redirecionou, '/aulaList');
    });
});
