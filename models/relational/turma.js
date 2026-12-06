// Model Turma: representa a tabela "turmas" no banco.
module.exports = (sequelize, Sequelize) => {
    const Turma = sequelize.define('turma', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        nome: {
            type: Sequelize.STRING, allowNull: false
        },
        descricao: {
            // TEXT aceita textos longos; allowNull: true deixa o campo opcional.
            type: Sequelize.TEXT, allowNull: true
        },
        professora_id: {
            // Chave estrangeira (FK): guarda o id do usuário (perfil professora) responsável pela turma.
            // A ligação com a tabela usuarios é feita no db_sequelize.js (hasMany / belongsTo).
            type: Sequelize.INTEGER, allowNull: false
        }
    });
    return Turma;
}
