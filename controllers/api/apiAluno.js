// API - Área do aluno (só leitura). Espelha o controllerAluno (Entrega 1).
//   GET /api/minhas-turmas       -> turmas em que o aluno do token está matriculado (o admin vê todas)
//   GET /api/minhas-turmas/:id   -> a turma com aulas e materiais (o middleware alunoMatriculado confere a matrícula)
const db = require('../../config/db_sequelize');
const responderErro = require('./responderErro');

const INCLUIR_PROFESSORA = { model: db.Usuario, as: 'professora', attributes: ['id', 'nome'] };

module.exports = {
    async minhasTurmas(req, res) {
        try {
            // O admin não tem matrículas: vê todas as turmas (mesma regra da Entrega 1).
            if (req.usuario.perfil == 'admin') {
                return res.json(await db.Turma.findAll({ include: INCLUIR_PROFESSORA, order: [['nome', 'ASC']] }));
            }
            // N:N: busca o aluno do token (req.usuario.id) com include 'turmasMatriculadas' (belongsToMany).
            const aluno = await db.Usuario.findByPk(req.usuario.id, {
                include: {
                    model: db.Turma, as: 'turmasMatriculadas',
                    through: { attributes: [] },
                    include: INCLUIR_PROFESSORA
                },
                order: [[{ model: db.Turma, as: 'turmasMatriculadas' }, 'nome', 'ASC']]
            });
            res.json(aluno ? aluno.turmasMatriculadas : []);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async turma(req, res) {
        try {
            // Include aninhado: turma -> aulas -> materiais (aulas da mais recente para a mais antiga).
            const turma = await db.Turma.findByPk(req.params.id, {
                include: [
                    INCLUIR_PROFESSORA,
                    { model: db.Aula, as: 'aulas', include: { model: db.Material, as: 'materiais' } }
                ],
                order: [[{ model: db.Aula, as: 'aulas' }, 'data', 'DESC']]
            });
            if (!turma) return res.status(404).json({ erro: 'Turma não encontrada.' });
            res.json(turma);
        } catch (err) {
            responderErro(res, err);
        }
    }
};
