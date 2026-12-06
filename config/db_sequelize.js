// Configuração do banco de dados relacional (PostgreSQL) usando o Sequelize (ORM).
// Um ORM permite trabalhar com as tabelas como se fossem objetos JavaScript.
const Sequelize = require('sequelize');

// new Sequelize(nomeDoBanco, usuario, senha, opcoes) cria a conexão com o banco.
// Os dados vêm do arquivo .env (lido no app.js com process.loadEnvFile()),
// assim a senha do banco não fica escrita no código. O banco precisa existir no PostgreSQL.
const sequelize = new Sequelize(process.env.PG_DATABASE, process.env.PG_USER, process.env.PG_PASSWORD, {
    host: process.env.PG_HOST,
    dialect: 'postgres'
  });

// O objeto "db" junta a conexão e todos os models, para os controllers
// usarem com um único require('../config/db_sequelize').
var db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

// Cada arquivo de model exporta uma função que recebe a conexão e devolve o model.
db.Usuario = require('../models/relational/usuario.js')(sequelize, Sequelize);
db.Turma = require('../models/relational/turma.js')(sequelize, Sequelize);
db.Aula = require('../models/relational/aula.js')(sequelize, Sequelize);

// ===== RELACIONAMENTOS =====

// 1:N - Professora (usuario) -> Turmas: uma professora tem várias turmas; cada turma tem uma professora.
// hasMany: "Usuario tem muitas Turmas". Cria a FK professora_id na tabela turmas.
//   onDelete: 'CASCADE' -> se a professora for excluída, as turmas dela são excluídas junto.
// belongsTo: "Turma pertence a um Usuario". Permite buscar a turma já com a professora
//   (findAll({ include: 'professora' })).
// "as" dá um apelido para a ligação, usado no include e nas views (turma.professora.nome).
db.Usuario.hasMany(db.Turma, { foreignKey: 'professora_id', as: 'turmas', onDelete: 'CASCADE' });
db.Turma.belongsTo(db.Usuario, { foreignKey: 'professora_id', as: 'professora', onDelete: 'CASCADE' });

// 1:N - Turma -> Aulas: uma turma tem várias aulas; cada aula pertence a uma turma.
// Mesma ideia do relacionamento acima, agora pela FK turma_id.
//   onDelete: 'CASCADE' -> excluir a turma exclui as aulas dela.
db.Turma.hasMany(db.Aula, { foreignKey: 'turma_id', as: 'aulas', onDelete: 'CASCADE' });
db.Aula.belongsTo(db.Turma, { foreignKey: 'turma_id', as: 'turma', onDelete: 'CASCADE' });

// Os próximos relacionamentos (materiais e matrículas) serão definidos aqui nas próximas etapas.

module.exports = db;
