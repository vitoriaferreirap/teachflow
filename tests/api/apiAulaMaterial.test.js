// ENTREGA 2 - APIs de Aulas e Materiais (os dois 1:N de baixo: turma -> aulas -> materiais).
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const db = require('../../config/db_sequelize');
const apiAula = require('../../controllers/api/apiAula');
const apiMaterial = require('../../controllers/api/apiMaterial');
const { criarResApi, registroEditavel } = require('../helpers');

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

describe('API /api/aulas', () => {

    // GET ?turma_id=3: o filtro da URL (req.query) vira o where da busca.
    test('listar com ?turma_id filtra pela turma', async () => {
        const findAll = mock.method(db.Aula, 'findAll', async () => []);
        await apiAula.listar({ query: { turma_id: '3' } }, criarResApi());
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].where, { turma_id: '3' });
    });

    // GET sem filtro: where vazio (todas as aulas).
    test('listar sem filtro traz todas', async () => {
        const findAll = mock.method(db.Aula, 'findAll', async () => []);
        await apiAula.listar({ query: {} }, criarResApi());
        assert.deepStrictEqual(findAll.mock.calls[0].arguments[0].where, {});
    });

    // POST: 201 e grava só os campos permitidos.
    test('criar responde 201 só com os campos permitidos', async () => {
        const create = mock.method(db.Aula, 'create', async (d) => ({ id: 1, ...d }));
        const res = criarResApi();
        await apiAula.criar({ body: { titulo: 'X', data: '2026-12-06', turma_id: 1, id: 50 } }, res);
        assert.strictEqual(res.statusCode, 201);
        assert.deepStrictEqual(create.mock.calls[0].arguments[0], { titulo: 'X', data: '2026-12-06', turma_id: 1 });
    });

    // POST com data inválida: o erro de validação do model vira 400.
    test('criar com data inválida responde 400', async () => {
        mock.method(db.Aula, 'create', async () => { throw { name: 'SequelizeValidationError', errors: [{ message: 'Validation isDate on data failed' }] }; });
        const res = criarResApi();
        await apiAula.criar({ body: { titulo: 'X', data: 'amanhã', turma_id: 1 } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // GET /:id inexistente: 404.
    test('buscar inexistente responde 404', async () => {
        mock.method(db.Aula, 'findByPk', async () => null);
        const res = criarResApi();
        await apiAula.buscar({ params: { id: 999 } }, res);
        assert.strictEqual(res.statusCode, 404);
    });
});

describe('API /api/materiais', () => {

    // GET ?aula_id=5 filtra; e o include é aninhado (material -> aula -> turma).
    test('listar com ?aula_id filtra e traz aula e turma', async () => {
        const findAll = mock.method(db.Material, 'findAll', async () => []);
        await apiMaterial.listar({ query: { aula_id: '5' } }, criarResApi());
        const opcoes = findAll.mock.calls[0].arguments[0];
        assert.deepStrictEqual(opcoes.where, { aula_id: '5' });
        assert.strictEqual(opcoes.include.include.as, 'turma');
    });

    // PUT: atualiza só o tipo.
    test('atualizar muda só o campo enviado', async () => {
        mock.method(db.Material, 'findByPk', async () => registroEditavel({ id: 1, titulo: 'Cifras', tipo: 'pdf' }));
        const res = criarResApi();
        await apiMaterial.atualizar({ params: { id: 1 }, body: { tipo: 'video' } }, res);
        assert.strictEqual(res.corpo.tipo, 'video');
        assert.strictEqual(res.corpo.titulo, 'Cifras');
    });

    // DELETE: 204.
    test('excluir responde 204', async () => {
        mock.method(db.Material, 'destroy', async () => 1);
        const res = criarResApi();
        await apiMaterial.excluir({ params: { id: 1 } }, res);
        assert.strictEqual(res.statusCode, 204);
    });
});
