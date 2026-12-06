// ENTREGA 2 - Middlewares da API: token JWT (autenticação), perfil (autorização) e matrícula.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const db = require('../../config/db_sequelize');
const api = require('../../middlewares/middlewaresApi');
const { criarResApi } = require('../helpers');

process.env.JWT_SECRET = 'segredo-dos-testes';
let next;
beforeEach(() => { next = mock.fn(); });
afterEach(() => mock.restoreAll());

// Cria um token de verdade, assinado com a chave dos testes.
const gerarToken = (dados, opcoes = { expiresIn: '1h' }) => jwt.sign(dados, process.env.JWT_SECRET, opcoes);

describe('verificarToken (autenticação)', () => {

    // Sem o cabeçalho Authorization: 401.
    test('sem token responde 401', () => {
        const res = criarResApi();
        api.verificarToken({ headers: {} }, res, next);
        assert.strictEqual(res.statusCode, 401);
        assert.strictEqual(next.mock.callCount(), 0);
    });

    // O formato precisa ser "Bearer <token>".
    test('formato errado (sem "Bearer") responde 401', () => {
        const res = criarResApi();
        api.verificarToken({ headers: { authorization: gerarToken({ id: 1 }) } }, res, next);
        assert.strictEqual(res.statusCode, 401);
    });

    // Token que não foi assinado com a nossa chave (ou foi alterado): 401.
    test('token assinado com outra chave responde 401', () => {
        const falso = jwt.sign({ id: 1, perfil: 'admin' }, 'outra-chave');
        const res = criarResApi();
        api.verificarToken({ headers: { authorization: 'Bearer ' + falso } }, res, next);
        assert.strictEqual(res.statusCode, 401);
    });

    // Token vencido: 401.
    test('token expirado responde 401', () => {
        const vencido = gerarToken({ id: 1 }, { expiresIn: -10 }); // expirou há 10 segundos
        const res = criarResApi();
        api.verificarToken({ headers: { authorization: 'Bearer ' + vencido } }, res, next);
        assert.strictEqual(res.statusCode, 401);
    });

    // Token válido: coloca o conteúdo em req.usuario e deixa seguir.
    test('token válido preenche req.usuario e chama next()', () => {
        const req = { headers: { authorization: 'Bearer ' + gerarToken({ id: 7, nome: 'Ana', perfil: 'professora' }) } };
        api.verificarToken(req, criarResApi(), next);
        assert.strictEqual(next.mock.callCount(), 1);
        assert.strictEqual(req.usuario.id, 7);
        assert.strictEqual(req.usuario.perfil, 'professora');
    });
});

describe('permitir (autorização por perfil)', () => {

    // Perfil na lista: passa.
    test('perfil permitido passa', () => {
        api.permitir('admin', 'professora')({ usuario: { perfil: 'professora' } }, criarResApi(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Perfil fora da lista: 403.
    test('perfil não permitido responde 403', () => {
        const res = criarResApi();
        api.permitir('admin')({ usuario: { perfil: 'aluno' } }, res, next);
        assert.strictEqual(res.statusCode, 403);
        assert.strictEqual(next.mock.callCount(), 0);
    });

    // Sem req.usuario (verificarToken não rodou): 403.
    test('sem usuário responde 403', () => {
        const res = criarResApi();
        api.permitir('admin')({}, res, next);
        assert.strictEqual(res.statusCode, 403);
    });
});

describe('alunoMatriculado (API)', () => {

    // Admin passa sem consultar matrícula.
    test('admin passa direto', async () => {
        const findOne = mock.method(db.Matricula, 'findOne', async () => null);
        await api.alunoMatriculado({ usuario: { id: 1, perfil: 'admin' }, params: { id: '3' } }, criarResApi(), next);
        assert.strictEqual(next.mock.callCount(), 1);
        assert.strictEqual(findOne.mock.callCount(), 0);
    });

    // Aluno matriculado passa; a busca usa o id DO TOKEN.
    test('aluno matriculado passa (busca pelo id do token)', async () => {
        const findOne = mock.method(db.Matricula, 'findOne', async () => ({ id: 1 }));
        await api.alunoMatriculado({ usuario: { id: 10, perfil: 'aluno' }, params: { id: '3' } }, criarResApi(), next);
        assert.strictEqual(next.mock.callCount(), 1);
        assert.deepStrictEqual(findOne.mock.calls[0].arguments[0].where, { aluno_id: 10, turma_id: '3' });
    });

    // Aluno sem matrícula na turma: 403.
    test('aluno não matriculado responde 403', async () => {
        mock.method(db.Matricula, 'findOne', async () => null);
        const res = criarResApi();
        await api.alunoMatriculado({ usuario: { id: 10, perfil: 'aluno' }, params: { id: '99' } }, res, next);
        assert.strictEqual(res.statusCode, 403);
    });

    // Id inválido (erro na consulta): 400.
    test('id inválido responde 400', async () => {
        mock.method(db.Matricula, 'findOne', async () => { throw new Error('id inválido'); });
        const res = criarResApi();
        await api.alunoMatriculado({ usuario: { id: 10, perfil: 'aluno' }, params: { id: 'abc' } }, res, next);
        assert.strictEqual(res.statusCode, 400);
    });
});
