// Middlewares da API REST (Entrega 2). Fazem o mesmo papel dos middlewares da Entrega 1,
// mas com TOKEN em vez de sessão, e respondendo JSON em vez de redirecionar ou renderizar uma tela.
//
//   Entrega 1 (MVC)                      Entrega 2 (API)
//   sessionControl (req.session)    ->   verificarToken (cabeçalho Authorization)
//   permitir(...perfis)             ->   permitir(...perfis)    (lê o perfil de req.usuario)
//   alunoMatriculado                ->   alunoMatriculado       (lê o id de req.usuario)
const jwt = require('jsonwebtoken');
const db = require('../config/db_sequelize');

module.exports = {
    // Autenticação: confere se a requisição trouxe um token válido.
    // O cliente manda o token no cabeçalho:  Authorization: Bearer <token>
    verificarToken(req, res, next) {
        const cabecalho = req.headers.authorization || '';
        // split(' ') separa "Bearer" do token: ['Bearer', 'eyJhbGci...']
        const [tipo, token] = cabecalho.split(' ');
        if (tipo != 'Bearer' || !token) {
            // 401 = Não autenticado: não mandou token (ou mandou no formato errado).
            return res.status(401).json({ erro: 'Token não informado. Envie o cabeçalho Authorization: Bearer <token>.' });
        }
        try {
            // jwt.verify confere a assinatura com a chave secreta e se o token não expirou.
            // Se estiver tudo certo, devolve o conteúdo (payload) que foi gravado no login: { id, nome, perfil }.
            req.usuario = jwt.verify(token, process.env.JWT_SECRET);
            next();
        } catch (err) {
            // Token alterado, assinado com outra chave ou expirado.
            return res.status(401).json({ erro: 'Token inválido ou expirado. Faça login novamente.' });
        }
    },

    // Autorização: mesma ideia do permitir() da Entrega 1, mas lendo o perfil que veio DENTRO do token.
    permitir(...perfis) {
        return function (req, res, next) {
            if (req.usuario && perfis.includes(req.usuario.perfil)) {
                next();
            } else {
                // 403 = Proibido: está autenticado, mas o perfil não tem permissão.
                res.status(403).json({ erro: 'Seu perfil não tem permissão para acessar este recurso.' });
            }
        };
    },

    // O aluno só acessa uma turma em que está matriculado (o admin acessa todas).
    // Mesma regra do alunoMatriculado da Entrega 1, usando o id que veio no token.
    async alunoMatriculado(req, res, next) {
        if (req.usuario.perfil == 'admin') return next();
        try {
            const matricula = await db.Matricula.findOne({
                where: { aluno_id: req.usuario.id, turma_id: req.params.id }
            });
            if (matricula) return next();
            res.status(403).json({ erro: 'Você não está matriculado nesta turma.' });
        } catch (err) {
            res.status(400).json({ erro: 'Id de turma inválido.' });
        }
    }
};
