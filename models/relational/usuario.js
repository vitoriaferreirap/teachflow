// Model Usuario: representa a tabela "usuarios" no banco.
// sequelize.define(nome, campos) cria o model. O Sequelize coloca o nome no plural
// para a tabela ('usuario' -> 'usuarios') e cria sozinho as colunas createdAt e updatedAt.
module.exports = (sequelize, Sequelize) => {
    const Usuario = sequelize.define('usuario', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        nome: {
            type: Sequelize.STRING, allowNull: false
        },
        email: {
            // unique: true cria uma restrição no banco: não podem existir dois usuários com o mesmo email.
            type: Sequelize.STRING, allowNull: false, unique: true
        },
        senha: {
            // Guarda o HASH da senha gerado pelo bcrypt, nunca a senha digitada.
            type: Sequelize.STRING, allowNull: false
        },
        perfil: {
            // validate.isIn: o Sequelize só aceita um destes três valores.
            type: Sequelize.STRING, allowNull: false,
            validate: { isIn: [['admin', 'professora', 'aluno']] }
        }
    });
    // Como cada perfil aparece nas telas. O valor gravado no banco continua 'professora'
    // (nome da primeira versão do sistema); para o usuário ele aparece como "professor(a)".
    Usuario.TEXTO_PERFIL = { admin: 'admin', professora: 'professor(a)', aluno: 'aluno' };
    return Usuario;
}
