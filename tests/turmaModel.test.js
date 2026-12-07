// ETAPA 4 - Model Turma e o relacionamento 1:N Professora (usuario) -> Turmas.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

const valida = { nome: 'Violão Iniciante', descricao: 'Turma da manhã', professora_id: 1 };

describe('Model Turma', () => {

    // Uma turma com nome e professora passa na validação.
    test('aceita uma turma válida', async () => {
        await db.Turma.build(valida).validate();
    });

    // A descrição é opcional (allowNull: true).
    test('aceita turma sem descrição', async () => {
        await db.Turma.build({ nome: 'Violão Iniciante', professora_id: 1 }).validate();
    });

    // Nome e professora são obrigatórios (allowNull: false).
    test('recusa turma sem nome ou sem professora', async () => {
        for (const campo of ['nome', 'professora_id']) {
            const dados = { ...valida };
            delete dados[campo];
            await assert.rejects(db.Turma.build(dados).validate(), 'deveria recusar sem ' + campo);
        }
    });
});

describe('Relacionamento 1:N Professora -> Turmas', () => {

    // Usuario.hasMany(Turma): a professora "tem muitas" turmas, ligadas pela FK professora_id.
    test('Usuario tem muitas turmas (hasMany) pela FK professora_id', () => {
        const ligacao = db.Usuario.associations.turmas;
        assert.strictEqual(ligacao.associationType, 'HasMany');
        assert.strictEqual(ligacao.foreignKey, 'professora_id');
    });

    // Turma.belongsTo(Usuario): cada turma "pertence a" uma professora (apelido "professora").
    test('Turma pertence a uma professora (belongsTo)', () => {
        const ligacao = db.Turma.associations.professora;
        assert.strictEqual(ligacao.associationType, 'BelongsTo');
        assert.strictEqual(ligacao.target, db.Usuario);
    });

    // onDelete: 'CASCADE': ao excluir a professora, as turmas dela são excluídas junto.
    test('excluir a professora exclui as turmas dela (CASCADE)', () => {
        assert.strictEqual(db.Usuario.associations.turmas.options.onDelete, 'CASCADE');
    });
});
