// ETAPA 5 - Model Aula e o relacionamento 1:N Turma -> Aulas.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

const valida = { titulo: 'Acordes básicos', descricao: 'Dó, Ré e Mi maiores', data: '2026-12-06', turma_id: 1 };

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

    // Título e data são obrigatórios.
    test('recusa aula sem título ou data', async () => {
        for (const campo of ['titulo', 'data']) {
            const dados = { ...valida };
            delete dados[campo];
            await assert.rejects(db.Aula.build(dados).validate(), 'deveria recusar sem ' + campo);
        }
    });

    // turma_id aceita null: é o estado da aula depois que a turma dela é excluída ("Sem turma").
    // (Criar e editar pelos controllers continua exigindo uma turma.)
    test('aceita aula sem turma (turma_id null)', async () => {
        await db.Aula.build({ ...valida, turma_id: null }).validate();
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

    // onDelete: 'SET NULL': ao excluir a turma, as aulas NÃO são excluídas; ficam com turma_id = null.
    test('excluir a turma deixa as aulas sem turma (SET NULL)', () => {
        assert.strictEqual(db.Turma.associations.aulas.options.onDelete, 'SET NULL');
        assert.strictEqual(db.Aula.associations.turma.options.onDelete, 'SET NULL');
    });

    // As matrículas continuam sendo apagadas junto com a turma (CASCADE).
    test('excluir a turma continua excluindo as matrículas (CASCADE)', () => {
        assert.strictEqual(db.Turma.associations.alunos.options.onDelete, 'CASCADE');
        assert.strictEqual(db.Matricula.associations.turma.options.onDelete, 'CASCADE');
    });
});
