// ETAPAS 1, 2 e 3 - Middlewares: log, controle de sessão (login) e permissão por perfil.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const middlewares = require('../middlewares/middlewares');
const { criarRes } = require('./helpers');

// mock.fn() cria uma função "espiã": conta quantas vezes foi chamada.
// Usamos no lugar do next() para saber se o middleware deixou a requisição seguir.
let next;
beforeEach(() => {
    next = mock.fn();
    mock.method(console, 'log', () => {}); // silencia o console.log do logRegister durante os testes
});
afterEach(() => mock.restoreAll());

describe('logRegister', () => {

    // Registra a requisição e sempre deixa seguir (chama next).
    test('chama next()', () => {
        middlewares.logRegister({ url: '/home', method: 'GET' }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });
});

describe('sessionControl', () => {

    // Usuário logado como admin passa, e as views recebem login e admin = true.
    test('logado como admin: deixa passar e preenche res.locals', () => {
        const res = criarRes();
        middlewares.sessionControl({ session: { login: 'Admin', perfil: 'admin' } }, res, next);
        assert.strictEqual(next.mock.callCount(), 1);
        assert.strictEqual(res.locals.login, 'Admin');
        assert.strictEqual(res.locals.admin, true);
        assert.strictEqual(res.locals.aluno, false);
    });

    // Usuário logado como aluno passa, mas res.locals.admin fica false (menu de admin não aparece).
    test('logado como aluno: aluno = true e admin = false', () => {
        const res = criarRes();
        middlewares.sessionControl({ session: { login: 'Bia', perfil: 'aluno' } }, res, next);
        assert.strictEqual(res.locals.aluno, true);
        assert.strictEqual(res.locals.admin, false);
    });

    // podeGerenciar (usado no menu) é true para admin e professora, e false para aluno.
    test('podeGerenciar: true para admin e professora, false para aluno', () => {
        const esperado = { admin: true, professora: true, aluno: false };
        for (const perfil in esperado) {
            const res = criarRes();
            middlewares.sessionControl({ session: { login: 'X', perfil } }, res, next);
            assert.strictEqual(res.locals.podeGerenciar, esperado[perfil], 'perfil ' + perfil);
        }
    });

    // Sem login, a tela de login (GET /) continua acessível.
    test('sem login: deixa abrir a tela de login (GET /)', () => {
        middlewares.sessionControl({ session: {}, url: '/', method: 'GET' }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Sem login, o envio do formulário de login (POST /login) também passa.
    test('sem login: deixa enviar o login (POST /login)', () => {
        middlewares.sessionControl({ session: {}, url: '/login', method: 'POST' }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Sem login, qualquer outra página manda de volta para o login.
    test('sem login: outras páginas redirecionam para /', () => {
        const res = criarRes();
        middlewares.sessionControl({ session: {}, url: '/usuarioList', method: 'GET' }, res, next);
        assert.strictEqual(next.mock.callCount(), 0);
        assert.strictEqual(res.redirecionou, '/');
    });
});

describe('permitir (permissão por perfil)', () => {

    // O perfil permitido passa para o controller.
    test('admin acessa rota permitir("admin")', () => {
        middlewares.permitir('admin')({ session: { perfil: 'admin' } }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Um perfil não permitido é barrado com 403 e a tela de acesso negado, e o controller não roda.
    test('aluno é barrado em rota permitir("admin")', () => {
        const res = criarRes();
        middlewares.permitir('admin')({ session: { perfil: 'aluno' } }, res, next);
        assert.strictEqual(next.mock.callCount(), 0);
        assert.strictEqual(res.statusCode, 403);
        assert.strictEqual(res.view, 'acessoNegado');
    });

    // Com mais de um perfil na lista, qualquer um deles passa.
    test('professora acessa rota permitir("admin", "professora")', () => {
        middlewares.permitir('admin', 'professora')({ session: { perfil: 'professora' } }, criarRes(), next);
        assert.strictEqual(next.mock.callCount(), 1);
    });

    // Sem perfil na sessão, o acesso é negado.
    test('sessão sem perfil é barrada', () => {
        const res = criarRes();
        middlewares.permitir('admin')({ session: {} }, res, next);
        assert.strictEqual(next.mock.callCount(), 0);
        assert.strictEqual(res.statusCode, 403);
    });
});
