// API - Matrículas (tabela intermediária do N:N aluno <-> turma). Espelha o controllerMatricula (Entrega 1).
// Rotas: GET/POST /api/matriculas e GET/PUT/DELETE /api/matriculas/:id.
const db = require('../../config/db_sequelize');
const responderErro = require('./responderErro');
const pegarCampos = require('./pegarCampos');

// Cada matrícula vem com o aluno e a turma (include com array, como na Entrega 1).
const INCLUIR = [
    { model: db.Usuario, as: 'aluno', attributes: ['id', 'nome', 'email'] },
    { model: db.Turma, as: 'turma', attributes: ['id', 'nome'] }
];

// Mesma regra de negócio da Entrega 1: só usuários com perfil aluno podem ser matriculados.
async function ehAluno(id) {
    const usuario = await db.Usuario.findOne({ where: { id: id, perfil: 'aluno' } });
    return usuario != null;
}
const ERRO_ALUNO = { erro: 'Dados inválidos.', detalhes: ['aluno_id precisa ser de um usuário com perfil aluno'] };

module.exports = {
    async listar(req, res) {
        try {
            const matriculas = await db.Matricula.findAll({ include: INCLUIR, order: [['id', 'ASC']] });
            res.json(matriculas);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async buscar(req, res) {
        try {
            const matricula = await db.Matricula.findByPk(req.params.id, { include: INCLUIR });
            if (!matricula) return res.status(404).json({ erro: 'Matrícula não encontrada.' });
            res.json(matricula);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async criar(req, res) {
        try {
            const dados = pegarCampos(req.body, ['aluno_id', 'turma_id']);
            if (!(await ehAluno(dados.aluno_id))) return res.status(400).json(ERRO_ALUNO);
            const matricula = await db.Matricula.create(dados);
            res.status(201).json(matricula);
        } catch (err) {
            responderErro(res, err); // mesmo aluno na mesma turma -> 409 (índice único)
        }
    },
    async atualizar(req, res) {
        try {
            const matricula = await db.Matricula.findByPk(req.params.id);
            if (!matricula) return res.status(404).json({ erro: 'Matrícula não encontrada.' });
            const dados = pegarCampos(req.body, ['aluno_id', 'turma_id']);
            if (dados.aluno_id !== undefined && !(await ehAluno(dados.aluno_id))) {
                return res.status(400).json(ERRO_ALUNO);
            }
            await matricula.update(dados);
            res.json(matricula);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async excluir(req, res) {
        try {
            const apagados = await db.Matricula.destroy({ where: { id: req.params.id } });
            if (!apagados) return res.status(404).json({ erro: 'Matrícula não encontrada.' });
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    }
};
