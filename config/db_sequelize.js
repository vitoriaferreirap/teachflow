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
db.Material = require('../models/relational/material.js')(sequelize, Sequelize);
db.Matricula = require('../models/relational/matricula.js')(sequelize, Sequelize);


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
//   onDelete: 'SET NULL' -> excluir a turma NÃO apaga as aulas: o banco coloca turma_id = null
//   e a aula fica "Sem turma" (as aulas e os materiais são conteúdo da professora e podem ser reaproveitados).
db.Turma.hasMany(db.Aula, { foreignKey: 'turma_id', as: 'aulas', onDelete: 'SET NULL' });
db.Aula.belongsTo(db.Turma, { foreignKey: 'turma_id', as: 'turma', onDelete: 'SET NULL' });

// 1:N - Aula -> Materiais: uma aula tem vários materiais; cada material pertence a uma aula.
//   onDelete: 'CASCADE' -> excluir a aula exclui os materiais dela.
//   (E como a turma também apaga as aulas em cascata: excluir a turma apaga aulas E materiais.)
db.Aula.hasMany(db.Material, { foreignKey: 'aula_id', as: 'materiais', onDelete: 'CASCADE' });
db.Material.belongsTo(db.Aula, { foreignKey: 'aula_id', as: 'aula', onDelete: 'CASCADE' });

// N:N - Alunos (usuarios) <-> Turmas, pela tabela intermediária matriculas.
// Um aluno pode estar em várias turmas, e uma turma tem vários alunos.
// belongsToMany liga os dois lados "através" (through) do model Matricula:
//   foreignKey = coluna da matrícula que aponta para ESTE model; otherKey = coluna que aponta para o OUTRO.
//   "as" precisa ser diferente de "turmas" (já usado no 1:N da professora).
// Com isso dá para buscar, por exemplo, uma turma com seus alunos: findByPk(id, { include: 'alunos' }).
// Excluir o aluno ou a turma apaga as matrículas deles (onDelete: 'CASCADE').
db.Usuario.belongsToMany(db.Turma, { through: db.Matricula, foreignKey: 'aluno_id', otherKey: 'turma_id', as: 'turmasMatriculadas', onDelete: 'CASCADE' });
db.Turma.belongsToMany(db.Usuario, { through: db.Matricula, foreignKey: 'turma_id', otherKey: 'aluno_id', as: 'alunos', onDelete: 'CASCADE' });

// Ligações diretas com a tabela intermediária, para o CRUD de matrículas:
// a lista de matrículas mostra o nome do aluno e da turma (include 'aluno' e 'turma').
db.Matricula.belongsTo(db.Usuario, { foreignKey: 'aluno_id', as: 'aluno', onDelete: 'CASCADE' });
db.Matricula.belongsTo(db.Turma, { foreignKey: 'turma_id', as: 'turma', onDelete: 'CASCADE' });

module.exports = db;
