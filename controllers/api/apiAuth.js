// API - Autenticação. Espelha o postLogin do controllerUsuario (Entrega 1),
// mas em vez de guardar os dados na sessão, devolve um TOKEN JWT.
const db = require('../../config/db_sequelize');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

module.exports = {
    // POST /api/login   corpo: { "email": "...", "senha": "..." }
    async login(req, res) {
        try {
            const { email, senha } = req.body;
            if (!email || !senha) {
                return res.status(400).json({ erro: 'Informe email e senha.' });
            }
            // Mesma lógica da Entrega 1: busca pelo email e compara a senha com o hash usando bcrypt.compare.
            const usuario = await db.Usuario.findOne({ where: { email } });
            if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
                // 401 = credenciais erradas. Mesma mensagem para email ou senha, para não revelar quais emails existem.
                return res.status(401).json({ erro: 'Email ou senha inválidos.' });
            }

            // jwt.sign(conteudo, chaveSecreta, opcoes) cria o token.
            // O conteúdo (payload) fica dentro do token e volta em req.usuario a cada requisição (verificarToken).
            // Nunca coloque a senha no payload: o conteúdo do token pode ser lido por qualquer um (só não pode ser alterado).
            // expiresIn: '2h' -> depois de 2 horas o token deixa de valer e é preciso fazer login de novo.
            const token = jwt.sign(
                { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil },
                process.env.JWT_SECRET,
                { expiresIn: '2h' }
            );
            res.status(200).json({
                token,
                usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil }
            });
        } catch (err) {
            console.log(err);
            res.status(500).json({ erro: 'Erro interno do servidor.' });
        }
    }
};
