// Controller de Usuário: recebe as requisições das rotas de usuário, usa o model
// (db.Usuario) para ler/gravar no banco e responde renderizando uma view ou redirecionando.
const db = require('../config/db_sequelize');
const bcrypt = require('bcrypt');

// Monta a lista de perfis para o <select> dos formulários, marcando o perfil atual
// como "selecionado" (o Handlebars não compara valores sozinho, então já mandamos pronto).
function listaPerfis(perfilAtual) {
    // valor: o que vai para o banco; texto: o que aparece na tela (ex.: 'professora' -> "professor(a)")
    return ['admin', 'professora', 'aluno'].map(p => ({ valor: p, texto: db.Usuario.TEXTO_PERFIL[p], selecionado: p == perfilAtual }));
}

module.exports = {
    async getLogin(req, res) {
        // layout: 'noMenu.handlebars' troca o layout padrão (main) pelo layout sem menu.
        res.render('usuario/login', { layout: 'noMenu.handlebars' });
    },
    async getLogout(req, res) {
        // req.session.destroy() apaga a sessão: o usuário deixa de estar logado.
        req.session.destroy();
        res.redirect('/');
    },
    async postLogin(req, res) {
        try {
            // findOne({ where }) busca o PRIMEIRO registro que atende à condição, ou null se não achar.
            // Buscamos só pelo email, porque a senha no banco está criptografada (hash).
            const usuario = await db.Usuario.findOne({ where: { email: req.body.email } });

            // ===== bcrypt.compare =====
            // bcrypt.compare(senhaDigitada, hashDoBanco) criptografa a senha digitada do mesmo jeito
            // e compara com o hash salvo. Devolve true se for a mesma senha.
            // Não dá para "descriptografar" o hash: o bcrypt só consegue comparar.
            if (usuario && await bcrypt.compare(req.body.senha, usuario.senha)) {
                // req.session guarda dados entre requisições. A partir daqui o usuário está logado.
                // O middleware sessionControl usa esses dados em todas as próximas requisições.
                req.session.login = usuario.nome;
                req.session.usuarioId = usuario.id;   // vai ser usado para mostrar as turmas do aluno
                req.session.perfil = usuario.perfil;  // vai ser usado nos middlewares de permissão
                res.redirect('/home');
            } else {
                // Mesma mensagem para email ou senha errados, para não revelar quais emails existem.
                res.render('usuario/login', { layout: 'noMenu.handlebars', erro: 'Email ou senha inválidos.' });
            }
        } catch (err) {
            console.log(err);
            res.redirect('/');
        }
    },
    async getCreate(req, res) {
        res.render('usuario/usuarioCreate', { perfis: listaPerfis() });
    },
    async postCreate(req, res) {
        try {
            const { nome, email, senha } = req.body;
            // Regra de DADO (não de acesso): a professora só cadastra alunos. O perfil é decidido aqui no
            // servidor, então mesmo que alguém altere o formulário e envie "admin", grava "aluno".
            const perfil = req.session.perfil == 'admin' ? req.body.perfil : 'aluno';

            // ===== bcrypt.hash =====
            // bcrypt.hash(senha, 10) transforma a senha em um hash (texto embaralhado) antes de salvar.
            // O 10 é o "custo": quantas rodadas de embaralhamento. Quanto maior, mais seguro e mais lento.
            // O bcrypt também adiciona um "salt" aleatório, então a mesma senha gera hashes diferentes.
            const senhaHash = await bcrypt.hash(senha, 10);

            // create(objeto) faz um INSERT na tabela com os campos informados.
            await db.Usuario.create({ nome, email, senha: senhaHash, perfil });
            res.redirect('/usuarioList');
        } catch (err) {
            console.log(err);
            // SequelizeUniqueConstraintError acontece quando o email já existe (unique: true no model).
            const erro = err.name == 'SequelizeUniqueConstraintError' ? 'Este email já está cadastrado.' : 'Erro ao cadastrar usuário.';
            res.render('usuario/usuarioCreate', { erro, usuario: req.body, perfis: listaPerfis(req.body.perfil) });
        }
    },
    async getList(req, res) {
        try {
            // findAll() faz um SELECT e devolve todos os registros.
            // attributes escolhe as colunas (a senha fica de fora); order ordena por nome.
            // A professora vê só os alunos (WHERE perfil = 'aluno'); o admin vê todos (where vazio).
            const where = req.session.perfil == 'professora' ? { perfil: 'aluno' } : {};
            const usuarios = await db.Usuario.findAll({
                where: where,
                attributes: ['id', 'nome', 'email', 'perfil'],
                order: [['nome', 'ASC']]
            });
            // toJSON() transforma cada objeto do Sequelize em um objeto simples, que o Handlebars consegue ler.
            // perfilTexto: o perfil como aparece na tela ("professor(a)" em vez de 'professora')
            res.render('usuario/usuarioList', {
                usuarios: usuarios.map(user => ({ ...user.toJSON(), perfilTexto: db.Usuario.TEXTO_PERFIL[user.perfil] }))
            });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getUpdate(req, res) {
        try {
            // findByPk(id) busca um registro pela chave primária (Primary Key). req.params.id vem da URL (/usuarioUpdate/:id).
            const usuario = await db.Usuario.findByPk(req.params.id);
            if (!usuario) return res.redirect('/usuarioList');
            res.render('usuario/usuarioUpdate', { usuario: usuario.toJSON(), perfis: listaPerfis(usuario.perfil) });
        } catch (err) {
            console.log(err);
            res.redirect('/usuarioList');
        }
    },
    async postUpdate(req, res) {
        try {
            const { id, nome, email, senha } = req.body;
            // Mesma regra de dado do cadastro: a professora não consegue transformar um aluno em
            // professora ou admin. (Quem garante que o alvo é aluno é o middleware podeGerenciarUsuario.)
            const perfil = req.session.perfil == 'admin' ? req.body.perfil : 'aluno';
            const dados = { nome, email, perfil };

            // Se o campo senha veio vazio, a senha atual é mantida.
            // Se veio preenchido, gera um novo hash com bcrypt.hash (mesma explicação do postCreate).
            if (senha) {
                dados.senha = await bcrypt.hash(senha, 10);
            }

            // update(dados, { where }) faz um UPDATE nos registros que atendem ao where.
            await db.Usuario.update(dados, { where: { id: id } });
            res.redirect('/usuarioList');
        } catch (err) {
            console.log(err);
            const erro = err.name == 'SequelizeUniqueConstraintError' ? 'Este email já está cadastrado.' : 'Erro ao editar usuário.';
            res.render('usuario/usuarioUpdate', { erro, usuario: req.body, perfis: listaPerfis(req.body.perfil) });
        }
    },
    async getDelete(req, res) {
        try {
            // destroy({ where }) faz um DELETE dos registros que atendem ao where.
            await db.Usuario.destroy({ where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/usuarioList');
    }
}
