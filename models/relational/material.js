// Model Material: representa a tabela "materiais" no banco (links de PDF ou vídeo de uma aula).
module.exports = (sequelize, Sequelize) => {
    const Material = sequelize.define('material', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        titulo: {
            type: Sequelize.STRING, allowNull: false
        },
        tipo: {
            // validate.isIn: só aceita 'pdf' ou 'video'.
            type: Sequelize.STRING, allowNull: false,
            validate: { isIn: [['pdf', 'video']] }
        },
        url: {
            // validate.isUrl: recusa textos que não são links (ex.: "meu arquivo").
            type: Sequelize.STRING, allowNull: false,
            validate: { isUrl: true }
        },
        aula_id: {
            // Chave estrangeira (FK): id da aula a que o material pertence.
            type: Sequelize.INTEGER, allowNull: false
        }
    }, {
        // O Sequelize põe o nome no plural em INGLÊS ('material' viraria 'materials').
        // tableName define o nome exato da tabela no banco.
        tableName: 'materiais'
    });
    return Material;
}
