// Model Aula: representa a tabela "aulas" no banco.
module.exports = (sequelize, Sequelize) => {
    const Aula = sequelize.define('aula', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        titulo: {
            type: Sequelize.STRING, allowNull: false
        },
        descricao: {
            type: Sequelize.TEXT, allowNull: true
        },
        data: {
            // DATEONLY guarda só a data (sem hora), no formato 'AAAA-MM-DD'.
            // validate.isDate recusa textos que não são datas.
            type: Sequelize.DATEONLY, allowNull: false,
            validate: { isDate: true }
        },
        turma_id: {
            // Chave estrangeira (FK): id da turma a que a aula pertence.
            type: Sequelize.INTEGER, allowNull: false
        }
    });
    return Aula;
}
