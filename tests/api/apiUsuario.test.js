// ENTREGA 2 - API de Usuários. O banco é simulado com mock.method, como nos testes da Entrega 1.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcrypt');
const db = require('../../config/db_sequelize');
const apiUsuario = require('../../controllers/api/apiUsuario');
const { criarResApi, registroEditavel } = require('../helpers');

// Os testes antigos representam o admin (que gerencia todos os usuários).
const ADMIN = { id: 1, perfil: 'admin' };

beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

describe('API /api/usuarios', () => {

    // GET /api/usuarios: lista sem a coluna senha.
    test('listar busca sem a senha e responde 200', async () => {
        const findAll = mock.method(db.Usuario, 'findAll', async () => [{ id: 1, nome: 'Ana' }]);
        const res = criarResApi();
        await apiUsuario.listar({ usuario: ADMIN }, res);
        assert.ok(!findAll.mock.calls[0].arguments[0].attributes.includes('senha'));
        assert.strictEqual(res.statusCode, 200);
        assert.deepStrictEqual(res.corpo, [{ id: 1, nome: 'Ana' }]);
    });

    // GET /api/usuarios/:id inexistente: 404.
    test('buscar id inexistente responde 404', async () => {
        mock.method(db.Usuario, 'findByPk', async () => null);
        const res = criarResApi();
        await apiUsuario.buscar({ params: { id: 999 } }, res);
        assert.strictEqual(res.statusCode, 404);
    });

    // POST /api/usuarios: 201, grava o hash e a resposta não traz a senha.
    test('criar responde 201, salva hash e não devolve a senha', async () => {
        const create = mock.method(db.Usuario, 'create', async (dados) => registroEditavel({ id: 5, ...dados }));
        const res = criarResApi();
        await apiUsuario.criar({ usuario: ADMIN, body: { nome: 'Bia', email: 'bia@a.com', senha: 'abc', perfil: 'aluno', id: 99 } }, res);

        const gravado = create.mock.calls[0].arguments[0];
        assert.ok(await bcrypt.compare('abc', gravado.senha));
        assert.strictEqual(gravado.id, undefined, 'o cliente não pode escolher o id');
        assert.strictEqual(res.statusCode, 201);
        assert.strictEqual(res.corpo.senha, undefined);
    });

    // POST sem senha: 400.
    test('criar sem senha responde 400', async () => {
        const res = criarResApi();
        await apiUsuario.criar({ usuario: ADMIN, body: { nome: 'Bia', email: 'bia@a.com', perfil: 'aluno' } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // POST com email repetido: 409.
    test('criar com email repetido responde 409', async () => {
        mock.method(db.Usuario, 'create', async () => { throw { name: 'SequelizeUniqueConstraintError', errors: [{ message: 'email must be unique' }] }; });
        const res = criarResApi();
        await apiUsuario.criar({ usuario: ADMIN, body: { nome: 'Bia', email: 'bia@a.com', senha: 'x', perfil: 'aluno' } }, res);
        assert.strictEqual(res.statusCode, 409);
    });

    // PUT parcial: muda só o que foi enviado; a senha só muda se vier.
    test('atualizar muda só os campos enviados', async () => {
        const usuario = registroEditavel({ id: 3, nome: 'Ana', email: 'ana@a.com', perfil: 'aluno', senha: 'hashAntigo' });
        mock.method(db.Usuario, 'findByPk', async () => usuario);
        const res = criarResApi();
        await apiUsuario.atualizar({ usuario: ADMIN, params: { id: 3 }, body: { nome: 'Ana Maria' } }, res);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.corpo.nome, 'Ana Maria');
        assert.strictEqual(res.corpo.email, 'ana@a.com');
        assert.strictEqual(usuario.senha, 'hashAntigo');
        assert.strictEqual(res.corpo.senha, undefined);
    });

    // PUT com senha nova: grava o hash.
    test('atualizar com senha nova grava o hash', async () => {
        const usuario = registroEditavel({ id: 3, nome: 'Ana', senha: 'hashAntigo' });
        mock.method(db.Usuario, 'findByPk', async () => usuario);
        await apiUsuario.atualizar({ usuario: ADMIN, params: { id: 3 }, body: { senha: 'nova' } }, criarResApi());
        assert.ok(await bcrypt.compare('nova', usuario.senha));
    });

    // PUT de id inexistente: 404.
    test('atualizar id inexistente responde 404', async () => {
        mock.method(db.Usuario, 'findByPk', async () => null);
        const res = criarResApi();
        await apiUsuario.atualizar({ usuario: ADMIN, params: { id: 999 }, body: { nome: 'x' } }, res);
        assert.strictEqual(res.statusCode, 404);
    });

    // DELETE: 204 sem corpo; se não apagou nada, 404.
    test('excluir responde 204, ou 404 se não existir', async () => {
        mock.method(db.Usuario, 'destroy', async () => 1);
        const res = criarResApi();
        await apiUsuario.excluir({ params: { id: 3 } }, res);
        assert.strictEqual(res.statusCode, 204);
        assert.strictEqual(res.encerrou, true);

        db.Usuario.destroy.mock.mockImplementation(async () => 0);
        const res404 = criarResApi();
        await apiUsuario.excluir({ params: { id: 999 } }, res404);
        assert.strictEqual(res404.statusCode, 404);
    });
});
