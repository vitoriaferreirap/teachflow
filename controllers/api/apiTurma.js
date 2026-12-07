// API - Turmas. Espelha o controllerTurma (Entrega 1). Rotas: GET/POST /api/turmas e GET/PUT/DELETE /api/turmas/:id.
// Extra da API: GET /api/turmas/:id/alunos -> alunos matriculados (usa o relacionamento N:N).
const db = require('../../config/db_sequelize');
const responderErro = require('./responderErro');
const pegarCampos = require('./pegarCampos');

// Junto com cada turma vem a professora (include do belongsTo 'professora').
const INCLUIR_PROFESSORA = { model: db.Usuario, as: 'professora', attributes: ['id', 'nome', 'email'] };

// Mesma regra de negócio da Entrega 1: a responsável precisa ter perfil professora.
async function ehProfessora(id) {
    const usuario = await db.Usuario.findOne({ where: { id: id, perfil: 'professora' } });
    return usuario != null;
}
const ERRO_PROFESSORA = { erro: 'Dados inválidos.', detalhes: ['professora_id precisa ser de um usuário com perfil professora'] };

module.exports = {
    async listar(req, res) {
        try {
            const turmas = await db.Turma.findAll({ include: INCLUIR_PROFESSORA, order: [['nome', 'ASC']] });
            res.json(turmas);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async buscar(req, res) {
        try {
            const turma = await db.Turma.findByPk(req.params.id, { include: INCLUIR_PROFESSORA });
            if (!turma) return res.status(404).json({ erro: 'Turma não encontrada.' });
            res.json(turma);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async criar(req, res) {
        try {
            const dados = pegarCampos(req.body, ['nome', 'descricao', 'professora_id']);
            if (!(await ehProfessora(dados.professora_id))) return res.status(400).json(ERRO_PROFESSORA);
            const turma = await db.Turma.create(dados);
            res.status(201).json(turma);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async atualizar(req, res) {
        try {
            const turma = await db.Turma.findByPk(req.params.id);
            if (!turma) return res.status(404).json({ erro: 'Turma não encontrada.' });
            const dados = pegarCampos(req.body, ['nome', 'descricao', 'professora_id']);
            // Só confere a professora se ela estiver sendo trocada.
            if (dados.professora_id !== undefined && !(await ehProfessora(dados.professora_id))) {
                return res.status(400).json(ERRO_PROFESSORA);
            }
            await turma.update(dados);
            res.json(turma);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async excluir(req, res) {
        try {
            // Matrículas da turma: apagadas (CASCADE). Aulas: ficam com turma_id = null (SET NULL), com os materiais.
            const apagados = await db.Turma.destroy({ where: { id: req.params.id } });
            if (!apagados) return res.status(404).json({ erro: 'Turma não encontrada.' });
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    },
    // GET /api/turmas/:id/alunos -> alunos da turma, pelo N:N (belongsToMany, apelido 'alunos').
    async listarAlunos(req, res) {
        try {
            const turma = await db.Turma.findByPk(req.params.id, {
                include: {
                    model: db.Usuario, as: 'alunos', attributes: ['id', 'nome', 'email'],
                    through: { attributes: [] } // não traz as colunas da tabela intermediária
                }
            });
            if (!turma) return res.status(404).json({ erro: 'Turma não encontrada.' });
            res.json(turma.alunos);
        } catch (err) {
            responderErro(res, err);
        }
    }
};
