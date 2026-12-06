// Model Matricula: representa a tabela intermediária "matriculas" do relacionamento N:N
// entre alunos (usuarios) e turmas. Cada linha diz: "o aluno X está matriculado na turma Y".
module.exports = (sequelize, Sequelize) => {
    const Matricula = sequelize.define('matricula', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        aluno_id: {
            // FK para usuarios: o aluno matriculado.
            type: Sequelize.INTEGER, allowNull: false
        },
        turma_id: {
            // FK para turmas: a turma em que ele está matriculado.
            type: Sequelize.INTEGER, allowNull: false
        }
    }, {
        // indexes com unique: true cria uma regra no banco que impede repetir o mesmo par
        // (aluno_id, turma_id): o mesmo aluno não pode ser matriculado duas vezes na mesma turma.
        indexes: [{ unique: true, fields: ['aluno_id', 'turma_id'] }]
    });
    return Matricula;
}
