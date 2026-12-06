// ETAPA 7 - Model Matricula (tabela intermediária) e o relacionamento N:N Alunos <-> Turmas.
const { describe, test } = require('node:test');
const assert = require('node:assert');
const db = require('../config/db_sequelize');

describe('Model Matricula', () => {

    // Uma matrícula com aluno e turma passa na validação.
    test('aceita uma matrícula com aluno e turma', async () => {
        await db.Matricula.build({ aluno_id: 1, turma_id: 1 }).validate();
    });

    // Aluno e turma são obrigatórios.
    test('recusa matrícula sem aluno ou sem turma', async () => {
        await assert.rejects(db.Matricula.build({ turma_id: 1 }).validate());
        await assert.rejects(db.Matricula.build({ aluno_id: 1 }).validate());
    });

    // Existe um índice único em (aluno_id, turma_id): o mesmo aluno não entra duas vezes na mesma turma.
    test('tem índice único em (aluno_id, turma_id)', () => {
        const indice = db.Matricula.options.indexes.find(i => i.unique);
        assert.deepStrictEqual(indice.fields, ['aluno_id', 'turma_id']);
    });
});

describe('Relacionamento N:N Alunos <-> Turmas', () => {

    // Usuario.belongsToMany(Turma) através de Matricula: o aluno tem várias turmas (apelido turmasMatriculadas).
    test('Usuario pertence a muitas turmas através de Matricula', () => {
        const ligacao = db.Usuario.associations.turmasMatriculadas;
        assert.strictEqual(ligacao.associationType, 'BelongsToMany');
        assert.strictEqual(ligacao.through.model, db.Matricula);
        assert.strictEqual(ligacao.foreignKey, 'aluno_id');
        assert.strictEqual(ligacao.otherKey, 'turma_id');
    });

    // Turma.belongsToMany(Usuario) através de Matricula: a turma tem vários alunos (apelido alunos).
    test('Turma pertence a muitos alunos através de Matricula', () => {
        const ligacao = db.Turma.associations.alunos;
        assert.strictEqual(ligacao.associationType, 'BelongsToMany');
        assert.strictEqual(ligacao.through.model, db.Matricula);
        assert.strictEqual(ligacao.foreignKey, 'turma_id');
        assert.strictEqual(ligacao.otherKey, 'aluno_id');
    });

    // O N:N não conflita com o 1:N da professora: são duas ligações diferentes entre Usuario e Turma.
    test('o N:N (turmasMatriculadas) é separado do 1:N da professora (turmas)', () => {
        assert.strictEqual(db.Usuario.associations.turmas.associationType, 'HasMany');
        assert.strictEqual(db.Usuario.associations.turmasMatriculadas.associationType, 'BelongsToMany');
    });

    // A matrícula também liga direto ao aluno e à turma (usado na lista de matrículas).
    test('Matricula pertence a um aluno e a uma turma (belongsTo)', () => {
        assert.strictEqual(db.Matricula.associations.aluno.target, db.Usuario);
        assert.strictEqual(db.Matricula.associations.turma.target, db.Turma);
    });
});
