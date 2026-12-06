// ETAPA 2 - Model Usuario: regras de validação dos campos.
// build() cria um usuário só na memória (não salva) e validate() roda as validações do model.
// Assim testamos as regras sem precisar do banco.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

const valido = { nome: 'Ana', email: 'ana@email.com', senha: 'hash', perfil: 'aluno' };

describe('Model Usuario', () => {

    // Um usuário com todos os campos certos passa na validação.
    test('aceita um usuário com todos os campos válidos', async () => {
        await db.Usuario.build(valido).validate();
    });

    // Os três perfis do sistema são aceitos.
    test('aceita os perfis admin, professora e aluno', async () => {
        for (const perfil of ['admin', 'professora', 'aluno']) {
            await db.Usuario.build({ ...valido, perfil }).validate();
        }
    });

    // Um perfil que não existe no sistema é recusado (validate: isIn).
    test('recusa perfil fora da lista', async () => {
        await assert.rejects(db.Usuario.build({ ...valido, perfil: 'diretor' }).validate());
    });

    // Campos obrigatórios (allowNull: false) não podem ficar vazios.
    test('recusa usuário sem nome, email, senha ou perfil', async () => {
        for (const campo of ['nome', 'email', 'senha', 'perfil']) {
            const dados = { ...valido };
            delete dados[campo];
            await assert.rejects(db.Usuario.build(dados).validate(), 'deveria recusar sem ' + campo);
        }
    });

    // Obs.: o email único (unique: true) é uma regra do BANCO, por isso não aparece aqui.
    // Ele é testado no controller, simulando o erro que o banco devolve.
});
