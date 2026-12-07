// ETAPA 1 - Configuração: .env e conexão do Sequelize.
// node:test e node:assert já vêm no Node: não precisa instalar biblioteca de testes.
// describe agrupa testes; test define um teste; assert confere se o resultado é o esperado.
const { describe, test } = require('node:test');
const assert = require('node:assert');

describe('Configuração (.env e db_sequelize)', () => {

    // Confere se o .env tem todas as variáveis que o app.js e o db_sequelize.js usam (sem mostrar os valores).
    test('o .env tem todas as variáveis necessárias', () => {
        process.loadEnvFile();
        for (const nome of ['PG_HOST', 'PG_DATABASE', 'PG_USER', 'PG_PASSWORD', 'PORT', 'SESSION_SECRET', 'JWT_SECRET', 'ADMIN_SENHA']) {
            assert.ok(process.env[nome], 'Falta a variável ' + nome + ' no .env');
        }
    });

    // Confere se o db_sequelize.js exporta a conexão e o model Usuario para os controllers usarem.
    test('db_sequelize exporta a conexão e o model Usuario', () => {
        const db = require('../config/db_sequelize');
        assert.ok(db.sequelize, 'falta db.sequelize');
        assert.ok(db.Sequelize, 'falta db.Sequelize');
        assert.ok(db.Usuario, 'falta db.Usuario');
    });
});
