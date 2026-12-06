// Arquivo de rotas: liga cada URL (+ método HTTP) à função do controller que a atende.
const express = require('express');
const db = require('../config/db_sequelize');
const controllerUsuario = require('../controllers/controllerUsuario');
const controllerTurma = require('../controllers/controllerTurma');
const controllerAula = require('../controllers/controllerAula');
const controllerMaterial = require('../controllers/controllerMaterial');
const controllerMatricula = require('../controllers/controllerMatricula');
const controllerAluno = require('../controllers/controllerAluno');
const middlewares = require('../middlewares/middlewares');
const bcrypt = require('bcrypt');

// express.Router() cria um "mini-app" só de rotas, que depois é registrado no app.js com app.use().
const route = express.Router();

// sync() compara os models com o banco e cria as tabelas que ainda NÃO existem.
// Não apaga dados e não altera tabelas que já existem.
// Se mudar os campos de um model já criado, use uma vez sync({force: true}), que APAGA e recria
// todas as tabelas (perde os dados!), e depois volte para sync().
db.sequelize.sync().then(async () => {
    // findOrCreate procura um registro com o where; se não existir, cria com where + defaults.
    // Assim o primeiro admin é criado só uma vez, e não a cada vez que o servidor sobe.
    // Login inicial: admin@admin.com / 1234 
    await db.Usuario.findOrCreate({
        where: { email: 'admin@admin.com' },
        defaults: { nome: 'Administrador', senha: await bcrypt.hash('1234', 10), perfil: 'admin' }
    });
    console.log('Banco sincronizado');
});


module.exports = route;

//Home
// route.get(caminho, funcao) responde a requisições GET nesse caminho.
route.get("/home", function (req, res) {

    // req.session guarda dados do usuário entre uma requisição e outra (sessão do express-session).
    if (req.session.login) {
        // res.render('home') desenha a view views/home.handlebars dentro do layout main.
        res.render('home')
    }
    else
        // res.redirect('/') manda o navegador ir para outra URL (aqui, a tela de login).
        res.redirect('/');
});

//Controller Usuario
route.get("/", controllerUsuario.getLogin);
route.post("/login", controllerUsuario.postLogin);
route.get("/logout", controllerUsuario.getLogout);

// CRUD de usuários: só o admin. O middleware permitir('admin') roda ANTES do controller;
// se o perfil não for admin, a requisição para ali (403) e o controller nem é chamado.
route.get("/usuarioCreate", middlewares.permitir('admin'), controllerUsuario.getCreate);
route.post("/usuarioCreate", middlewares.permitir('admin'), controllerUsuario.postCreate);
route.get("/usuarioList", middlewares.permitir('admin'), controllerUsuario.getList);
route.get("/usuarioUpdate/:id", middlewares.permitir('admin'), controllerUsuario.getUpdate);
route.post("/usuarioUpdate", middlewares.permitir('admin'), controllerUsuario.postUpdate);
route.get("/usuarioDelete/:id", middlewares.permitir('admin'), controllerUsuario.getDelete);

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
