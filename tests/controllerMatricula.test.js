// ETAPA 7 - Controller de Matrícula: CRUD da tabela intermediária. O banco é simulado com mock.method.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerMatricula = require('../controllers/controllerMatricula');
const { criarRes, registroFalso } = require('./helpers');

beforeEach(() => {
    mock.method(console, 'log', () => {});
    // Os formulários buscam alunos e turmas: simulamos dois de cada.
    mock.method(db.Usuario, 'findAll', async () => [{ id: 10, nome: 'Bia' }, { id: 11, nome: 'Caio' }]);
    mock.method(db.Turma, 'findAll', async () => [{ id: 1, nome: 'Básico' }, { id: 2, nome: 'Avançado' }]);
    // Por padrão, a conferência "é aluno?" encontra o usuário (findOne devolve um registro).
    mock.method(db.Usuario, 'findOne', async () => ({ id: 10 }));
});
afterEach(() => mock.restoreAll());

describe('CRUD de matrículas', () => {

    // O formulário recebe os alunos (só perfil aluno) e as turmas.
    test('getCreate renderiza o formulário com alunos e turmas', async () => {
        const res = criarRes();
        await controllerMatricula.getCreate({}, res);
        assert.strictEqual(res.view, 'matricula/matriculaCreate');
        assert.deepStrictEqual(res.dados.alunos.map(a => a.nome), ['Bia', 'Caio']);
        assert.deepStrictEqual(res.dados.turmas.map(t => t.nome), ['Básico', 'Avançado']);
        assert.deepStrictEqual(db.Usuario.findAll.mock.calls[0].arguments[0].where, { perfil: 'aluno' });
    });

    // Matricular grava o par aluno_id + turma_id na tabela intermediária.
    test('postCreate cria a matrícula e redireciona para a lista', async () => {
        const create = mock.method(db.Matricula, 'create', async () => ({}));
        const res = criarRes();
        await controllerMatricula.postCreate({ body: { aluno_id: '10', turma_id: '2' } }, res);
        assert.deepStrictEqual(create.mock.calls[0].arguments[0], { aluno_id: '10', turma_id: '2' });
        assert.strictEqual(res.redirecionou, '/matriculaList');
    });

    // A conferência busca um usuário com aquele id E perfil aluno.
    test('postCreate confere se o usuário tem perfil aluno', async () => {
        mock.method(db.Matricula, 'create', async () => ({}));
        await controllerMatricula.postCreate({ body: { aluno_id: '10', turma_id: '2' } }, criarRes());
        assert.deepStrictEqual(db.Usuario.findOne.mock.calls[0].arguments[0].where, { id: '10', perfil: 'aluno' });
    });

    // Se o id enviado não for de um aluno (ex.: uma professora), não matricula.
    test('postCreate recusa usuário que não é aluno', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        const create = mock.method(db.Matricula, 'create', async () => ({}));
        const res = criarRes();
        await controllerMatricula.postCreate({ body: { aluno_id: '1', turma_id: '2' } }, res);
        assert.strictEqual(create.mock.callCount(), 0);
        assert.strictEqual(res.dados.erro, 'Só usuários com perfil aluno podem ser matriculados.');
    });

    // A mesma conferência vale na edição.
    test('postUpdate recusa usuário que não é aluno', async () => {
        db.Usuario.findOne.mock.mockImplementation(async () => null);
        const update = mock.method(db.Matricula, 'update', async () => [1]);
        const res = criarRes();
        await controllerMatricula.postUpdate({ body: { id: '3', aluno_id: '1', turma_id: '2' } }, res);
        assert.strictEqual(update.mock.callCount(), 0);
        assert.strictEqual(res.view, 'matricula/matriculaUpdate');
    });

    // Matricular o mesmo aluno duas vezes na mesma turma mostra uma mensagem específica.
    test('postCreate repetida mostra "já está matriculado"', async () => {
        mock.method(db.Matricula, 'create', async () => { throw { name: 'SequelizeUniqueConstraintError' }; });
        const res = criarRes();
        await controllerMatricula.postCreate({ body: { aluno_id: '10', turma_id: '2' } }, res);
        assert.strictEqual(res.view, 'matricula/matriculaCreate');
        assert.strictEqual(res.dados.erro, 'Este aluno já está matriculado nesta turma.');
        assert.strictEqual(res.dados.alunos.find(a => a.selecionado).nome, 'Bia');
    });

    // A listagem traz cada matrícula com o aluno e a turma (include com dois models).
    test('getList busca as matrículas com aluno e turma', async () => {
        const findAll = mock.method(db.Matricula, 'findAll', async () => [
            registroFalso({ id: 1, aluno: { nome: 'Bia', email: 'bia@email.com' }, turma: { nome: 'Básico' } })
        ]);
        const res = criarRes();
        await controllerMatricula.getList({}, res);
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].include.map(i => i.as), ['aluno', 'turma']);
        assert.strictEqual(res.dados.matriculas[0].aluno.nome, 'Bia');
        assert.strictEqual(res.dados.matriculas[0].turma.nome, 'Básico');
    });

    // A edição abre com o aluno e a turma atuais selecionados.
    test('getUpdate abre o formulário com aluno e turma atuais selecionados', async () => {
        mock.method(db.Matricula, 'findByPk', async () => registroFalso({ id: 3, aluno_id: 11, turma_id: 2 }));
        const res = criarRes();
        await controllerMatricula.getUpdate({ params: { id: 3 } }, res);
        assert.strictEqual(res.view, 'matricula/matriculaUpdate');
        assert.strictEqual(res.dados.alunos.find(a => a.selecionado).nome, 'Caio');
        assert.strictEqual(res.dados.turmas.find(t => t.selecionado).nome, 'Avançado');
    });

    // Se a matrícula não existir, volta para a lista.
    test('getUpdate com id inexistente volta para a lista', async () => {
        mock.method(db.Matricula, 'findByPk', async () => null);
        const res = criarRes();
        await controllerMatricula.getUpdate({ params: { id: 999 } }, res);
        assert.strictEqual(res.redirecionou, '/matriculaList');
    });

    // Editar troca o aluno e/ou a turma da matrícula do id enviado.
    test('postUpdate atualiza a matrícula pelo id', async () => {
        const update = mock.method(db.Matricula, 'update', async () => [1]);
        const res = criarRes();
        await controllerMatricula.postUpdate({ body: { id: '3', aluno_id: '10', turma_id: '1' } }, res);
        assert.deepStrictEqual(update.mock.calls[0].arguments[0], { aluno_id: '10', turma_id: '1' });
        assert.deepStrictEqual(update.mock.calls[0].arguments[1], { where: { id: '3' } });
        assert.strictEqual(res.redirecionou, '/matriculaList');
    });

    // Editar para um par que já existe também mostra "já está matriculado".
    test('postUpdate repetida mostra "já está matriculado"', async () => {
        mock.method(db.Matricula, 'update', async () => { throw { name: 'SequelizeUniqueConstraintError' }; });
        const res = criarRes();
        await controllerMatricula.postUpdate({ body: { id: '3', aluno_id: '10', turma_id: '1' } }, res);
        assert.strictEqual(res.view, 'matricula/matriculaUpdate');
        assert.strictEqual(res.dados.erro, 'Este aluno já está matriculado nesta turma.');
    });

    // Excluir a matrícula tira o aluno da turma e volta para a lista.
    test('getDelete apaga pelo id e volta para a lista', async () => {
        const destroy = mock.method(db.Matricula, 'destroy', async () => 1);
        const res = criarRes();
        await controllerMatricula.getDelete({ params: { id: 3 } }, res);
        assert.deepStrictEqual(destroy.mock.calls[0].arguments[0], { where: { id: 3 } });
        assert.strictEqual(res.redirecionou, '/matriculaList');
    });
});
