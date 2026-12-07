// ETAPA 8 - Controller da Área do Aluno (só leitura). O banco é simulado com mock.method.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');
const controllerAluno = require('../controllers/controllerAluno');
const { criarRes, registroFalso } = require('./helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

describe('Área do aluno', () => {

    // Minhas turmas: busca o aluno DA SESSÃO com as turmas do N:N (include 'turmasMatriculadas').
    test('getMinhasTurmas mostra as turmas em que o aluno logado está matriculado', async () => {
        const findByPk = mock.method(db.Usuario, 'findByPk', async () => ({
            turmasMatriculadas: [registroFalso({ id: 1, nome: 'Básico', professora: { nome: 'Ana' } })]
        }));
        const res = criarRes();
        await controllerAluno.getMinhasTurmas({ session: { usuarioId: 10 } }, res);

        assert.strictEqual(findByPk.mock.calls[0].arguments[0], 10);
        assert.strictEqual(findByPk.mock.calls[0].arguments[1].include.as, 'turmasMatriculadas');
        assert.strictEqual(res.view, 'aluno/minhasTurmas');
        assert.deepStrictEqual(res.dados.turmas.map(t => t.nome), ['Básico']);
    });

    // O admin vê TODAS as turmas (visão do aluno), com a marcação visaoAdmin para a view mudar o título.
    test('getMinhasTurmas para o admin mostra todas as turmas', async () => {
        const findAll = mock.method(db.Turma, 'findAll', async () => [registroFalso({ id: 1, nome: 'Básico' }), registroFalso({ id: 2, nome: 'Avançado' })]);
        const res = criarRes();
        await controllerAluno.getMinhasTurmas({ session: { usuarioId: 1, perfil: 'admin' } }, res);
        assert.strictEqual(findAll.mock.callCount(), 1);
        assert.strictEqual(res.dados.turmas.length, 2);
        assert.strictEqual(res.dados.visaoAdmin, true);
    });

    // Aluno sem matrícula: a lista vem vazia (a view mostra "nenhuma turma").
    test('getMinhasTurmas sem matrículas mostra lista vazia', async () => {
        mock.method(db.Usuario, 'findByPk', async () => ({ turmasMatriculadas: [] }));
        const res = criarRes();
        await controllerAluno.getMinhasTurmas({ session: { usuarioId: 10 } }, res);
        assert.deepStrictEqual(res.dados.turmas, []);
    });

    // Detalhe da turma: traz professora e aulas com materiais (include aninhado) e formata a data.
    test('getTurma mostra as aulas e materiais da turma', async () => {
        const findByPk = mock.method(db.Turma, 'findByPk', async () => registroFalso({
            id: 3, nome: 'Básico', professora: { nome: 'Ana' },
            aulas: [{ id: 1, titulo: 'Acordes básicos', data: '2026-12-06', materiais: [{ titulo: 'Cifras', tipo: 'pdf' }] }]
        }));
        const res = criarRes();
        await controllerAluno.getTurma({ params: { id: '3' }, session: { usuarioId: 10, perfil: 'aluno' } }, res);

        const include = findByPk.mock.calls[0].arguments[1].include;
        assert.deepStrictEqual(include.map(i => i.as), ['professora', 'aulas']);
        assert.strictEqual(include[1].include.as, 'materiais');
        assert.strictEqual(res.view, 'aluno/turmaDetalhe');
        assert.strictEqual(res.dados.turma.aulas[0].dataFormatada, '06/12/2026');
        assert.strictEqual(res.dados.turma.aulas[0].materiais[0].titulo, 'Cifras');
    });

    // Se a turma não existir, volta para Minhas turmas.
    test('getTurma com turma inexistente volta para Minhas turmas', async () => {
        mock.method(db.Turma, 'findByPk', async () => null);
        const res = criarRes();
        await controllerAluno.getTurma({ params: { id: '999' } }, res);
        assert.strictEqual(res.redirecionou, '/minhasTurmas');
    });
});
