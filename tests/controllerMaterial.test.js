// ETAPA 6 - Controller de Material: CRUD. O banco é simulado com mock.method (veja controllerUsuario.test.js).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerMaterial = require('../controllers/controllerMaterial');
const { criarRes, registroFalso } = require('./helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    // Toda tela de formulário busca as aulas (com a turma): simulamos duas.
    mock.method(db.Aula, 'findAll', async () => [
        { id: 1, titulo: 'Present Simple', turma: { nome: 'Básico' } },
        { id: 2, titulo: 'Past Simple', turma: { nome: 'Avançado' } }
    ]);
});
afterEach(() => mock.restoreAll());

describe('CRUD de materiais', () => {

    // O formulário recebe as aulas no formato "Turma - Aula" e os dois tipos.
    test('getCreate renderiza o formulário com aulas e tipos', async () => {
        const res = criarRes();
        await controllerMaterial.getCreate({}, res);
        assert.strictEqual(res.view, 'material/materialCreate');
        assert.deepStrictEqual(res.dados.aulas.map(a => a.nome), ['Básico - Present Simple', 'Avançado - Past Simple']);
        assert.deepStrictEqual(res.dados.tipos.map(t => t.valor), ['pdf', 'video']);
    });

    // O cadastro grava título, tipo, url e a FK aula_id, e volta para a lista.
    test('postCreate cria o material e redireciona para a lista', async () => {
        const create = mock.method(db.Material, 'create', async () => ({}));
        const res = criarRes();
        const body = { titulo: 'Verbos', tipo: 'pdf', url: 'https://exemplo.com/v.pdf', aula_id: '1' };
        await controllerMaterial.postCreate({ body }, res);
        assert.deepStrictEqual(create.mock.calls[0].arguments[0], body);
        assert.strictEqual(res.redirecionou, '/materialList');
    });

    // Se a validação falhar (ex.: URL inválida), o formulário volta com mensagem, mantendo aula e tipo escolhidos.
    test('postCreate com erro volta ao formulário com mensagem', async () => {
        mock.method(db.Material, 'create', async () => { throw new Error('url inválida'); });
        const res = criarRes();
        await controllerMaterial.postCreate({ body: { titulo: 'X', tipo: 'video', url: 'abc', aula_id: '2' } }, res);
        assert.strictEqual(res.view, 'material/materialCreate');
        assert.ok(res.dados.erro);
        assert.strictEqual(res.dados.aulas.find(a => a.selecionado).id, 2);
        assert.strictEqual(res.dados.tipos.find(t => t.selecionado).valor, 'video');
    });

    // A listagem usa include aninhado: material -> aula -> turma.
    test('getList busca os materiais com a aula e a turma (include aninhado)', async () => {
        const findAll = mock.method(db.Material, 'findAll', async () => [
            registroFalso({ id: 1, titulo: 'Verbos', aula: { titulo: 'Present Simple', turma: { nome: 'Básico' } } })
        ]);
        const res = criarRes();
        await controllerMaterial.getList({}, res);
        const include = findAll.mock.calls[0].arguments[0].include;
        assert.strictEqual(include.as, 'aula');
        assert.strictEqual(include.include.as, 'turma');
        assert.strictEqual(res.dados.materiais[0].aula.turma.nome, 'Básico');
    });

    // A edição abre com a aula e o tipo atuais já selecionados.
    test('getUpdate abre o formulário com aula e tipo atuais selecionados', async () => {
        mock.method(db.Material, 'findByPk', async () => registroFalso({ id: 9, titulo: 'X', tipo: 'video', url: 'https://a.com', aula_id: 2 }));
        const res = criarRes();
        await controllerMaterial.getUpdate({ params: { id: 9 } }, res);
        assert.strictEqual(res.view, 'material/materialUpdate');
        assert.strictEqual(res.dados.aulas.find(a => a.selecionado).id, 2);
        assert.strictEqual(res.dados.tipos.find(t => t.selecionado).valor, 'video');
    });

    // Se o material não existir, volta para a lista.
    test('getUpdate com id inexistente volta para a lista', async () => {
        mock.method(db.Material, 'findByPk', async () => null);
        const res = criarRes();
        await controllerMaterial.getUpdate({ params: { id: 999 } }, res);
        assert.strictEqual(res.redirecionou, '/materialList');
    });

    // A edição atualiza só o material do id enviado no formulário.
    test('postUpdate atualiza o material pelo id', async () => {
        const update = mock.method(db.Material, 'update', async () => [1]);
        const res = criarRes();
        await controllerMaterial.postUpdate({ body: { id: '9', titulo: 'Novo', tipo: 'pdf', url: 'https://a.com', aula_id: '1' } }, res);
        assert.deepStrictEqual(update.mock.calls[0].arguments[1], { where: { id: '9' } });
        assert.strictEqual(update.mock.calls[0].arguments[0].titulo, 'Novo');
        assert.strictEqual(res.redirecionou, '/materialList');
    });

    // A exclusão apaga o material do id da URL e volta para a lista.
    test('getDelete apaga pelo id e volta para a lista', async () => {
        const destroy = mock.method(db.Material, 'destroy', async () => 1);
        const res = criarRes();
        await controllerMaterial.getDelete({ params: { id: 9 } }, res);
        assert.deepStrictEqual(destroy.mock.calls[0].arguments[0], { where: { id: 9 } });
        assert.strictEqual(res.redirecionou, '/materialList');
    });
});
