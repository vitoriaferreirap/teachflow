// ETAPA 2 - Controller de Usuário: login, logout e CRUD.
// O banco NÃO é usado: mock.method(objeto, 'metodo', funcaoFalsa) troca, só durante o teste,
// um método de verdade (ex.: db.Usuario.findOne) por uma função que devolve o que quisermos.
// Assim testamos só a lógica do controller.
const { describe, test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcrypt');
const db = require('../config/db_sequelize');
const controllerUsuario = require('../controllers/controllerUsuario');
const { criarRes, registroFalso } = require('./helpers');

// Os testes antigos representam o admin (que gerencia todos os usuários).
const ADMIN = { perfil: 'admin' };

beforeEach(() => mock.method(console, 'log', () => {})); // esconde os console.log de erro esperados
afterEach(() => mock.restoreAll());                       // devolve os métodos de verdade depois de cada teste

describe('Login e logout', () => {

    // A tela de login usa o layout sem menu.
    test('getLogin renderiza a tela de login sem menu', async () => {
        const res = criarRes();
        await controllerUsuario.getLogin({}, res);
        assert.strictEqual(res.view, 'usuario/login');
        assert.strictEqual(res.dados.layout, 'noMenu.handlebars');
    });

    // Com email e senha corretos, guarda nome, id e perfil na sessão e vai para a home.
    test('postLogin com senha certa: salva a sessão e redireciona para /home', async () => {
        const hash = await bcrypt.hash('1234', 10);
        mock.method(db.Usuario, 'findOne', async () => ({ id: 7, nome: 'Ana', perfil: 'professora', senha: hash }));
        const req = { body: { email: 'ana@email.com', senha: '1234' }, session: {} };
        const res = criarRes();

        await controllerUsuario.postLogin(req, res);

        assert.strictEqual(res.redirecionou, '/home');
        assert.deepStrictEqual(req.session, { login: 'Ana', usuarioId: 7, perfil: 'professora' });
    });

    // Com a senha errada, volta para o login com mensagem e não cria sessão.
    test('postLogin com senha errada: mostra erro e não loga', async () => {
        const hash = await bcrypt.hash('1234', 10);
        mock.method(db.Usuario, 'findOne', async () => ({ id: 7, nome: 'Ana', perfil: 'aluno', senha: hash }));
        const req = { body: { email: 'ana@email.com', senha: 'errada' }, session: {} };
        const res = criarRes();

        await controllerUsuario.postLogin(req, res);

        assert.strictEqual(res.view, 'usuario/login');
        assert.strictEqual(res.dados.erro, 'Email ou senha inválidos.');
        assert.strictEqual(req.session.login, undefined);
    });

    // Com um email que não existe (findOne devolve null), mostra a mesma mensagem de erro.
    test('postLogin com email inexistente: mostra erro', async () => {
        mock.method(db.Usuario, 'findOne', async () => null);
        const res = criarRes();
        await controllerUsuario.postLogin({ body: { email: 'x@x.com', senha: '1' }, session: {} }, res);
        assert.strictEqual(res.dados.erro, 'Email ou senha inválidos.');
    });

    // O logout destrói a sessão e volta para a tela de login.
    test('getLogout destrói a sessão e redireciona para /', async () => {
        const destroy = mock.fn();
        const res = criarRes();
        await controllerUsuario.getLogout({ session: { destroy } }, res);
        assert.strictEqual(destroy.mock.callCount(), 1);
        assert.strictEqual(res.redirecionou, '/');
    });
});

describe('CRUD de usuários', () => {

    // O formulário de cadastro recebe os 3 perfis para o <select>.
    test('getCreate renderiza o formulário com os 3 perfis', async () => {
        const res = criarRes();
        await controllerUsuario.getCreate({}, res);
        assert.strictEqual(res.view, 'usuario/usuarioCreate');
        assert.deepStrictEqual(res.dados.perfis.map(p => p.valor), ['admin', 'professora', 'aluno']);
    });

    // O cadastro salva a senha criptografada (hash do bcrypt), nunca a senha digitada.
    test('postCreate salva a senha com hash e redireciona para a lista', async () => {
        const create = mock.method(db.Usuario, 'create', async () => ({}));
        const res = criarRes();
        await controllerUsuario.postCreate({ session: ADMIN, body: { nome: 'Bia', email: 'bia@email.com', senha: 'abc', perfil: 'aluno' } }, res);

        const salvo = create.mock.calls[0].arguments[0]; // o objeto que o controller mandou para o create()
        assert.notStrictEqual(salvo.senha, 'abc');
        assert.ok(await bcrypt.compare('abc', salvo.senha));
        assert.strictEqual(res.redirecionou, '/usuarioList');
    });

    // Se o banco recusar o email repetido, o formulário volta com a mensagem de erro.
    test('postCreate com email repetido mostra mensagem de erro', async () => {
        mock.method(db.Usuario, 'create', async () => { throw { name: 'SequelizeUniqueConstraintError' }; });
        const res = criarRes();
        await controllerUsuario.postCreate({ session: ADMIN, body: { nome: 'Bia', email: 'bia@email.com', senha: 'abc', perfil: 'aluno' } }, res);
        assert.strictEqual(res.view, 'usuario/usuarioCreate');
        assert.strictEqual(res.dados.erro, 'Este email já está cadastrado.');
    });

    // A listagem busca os usuários sem a coluna senha e manda para a view.
    // perfilTexto: o perfil 'professora' aparece na tela como "professor(a)".
    test('getList lista os usuários sem a senha', async () => {
        const findAll = mock.method(db.Usuario, 'findAll', async () => [registroFalso({ id: 1, nome: 'Ana', perfil: 'professora' })]);
        const res = criarRes();
        await controllerUsuario.getList({ session: ADMIN }, res);

        assert.ok(!findAll.mock.calls[0].arguments[0].attributes.includes('senha'));
        assert.strictEqual(res.view, 'usuario/usuarioList');
        assert.deepStrictEqual(res.dados.usuarios, [{ id: 1, nome: 'Ana', perfil: 'professora', perfilTexto: 'professor(a)' }]);
    });

    // A tela de edição abre com os dados do usuário e o perfil atual já selecionado.
    test('getUpdate abre o formulário com o perfil atual selecionado', async () => {
        mock.method(db.Usuario, 'findByPk', async () => registroFalso({ id: 3, nome: 'Ana', perfil: 'professora' }));
        const res = criarRes();
        await controllerUsuario.getUpdate({ params: { id: 3 } }, res);
        assert.strictEqual(res.view, 'usuario/usuarioUpdate');
        assert.strictEqual(res.dados.perfis.find(p => p.selecionado).valor, 'professora');
    });

    // Se o id não existir, volta para a lista.
    test('getUpdate com id inexistente volta para a lista', async () => {
        mock.method(db.Usuario, 'findByPk', async () => null);
        const res = criarRes();
        await controllerUsuario.getUpdate({ params: { id: 999 } }, res);
        assert.strictEqual(res.redirecionou, '/usuarioList');
    });

    // Na edição, se a senha ficar em branco, ela não é alterada.
    test('postUpdate com senha em branco mantém a senha atual', async () => {
        const update = mock.method(db.Usuario, 'update', async () => [1]);
        const res = criarRes();
        await controllerUsuario.postUpdate({ session: ADMIN, body: { id: 3, nome: 'Ana', email: 'a@a.com', senha: '', perfil: 'aluno' } }, res);

        const dados = update.mock.calls[0].arguments[0];
        assert.strictEqual(dados.senha, undefined);
        assert.deepStrictEqual(update.mock.calls[0].arguments[1], { where: { id: 3 } });
        assert.strictEqual(res.redirecionou, '/usuarioList');
    });

    // Na edição, se uma senha nova for digitada, ela é salva com hash.
    test('postUpdate com senha nova salva o hash', async () => {
        const update = mock.method(db.Usuario, 'update', async () => [1]);
        await controllerUsuario.postUpdate({ session: ADMIN, body: { id: 3, nome: 'Ana', email: 'a@a.com', senha: 'nova', perfil: 'aluno' } }, criarRes());
        assert.ok(await bcrypt.compare('nova', update.mock.calls[0].arguments[0].senha));
    });

    // A exclusão apaga o usuário do id da URL e volta para a lista.
    test('getDelete apaga pelo id e volta para a lista', async () => {
        const destroy = mock.method(db.Usuario, 'destroy', async () => 1);
        const res = criarRes();
        await controllerUsuario.getDelete({ params: { id: 5 } }, res);
        assert.deepStrictEqual(destroy.mock.calls[0].arguments[0], { where: { id: 5 } });
        assert.strictEqual(res.redirecionou, '/usuarioList');
    });
});
