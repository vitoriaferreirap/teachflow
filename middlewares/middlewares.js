// Middlewares: funções que rodam ANTES do controller. Recebem (req, res, next):
// chamar next() deixa a requisição seguir; não chamar (ex.: redirecionar) interrompe o caminho.
const db = require('../config/db_sequelize');

module.exports = {
    // Registra no console cada requisição: URL + método + data.
    logRegister(req, res, next) {
        console.log(req.url + req.method + new Date())
        next();
    },
    // Controle de sessão (autenticação): só deixa passar quem está logado,
    // com exceção da tela de login (GET /) e do envio do login (POST /login).
    sessionControl(req, res, next) {
        if (req.session.login != undefined) {
            // res.locals são variáveis que ficam disponíveis em TODAS as views desta requisição.
            // O layout usa {{login}} para mostrar o nome e {{admin}}, {{professora}} e {{aluno}} para montar o menu.
            res.locals.login = req.session.login;
            res.locals.perfil = req.session.perfil; // mostrado ao lado do nome, na barra de navegação
            res.locals.admin = req.session.perfil == 'admin';
            res.locals.professora = req.session.perfil == 'professora';
            res.locals.aluno = req.session.perfil == 'aluno';
            // O Handlebars não tem "ou" no {{#if}}, então já mandamos pronto:
            // podeGerenciar = admin OU professora (quem gerencia turmas, aulas, materiais e matrículas).
            res.locals.podeGerenciar = res.locals.admin || res.locals.professora;
            next();
        }
        else if ((req.url == '/') && (req.method == 'GET')) next();
        else if ((req.url == '/login') && (req.method == 'POST')) next();
        else res.redirect('/');
    },
    // Controle de permissão (autorização): decide se o perfil logado pode acessar a rota.
    // Recebe os perfis permitidos e DEVOLVE um middleware. Uso nas rotas:
    //   route.get("/usuarioList", middlewares.permitir('admin'), controllerUsuario.getList);
    // "...perfis" (parâmetro rest) junta todos os argumentos em um array: permitir('admin', 'professora').
    // A função de dentro "lembra" desse array mesmo depois (isso se chama closure).
    permitir(...perfis) {
        return function (req, res, next) {
            // includes() verifica se o perfil da sessão está na lista de perfis permitidos.
            if (perfis.includes(req.session.perfil)) {
                next();
            } else {
                // res.status(403) = "Proibido": está logado, mas não tem permissão.
                res.status(403).render('acessoNegado');
            }
        };
    },
    // Permissão do aluno em UMA turma: só deixa abrir /minhasTurmas/:id se o aluno logado
    // estiver matriculado nessa turma. Sem isso, um aluno poderia trocar o número na URL
    // e ver as aulas de uma turma que não é dele.
    // É async porque precisa consultar o banco (tabela intermediária matriculas) antes de decidir.
    async alunoMatriculado(req, res, next) {
        // O admin tem acesso a todas as telas: pode ver qualquer turma (só leitura), sem matrícula.
        if (req.session.perfil == 'admin') return next();
        try {
            // findOne na tabela intermediária: existe a linha (aluno logado, turma da URL)?
            const matricula = await db.Matricula.findOne({
                where: { aluno_id: req.session.usuarioId, turma_id: req.params.id }
            });
            if (matricula) {
                next();
            } else {
                res.status(403).render('acessoNegado');
            }
        } catch (err) {
            // Ex.: /minhasTurmas/abc (id que não é número) gera erro no banco: também nega o acesso.
            console.log(err);
            res.status(403).render('acessoNegado');
        }
    }
};
