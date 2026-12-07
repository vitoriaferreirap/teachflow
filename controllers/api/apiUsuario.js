// API - Usuários. Espelha o controllerUsuario (Entrega 1): mesmos models e regras,
// mas responde JSON com o código HTTP certo em vez de renderizar telas.
//
//   Entrega 1 (MVC)                         Entrega 2 (API REST)
//   GET  /usuarioList         getList   ->  GET    /api/usuarios       listar
//   (não tinha)                         ->  GET    /api/usuarios/:id   buscar
//   POST /usuarioCreate       postCreate->  POST   /api/usuarios       criar
//   POST /usuarioUpdate       postUpdate->  PUT    /api/usuarios/:id   atualizar
//   GET  /usuarioDelete/:id   getDelete ->  DELETE /api/usuarios/:id   excluir
const db = require('../../config/db_sequelize');
const bcrypt = require('bcrypt');
const responderErro = require('./responderErro');
const pegarCampos = require('./pegarCampos');

// Colunas devolvidas: a senha (hash) NUNCA sai na resposta.
const COLUNAS = ['id', 'nome', 'email', 'perfil', 'createdAt', 'updatedAt'];

// Remove a senha de um usuário antes de responder.
function semSenha(usuario) {
    const { senha, ...resto } = usuario.toJSON();
    return resto;
}

module.exports = {
    async listar(req, res) {
        try {
            // A professora vê só os alunos; o admin vê todos. req.usuario vem do token (verificarToken).
            const where = req.usuario.perfil == 'professora' ? { perfil: 'aluno' } : {};
            const usuarios = await db.Usuario.findAll({ where, attributes: COLUNAS, order: [['nome', 'ASC']] });
            // res.json() envia o array como JSON. Status 200 (OK) é o padrão.
            res.json(usuarios);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async buscar(req, res) {
        try {
            const usuario = await db.Usuario.findByPk(req.params.id, { attributes: COLUNAS });
            // 404 = Não encontrado: o id não existe.
            if (!usuario) return res.status(404).json({ erro: 'Usuário não encontrado.' });
            res.json(usuario);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async criar(req, res) {
        try {
            const dados = pegarCampos(req.body, ['nome', 'email', 'senha', 'perfil']);
            if (!dados.senha) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: ['senha é obrigatória'] });
            // Regra de dado: o que a professora cadastra é sempre aluno, mesmo que envie outro perfil.
            if (req.usuario.perfil == 'professora') dados.perfil = 'aluno';
            // Mesmo bcrypt.hash da Entrega 1: a senha é guardada como hash, nunca como texto.
            dados.senha = await bcrypt.hash(dados.senha, 10);
            const usuario = await db.Usuario.create(dados);
            // 201 = Criado. Devolve o registro criado (com o id gerado), sem a senha.
            res.status(201).json(semSenha(usuario));
        } catch (err) {
            responderErro(res, err); // email repetido -> 409; perfil inválido -> 400
        }
    },
    async atualizar(req, res) {
        try {
            const usuario = await db.Usuario.findByPk(req.params.id);
            if (!usuario) return res.status(404).json({ erro: 'Usuário não encontrado.' });

            // Só os campos enviados são alterados. Senha só muda se vier preenchida (como na Entrega 1).
            const dados = pegarCampos(req.body, ['nome', 'email', 'perfil']);
            // A professora não muda o perfil do aluno (não dá para promovê-lo a professora ou admin).
            if (req.usuario.perfil == 'professora') dados.perfil = 'aluno';
            if (req.body.senha) dados.senha = await bcrypt.hash(req.body.senha, 10);

            // instancia.update(dados) roda as validações do model e faz o UPDATE só desse registro.
            await usuario.update(dados);
            res.json(semSenha(usuario));
        } catch (err) {
            responderErro(res, err);
        }
    },
    async excluir(req, res) {
        try {
            // destroy devolve quantos registros apagou: 0 = o id não existia.
            const apagados = await db.Usuario.destroy({ where: { id: req.params.id } });
            if (!apagados) return res.status(404).json({ erro: 'Usuário não encontrado.' });
            // 204 = Sem conteúdo: deu certo e não há nada para devolver. end() encerra a resposta sem corpo.
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    }
};
