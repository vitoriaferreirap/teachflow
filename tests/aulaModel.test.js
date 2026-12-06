// ETAPA 5 - Model Aula e o relacionamento 1:N Turma -> Aulas.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

const valida = { titulo: 'Present Simple', descricao: 'Verbos no presente', data: '2026-12-06', turma_id: 1 };

describe('Model Aula', () => {

    // Uma aula com título, data e turma passa na validação.
    test('aceita uma aula válida', async () => {
        await db.Aula.build(valida).validate();
    });

    // A descrição é opcional.
    test('aceita aula sem descrição', async () => {
        const { descricao, ...semDescricao } = valida;
        await db.Aula.build(semDescricao).validate();
    });

    // Título, data e turma são obrigatórios.
    test('recusa aula sem título, data ou turma', async () => {
        for (const campo of ['titulo', 'data', 'turma_id']) {
            const dados = { ...valida };
            delete dados[campo];
            await assert.rejects(db.Aula.build(dados).validate(), 'deveria recusar sem ' + campo);
        }
    });

    // Um texto que não é data é recusado (validate: isDate).
    test('recusa data inválida', async () => {
        await assert.rejects(db.Aula.build({ ...valida, data: 'amanhã' }).validate());
    });
});

describe('Relacionamento 1:N Turma -> Aulas', () => {

    // Turma.hasMany(Aula): a turma "tem muitas" aulas, ligadas pela FK turma_id.
    test('Turma tem muitas aulas (hasMany) pela FK turma_id', () => {
        const ligacao = db.Turma.associations.aulas;
        assert.strictEqual(ligacao.associationType, 'HasMany');
        assert.strictEqual(ligacao.foreignKey, 'turma_id');
    });

    // Aula.belongsTo(Turma): cada aula "pertence a" uma turma (apelido "turma").
    test('Aula pertence a uma turma (belongsTo)', () => {
        const ligacao = db.Aula.associations.turma;
        assert.strictEqual(ligacao.associationType, 'BelongsTo');
        assert.strictEqual(ligacao.target, db.Turma);
    });

    // onDelete: 'CASCADE': ao excluir a turma, as aulas dela são excluídas junto.
    test('excluir a turma exclui as aulas dela (CASCADE)', () => {
        assert.strictEqual(db.Turma.associations.aulas.options.onDelete, 'CASCADE');
    });
});
