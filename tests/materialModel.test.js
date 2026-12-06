// ETAPA 6 - Model Material e o relacionamento 1:N Aula -> Materiais.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

const valido = { titulo: 'Lista de verbos', tipo: 'pdf', url: 'https://exemplo.com/verbos.pdf', aula_id: 1 };

describe('Model Material', () => {

    // Um material com todos os campos certos passa na validação.
    test('aceita um material válido', async () => {
        await db.Material.build(valido).validate();
    });

    // Os dois tipos do sistema são aceitos.
    test('aceita os tipos pdf e video', async () => {
        for (const tipo of ['pdf', 'video']) {
            await db.Material.build({ ...valido, tipo }).validate();
        }
    });

    // Um tipo que não existe é recusado (validate: isIn).
    test('recusa tipo fora da lista', async () => {
        await assert.rejects(db.Material.build({ ...valido, tipo: 'audio' }).validate());
    });

    // Um texto que não é link é recusado (validate: isUrl).
    test('recusa URL inválida', async () => {
        await assert.rejects(db.Material.build({ ...valido, url: 'meu arquivo' }).validate());
    });

    // Todos os campos são obrigatórios.
    test('recusa material sem título, tipo, url ou aula', async () => {
        for (const campo of ['titulo', 'tipo', 'url', 'aula_id']) {
            const dados = { ...valido };
            delete dados[campo];
            await assert.rejects(db.Material.build(dados).validate(), 'deveria recusar sem ' + campo);
        }
    });

    // O nome da tabela é "materiais" (e não "materials", o plural em inglês que o Sequelize faria).
    test('usa a tabela "materiais"', () => {
        assert.strictEqual(db.Material.getTableName(), 'materiais');
    });
});

describe('Relacionamento 1:N Aula -> Materiais', () => {

    // Aula.hasMany(Material): a aula "tem muitos" materiais, ligados pela FK aula_id.
    test('Aula tem muitos materiais (hasMany) pela FK aula_id', () => {
        const ligacao = db.Aula.associations.materiais;
        assert.strictEqual(ligacao.associationType, 'HasMany');
        assert.strictEqual(ligacao.foreignKey, 'aula_id');
    });

    // Material.belongsTo(Aula): cada material "pertence a" uma aula (apelido "aula").
    test('Material pertence a uma aula (belongsTo)', () => {
        const ligacao = db.Material.associations.aula;
        assert.strictEqual(ligacao.associationType, 'BelongsTo');
        assert.strictEqual(ligacao.target, db.Aula);
    });

    // onDelete: 'CASCADE': ao excluir a aula, os materiais dela são excluídos junto.
    test('excluir a aula exclui os materiais dela (CASCADE)', () => {
        assert.strictEqual(db.Aula.associations.materiais.options.onDelete, 'CASCADE');
    });
});
