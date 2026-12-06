// ENTREGA 2 - Login da API: confere a senha com bcrypt e devolve um token JWT.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../config/db_sequelize');
const apiAuth = require('../../controllers/api/apiAuth');
const { criarResApi } = require('../helpers');

process.env.JWT_SECRET = 'segredo-dos-testes';
beforeEach(() => mock.method(console, 'log', () => {}));
afterEach(() => mock.restoreAll());

describe('POST /api/login', () => {

    // Sem email ou senha: 400.
    test('sem senha responde 400', async () => {
        const res = criarResApi();
        await apiAuth.login({ body: { email: 'a@a.com' } }, res);
        assert.strictEqual(res.statusCode, 400);
    });

    // Email que não existe: 401.
    test('email inexistente responde 401', async () => {
        mock.method(db.Usuario, 'findOne', async () => null);
        const res = criarResApi();
        await apiAuth.login({ body: { email: 'x@x.com', senha: '1' } }, res);
        assert.strictEqual(res.statusCode, 401);
    });

    // Senha errada: 401 (bcrypt.compare devolve false).
    test('senha errada responde 401', async () => {
        const hash = await bcrypt.hash('1234', 10);
        mock.method(db.Usuario, 'findOne', async () => ({ id: 1, nome: 'Admin', perfil: 'admin', senha: hash }));
        const res = criarResApi();
        await apiAuth.login({ body: { email: 'admin@admin.com', senha: 'errada' } }, res);
        assert.strictEqual(res.statusCode, 401);
    });

    // Login certo: 200 com um token cujo conteúdo traz id, nome e perfil (e nunca a senha).
    test('login certo devolve token com id e perfil, sem senha', async () => {
        const hash = await bcrypt.hash('1234', 10);
        mock.method(db.Usuario, 'findOne', async () => ({ id: 1, nome: 'Admin', email: 'admin@admin.com', perfil: 'admin', senha: hash }));
        const res = criarResApi();
        await apiAuth.login({ body: { email: 'admin@admin.com', senha: '1234' } }, res);

        assert.strictEqual(res.statusCode, 200);
        const conteudo = jwt.verify(res.corpo.token, process.env.JWT_SECRET); // confere a assinatura e lê o payload
        assert.strictEqual(conteudo.id, 1);
        assert.strictEqual(conteudo.perfil, 'admin');
        assert.strictEqual(conteudo.senha, undefined);
        assert.strictEqual(res.corpo.usuario.senha, undefined);
        assert.ok(conteudo.exp > conteudo.iat, 'o token precisa ter validade (expiresIn)');
    });
});
