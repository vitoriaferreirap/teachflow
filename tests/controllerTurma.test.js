// ETAPA 4 - Controller de Turma: CRUD. O banco é simulado com mock.method (veja controllerUsuario.test.js).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerTurma = require('../controllers/controllerTurma');
const { criarRes, registroFalso } = require('./helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    // Toda tela de formulário busca as professoras: simulamos duas.
    mock.method(db.Usuario, 'findAll', async () => [{ id: 1, nome: 'Ana' }, { id: 2, nome: 'Carla' }]);
    // Por padrão, a conferência "é professora?" encontra a usuária (findOne devolve um registro).
    mock.method(db.Usuario, 'findOne', async () => ({ id: 2 }));
});
afterEach(() => mock.restoreAll());

describe('CRUD de turmas', () => {

    // O formulário de cadastro recebe a lista de professoras, buscando só quem tem perfil professora.
    test('getCreate renderiza o formulário com as professoras', async () => {
        const res = criarRes();
        await controllerTurma.getCreate({}, res);
        assert.strictEqual(res.view, 'turma/turmaCreate');
        assert.deepStrictEqual(res.dados.professoras.map(p => p.nome), ['Ana', 'Carla']);
        assert.deepStrictEqual(db.Usuario.findAll.mock.calls[0].arguments[0].where, { perfil: 'professora' });
    });

    // O cadastro grava nome, descrição e a FK professora_id, e volta para a lista.
    test('postCreate cria a turma e redireciona para a lista', async () => {
        const create = mock.method(db.Turma, 'create', async () => ({}));
        const res = criarRes();
        await controllerTurma.postCreate({ body: { nome: 'Básico', descricao: 'Manhã', professora_id: '2' } }, res);
        assert.deepStrictEqual(create.mock.calls[0].arguments[0], { nome: 'Básico', descricao: 'Manhã', professora_id: '2' });
        assert.strictEqual(res.redirecionou, '/turmaList');
    });

    // A conferência do perfil busca um usuário com aquele id E perfil professora.
    test('postCreate confere se a responsável tem perfil professora', async () => {
        mock.method(db.Turma, 'create', async () => ({}));
        await controllerTurma.postCreate({ body: { nome: 'Básico', professora_id: '2' } }, criarRes());
        assert.deepStrictEqual(db.Usuario.findOne.mock.calls[0].arguments[0].where, { id: '2', perfil: 'professora' });
    });

    // Se o id enviado não for de uma professora (ex.: formulário alterado no navegador), não grava.
    test('postCreate recusa responsável que não é professora', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null); // findOne não acha professora com esse id
        const create = mock.method(db.Turma, 'create', async () => ({}));
        const res = criarRes();
        await controllerTurma.postCreate({ body: { nome: 'Básico', professora_id: '99' } }, res);
        assert.strictEqual(create.mock.callCount(), 0);
        assert.strictEqual(res.view, 'turma/turmaCreate');
        assert.match(res.dados.erro, /perfil professor\(a\)/);
    });

    // A mesma conferência vale na edição.
    test('postUpdate recusa responsável que não é professora', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        const update = mock.method(db.Turma, 'update', async () => [1]);
        const res = criarRes();
        await controllerTurma.postUpdate({ body: { id: '5', nome: 'Básico', professora_id: '99' } }, res);
        assert.strictEqual(update.mock.callCount(), 0);
        assert.strictEqual(res.view, 'turma/turmaUpdate');
        assert.match(res.dados.erro, /perfil professor\(a\)/);
    });

    // Se o banco der erro no cadastro, o formulário volta com mensagem e mantém o que foi digitado.
    test('postCreate com erro volta ao formulário com mensagem', async () => {
        mock.method(db.Turma, 'create', async () => { throw new Error('falhou'); });
        const res = criarRes();
        await controllerTurma.postCreate({ body: { nome: 'Básico', professora_id: '2' } }, res);
        assert.strictEqual(res.view, 'turma/turmaCreate');
        assert.ok(res.dados.erro);
        assert.strictEqual(res.dados.turma.nome, 'Básico');
    });

    // A listagem traz cada turma junto com a professora (include) para mostrar o nome dela.
    test('getList busca as turmas com a professora (include)', async () => {
        const findAll = mock.method(db.Turma, 'findAll', async () => [registroFalso({ id: 1, nome: 'Básico', professora: { nome: 'Ana' } })]);
        const res = criarRes();
        await controllerTurma.getList({}, res);
        assert.strictEqual(findAll.mock.calls[0].arguments[0].include.as, 'professora');
        assert.strictEqual(res.view, 'turma/turmaList');
        assert.strictEqual(res.dados.turmas[0].professora.nome, 'Ana');
    });

    // A edição abre com a professora atual da turma já selecionada.
    test('getUpdate abre o formulário com a professora atual selecionada', async () => {
        mock.method(db.Turma, 'findByPk', async () => registroFalso({ id: 5, nome: 'Básico', professora_id: 2 }));
        const res = criarRes();
        await controllerTurma.getUpdate({ params: { id: 5 } }, res);
        assert.strictEqual(res.view, 'turma/turmaUpdate');
        assert.strictEqual(res.dados.professoras.find(p => p.selecionado).nome, 'Carla');
    });

    // Se a turma não existir, volta para a lista.
    test('getUpdate com id inexistente volta para a lista', async () => {
        mock.method(db.Turma, 'findByPk', async () => null);
        const res = criarRes();
        await controllerTurma.getUpdate({ params: { id: 999 } }, res);
        assert.strictEqual(res.redirecionou, '/turmaList');
    });

    // A edição atualiza só a turma do id enviado no formulário.
    test('postUpdate atualiza a turma pelo id', async () => {
        const update = mock.method(db.Turma, 'update', async () => [1]);
        const res = criarRes();
        await controllerTurma.postUpdate({ body: { id: '5', nome: 'Avançado', descricao: '', professora_id: '1' } }, res);
        assert.deepStrictEqual(update.mock.calls[0].arguments[1], { where: { id: '5' } });
        assert.strictEqual(update.mock.calls[0].arguments[0].nome, 'Avançado');
        assert.strictEqual(res.redirecionou, '/turmaList');
    });

    // A exclusão apaga a turma do id da URL e volta para a lista.
    test('getDelete apaga pelo id e volta para a lista', async () => {
        const destroy = mock.method(db.Turma, 'destroy', async () => 1);
        const res = criarRes();
        await controllerTurma.getDelete({ params: { id: 5 } }, res);
        assert.deepStrictEqual(destroy.mock.calls[0].arguments[0], { where: { id: 5 } });
        assert.strictEqual(res.redirecionou, '/turmaList');
    });
});
