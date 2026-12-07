// Arquivo de rotas: liga cada URL (+ método HTTP) à função do controller que a atende.
const express = require('express');
const db = require('../config/db_sequelize');
const controllerUsuario = require('../controllers/controllerUsuario');
const controllerTurma = require('../controllers/controllerTurma');
const controllerAula = require('../controllers/controllerAula');
const controllerMaterial = require('../controllers/controllerMaterial');
const controllerMatricula = require('../controllers/controllerMatricula');
const controllerAluno = require('../controllers/controllerAluno');
const controllerHome = require('../controllers/controllerHome');
const middlewares = require('../middlewares/middlewares');
const bcrypt = require('bcrypt');

// express.Router() cria um "mini-app" só de rotas, que depois é registrado no app.js com app.use().
const route = express.Router();

// sync() compara os models com o banco e cria as tabelas que ainda NÃO existem.
// Não apaga dados e não altera tabelas que já existem.
// Se mudar os campos de um model já criado, use uma vez sync({force: true}), que APAGA e recria
// todas as tabelas (perde os dados!), e depois volte para sync().
// A tabela "aulas" mudou depois de já existir no banco, e o sync() não altera tabelas existentes.
// Esta função ajusta só o que falta, sem apagar nenhum dado:
//   1) adiciona as colunas do aviso de remarcação (data_anterior, confirmados, recusados);
//   2) troca a regra de exclusão da turma de CASCADE para SET NULL (as aulas ficam "Sem turma").
// Num banco novo, o sync() já cria tudo certo e esta função não muda nada.
async function ajustarTabelaAulas() {
    // getQueryInterface() dá acesso a comandos de estrutura do banco (criar/alterar tabelas e colunas).
    const qi = db.sequelize.getQueryInterface();
    // describeTable devolve as colunas que a tabela tem hoje no banco.
    const colunas = await qi.describeTable('aulas');
    // addColumn faz um ALTER TABLE aulas ADD COLUMN ...
    if (!colunas.data_anterior) await qi.addColumn('aulas', 'data_anterior', { type: db.Sequelize.DATEONLY, allowNull: true });
    if (!colunas.confirmados) await qi.addColumn('aulas', 'confirmados', { type: db.Sequelize.ARRAY(db.Sequelize.INTEGER), allowNull: false, defaultValue: [] });
    if (!colunas.recusados) await qi.addColumn('aulas', 'recusados', { type: db.Sequelize.ARRAY(db.Sequelize.INTEGER), allowNull: false, defaultValue: [] });

    // sequelize.query() roda um comando SQL escrito à mão.
    // Aqui consulta no catálogo do PostgreSQL (information_schema) a regra de exclusão da FK aulas.turma_id.
    const [regra] = await db.sequelize.query(
        "SELECT delete_rule FROM information_schema.referential_constraints WHERE constraint_name = 'aulas_turma_id_fkey'"
    );
    if (regra.length > 0 && regra[0].delete_rule == 'CASCADE') {
        // DROP NOT NULL: a coluna passa a aceitar null.
        await db.sequelize.query('ALTER TABLE aulas ALTER COLUMN turma_id DROP NOT NULL');
        // Recria a chave estrangeira com ON DELETE SET NULL (não dá para só "editar" a regra de uma FK).
        await db.sequelize.query('ALTER TABLE aulas DROP CONSTRAINT aulas_turma_id_fkey');
        await db.sequelize.query('ALTER TABLE aulas ADD CONSTRAINT aulas_turma_id_fkey FOREIGN KEY (turma_id) REFERENCES turmas (id) ON DELETE SET NULL ON UPDATE CASCADE');
        console.log('Tabela aulas ajustada: excluir a turma agora deixa as aulas "Sem turma".');
    }
}

db.sequelize.sync().then(async () => {
    await ajustarTabelaAulas();
    // findOrCreate procura um registro com o where; se não existir, cria com where + defaults.
    // Assim o primeiro admin é criado só uma vez, e não a cada vez que o servidor sobe.
    // Login inicial: admin@admin.com com a senha da variável ADMIN_SENHA do .env.
    // A senha fica no .env (que não vai para o GitHub) e não escrita no código.
    // Ela só é usada quando o admin ainda não existe; depois, a senha muda pela tela de editar usuário.
    if (!process.env.ADMIN_SENHA) {
        console.log('Falta ADMIN_SENHA no .env: o admin inicial não foi criado.');
    } else {
        await db.Usuario.findOrCreate({
            where: { email: 'admin@admin.com' },
            defaults: { nome: 'Administrador', senha: await bcrypt.hash(process.env.ADMIN_SENHA, 10), perfil: 'admin' }
        });
    }
    console.log('Banco sincronizado');
});


module.exports = route;

//Home
// route.get(caminho, funcao) responde a requisições GET nesse caminho.
// A Home é um painel com números e próximas aulas, buscados no banco pelo controllerHome.
// Não precisa de permitir(): todo perfil logado vê a Home (o sessionControl já barra quem não logou).
route.get("/home", controllerHome.getHome);

//Controller Usuario
route.get("/", controllerUsuario.getLogin);
route.post("/login", controllerUsuario.postLogin);
route.get("/logout", controllerUsuario.getLogout);

// CRUD de usuários. Os middlewares rodam ANTES do controller; se algum negar (403),
// a requisição para ali e o controller nem é chamado.
// Admin: gerencia todos os usuários. Professora: só alunos.
// Listar e cadastrar: admin e professora (a lista e o perfil gravado são ajustados no controller).
// Abrir a edição, salvar e excluir: além do permitir, o podeGerenciarUsuario busca o usuário alvo
// e devolve 403 se a professora tentar mexer em um admin ou em uma professora.
route.get("/usuarioCreate", middlewares.permitir('admin', 'professora'), controllerUsuario.getCreate);
route.post("/usuarioCreate", middlewares.permitir('admin', 'professora'), controllerUsuario.postCreate);
route.get("/usuarioList", middlewares.permitir('admin', 'professora'), controllerUsuario.getList);
route.get("/usuarioUpdate/:id", middlewares.permitir('admin', 'professora'), middlewares.podeGerenciarUsuario, controllerUsuario.getUpdate);
route.post("/usuarioUpdate", middlewares.permitir('admin', 'professora'), middlewares.podeGerenciarUsuario, controllerUsuario.postUpdate);
route.get("/usuarioDelete/:id", middlewares.permitir('admin', 'professora'), middlewares.podeGerenciarUsuario, controllerUsuario.getDelete);

//Controller Turma
// CRUD de turmas: admin e professora. O aluno recebe 403.
route.get("/turmaCreate", middlewares.permitir('admin', 'professora'), controllerTurma.getCreate);
route.post("/turmaCreate", middlewares.permitir('admin', 'professora'), controllerTurma.postCreate);
route.get("/turmaList", middlewares.permitir('admin', 'professora'), controllerTurma.getList);
route.get("/turmaUpdate/:id", middlewares.permitir('admin', 'professora'), controllerTurma.getUpdate);
route.post("/turmaUpdate", middlewares.permitir('admin', 'professora'), controllerTurma.postUpdate);
route.get("/turmaDelete/:id", middlewares.permitir('admin', 'professora'), controllerTurma.getDelete);

//Controller Aula
// CRUD de aulas: admin e professora. (O aluno vê as aulas pela área do aluno, em /minhasTurmas.)
route.get("/aulaCreate", middlewares.permitir('admin', 'professora'), controllerAula.getCreate);
route.post("/aulaCreate", middlewares.permitir('admin', 'professora'), controllerAula.postCreate);
route.get("/aulaList", middlewares.permitir('admin', 'professora'), controllerAula.getList);
route.get("/aulaUpdate/:id", middlewares.permitir('admin', 'professora'), controllerAula.getUpdate);
route.post("/aulaUpdate", middlewares.permitir('admin', 'professora'), controllerAula.postUpdate);
route.get("/aulaDelete/:id", middlewares.permitir('admin', 'professora'), controllerAula.getDelete);
// Encerrar o aviso de remarcação de uma aula (a aula continua na data nova).
route.post("/aulaAvisoEncerrar/:id", middlewares.permitir('admin', 'professora'), controllerAula.postEncerrarAviso);

//Controller Material
// CRUD de materiais: admin e professora.
route.get("/materialCreate", middlewares.permitir('admin', 'professora'), controllerMaterial.getCreate);
route.post("/materialCreate", middlewares.permitir('admin', 'professora'), controllerMaterial.postCreate);
route.get("/materialList", middlewares.permitir('admin', 'professora'), controllerMaterial.getList);
route.get("/materialUpdate/:id", middlewares.permitir('admin', 'professora'), controllerMaterial.getUpdate);
route.post("/materialUpdate", middlewares.permitir('admin', 'professora'), controllerMaterial.postUpdate);
route.get("/materialDelete/:id", middlewares.permitir('admin', 'professora'), controllerMaterial.getDelete);

//Controller Matricula
// CRUD da tabela intermediária (N:N aluno <-> turma): admin e professora.
route.get("/matriculaCreate", middlewares.permitir('admin', 'professora'), controllerMatricula.getCreate);
route.post("/matriculaCreate", middlewares.permitir('admin', 'professora'), controllerMatricula.postCreate);
route.get("/matriculaList", middlewares.permitir('admin', 'professora'), controllerMatricula.getList);
route.get("/matriculaUpdate/:id", middlewares.permitir('admin', 'professora'), controllerMatricula.getUpdate);
route.post("/matriculaUpdate", middlewares.permitir('admin', 'professora'), controllerMatricula.postUpdate);
route.get("/matriculaDelete/:id", middlewares.permitir('admin', 'professora'), controllerMatricula.getDelete);

//Controller Aluno (área do aluno, só leitura)
// Os middlewares rodam em sequência, da esquerda para a direita:
// 1º permitir('aluno') confere o perfil; 2º alunoMatriculado confere se ele está nessa turma.
// O admin também entra (acesso a todas as telas): ele vê todas as turmas, como o aluno as veria.
route.get("/minhasTurmas", middlewares.permitir('aluno', 'admin'), controllerAluno.getMinhasTurmas);
route.get("/minhasTurmas/:id", middlewares.permitir('aluno', 'admin'), middlewares.alunoMatriculado, controllerAluno.getTurma);
// Resposta do aluno ao aviso de remarcação. Só o aluno responde: o admin apenas visualiza.
route.post("/minhasTurmas/:id/resposta", middlewares.permitir('aluno'), middlewares.alunoMatriculado, controllerAluno.postResposta);
