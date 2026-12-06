// ENTREGA 2 - Funções de apoio da API: responderErro (erro -> código HTTP) e pegarCampos.
const { describe, test, mock, afterEach } = require('node:test');
const assert = require('node:assert');
const responderErro = require('../../controllers/api/responderErro');
const pegarCampos = require('../../controllers/api/pegarCampos');
const { criarResApi } = require('../helpers');

afterEach(() => mock.restoreAll());

describe('responderErro', () => {

    // Cada tipo de erro do Sequelize vira um código HTTP diferente.
    test('converte cada erro do Sequelize no código HTTP certo', () => {
        const casos = [
            [{ name: 'SequelizeValidationError', errors: [{ message: 'url inválida' }] }, 400],
            [{ name: 'SequelizeUniqueConstraintError', errors: [{ message: 'email must be unique' }] }, 409],
            [{ name: 'SequelizeForeignKeyConstraintError' }, 400],
            [{ name: 'SequelizeDatabaseError' }, 400]
        ];
        for (const [erro, esperado] of casos) {
            const res = criarResApi();
            responderErro(res, erro);
            assert.strictEqual(res.statusCode, esperado, erro.name);
            assert.ok(res.corpo.erro);
        }
    });

    // Os detalhes da validação vão na resposta, para o cliente saber o que corrigir.
    test('validação traz os detalhes de cada campo', () => {
        const res = criarResApi();
        responderErro(res, { name: 'SequelizeValidationError', errors: [{ message: 'a' }, { message: 'b' }] });
        assert.deepStrictEqual(res.corpo.detalhes, ['a', 'b']);
    });

    // Qualquer outro erro: 500.
    test('erro desconhecido responde 500', () => {
        mock.method(console, 'log', () => {});
        const res = criarResApi();
        responderErro(res, new Error('falhou'));
        assert.strictEqual(res.statusCode, 500);
    });
});

describe('pegarCampos', () => {

    // Copia só os campos permitidos que vieram, ignorando os outros.
    test('copia só os campos permitidos e enviados', () => {
        assert.deepStrictEqual(
            pegarCampos({ nome: 'A', id: 99, hack: true }, ['nome', 'email']),
            { nome: 'A' }
        );
    });
});
