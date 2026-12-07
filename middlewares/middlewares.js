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
            res.locals.perfil = req.session.perfil; // usado na classe da etiqueta (badge-professora, badge-aluno...)
            // Texto do perfil mostrado ao lado do nome, no menu (ex.: 'professora' aparece como "professor(a)")
            res.locals.perfilTexto = db.Usuario.TEXTO_PERFIL[req.session.perfil];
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
    },
    // Permissão sobre UM usuário (ver pelo id, editar ou excluir). Usado no MVC e na API.
    //   admin      -> pode gerenciar qualquer usuário;
    //   professora -> só usuários com perfil aluno (admin e professora: 403).
    // Vem DEPOIS do permitir('admin', 'professora') nas rotas: aqui só se decide sobre o usuário alvo.
    // É async porque precisa buscar no banco o perfil do usuário alvo.
    async podeGerenciarUsuario(req, res, next) {
        // Na API, quem está logado vem do token (req.usuario, preenchido pelo verificarToken).
        // No MVC, vem da sessão (req.session). Assim o mesmo middleware serve nos dois lugares.
        const ehApi = req.usuario != undefined;
        const perfilLogado = ehApi ? req.usuario.perfil : req.session.perfil;

        if (perfilLogado == 'admin') return next();

        // 403 no formato de cada lado: JSON na API, tela "Acesso negado" no MVC.
        function negar() {
            if (ehApi) res.status(403).json({ erro: 'O(a) professor(a) só pode gerenciar usuários com perfil aluno.' });
            else res.status(403).render('acessoNegado');
        }
        if (perfilLogado != 'professora') return negar();

        try {
            // O id do usuário alvo vem da URL (/usuarioUpdate/5, /api/usuarios/5)
            // ou do formulário de edição do MVC (POST /usuarioUpdate manda o id no corpo).
            const id = req.params.id || req.body.id;
            // attributes: só precisa do perfil para decidir
            const alvo = await db.Usuario.findByPk(id, { attributes: ['id', 'perfil'] });
            // Usuário que não existe: deixa o controller responder (404 na API, volta para a lista no MVC).
            if (!alvo) return next();
            if (alvo.perfil == 'aluno') next();
            else negar();
        } catch (err) {
            // Ex.: id que não é número (/api/usuarios/abc) gera erro no banco.
            console.log(err);
            if (ehApi) res.status(400).json({ erro: 'Id de usuário inválido.' });
            else res.status(403).render('acessoNegado');
        }
    }
};
