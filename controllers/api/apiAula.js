// API - Aulas. Espelha o controllerAula (Entrega 1). Rotas: GET/POST /api/aulas e GET/PUT/DELETE /api/aulas/:id.
// Extra da API: filtro opcional GET /api/aulas?turma_id=3 (só as aulas da turma 3).
const db = require('../../config/db_sequelize');
const responderErro = require('./responderErro');
const pegarCampos = require('./pegarCampos');

const INCLUIR_TURMA = { model: db.Turma, as: 'turma', attributes: ['id', 'nome'] };
const CAMPOS = ['titulo', 'descricao', 'data', 'turma_id'];
// No banco turma_id aceita null (a aula fica sem turma quando a turma é excluída),
// mas pela API não dá para criar uma aula sem turma nem tirar a turma de uma aula.
const ERRO_TURMA = { erro: 'Dados inválidos.', detalhes: ['turma_id é obrigatório'] };

module.exports = {
    async listar(req, res) {
        try {
            // req.query lê os parâmetros depois do "?" na URL. Se vier turma_id, filtra por ele.
            const where = req.query.turma_id ? { turma_id: req.query.turma_id } : {};
            const aulas = await db.Aula.findAll({ where, include: INCLUIR_TURMA, order: [['data', 'DESC']] });
            res.json(aulas);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async buscar(req, res) {
        try {
            const aula = await db.Aula.findByPk(req.params.id, { include: INCLUIR_TURMA });
            if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });
            res.json(aula);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async criar(req, res) {
        try {
            if (!req.body.turma_id) return res.status(400).json(ERRO_TURMA);
            const aula = await db.Aula.create(pegarCampos(req.body, CAMPOS));
            res.status(201).json(aula);
        } catch (err) {
            responderErro(res, err); // data inválida -> 400; turma_id inexistente -> 400 (FK)
        }
    },
    async atualizar(req, res) {
        try {
            // 'turma_id' in req.body: o campo foi enviado. Se veio vazio ou null, recusa (400).
            if ('turma_id' in req.body && !req.body.turma_id) return res.status(400).json(ERRO_TURMA);
            const aula = await db.Aula.findByPk(req.params.id);
            if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });
            await aula.update(pegarCampos(req.body, CAMPOS));
            res.json(aula);
        } catch (err) {
            responderErro(res, err);
        }
    },
    // DELETE /api/aulas/:id/aviso -> encerra o aviso de remarcação (a aula continua na data nova).
    // Espelha o controllerAula.postEncerrarAviso.
    async encerrarAviso(req, res) {
        try {
            const aula = await db.Aula.findByPk(req.params.id);
            if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });
            await aula.update({ data_anterior: null, confirmados: [], recusados: [] });
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    },
    async excluir(req, res) {
        try {
            // CASCADE: apaga também os materiais da aula.
            const apagados = await db.Aula.destroy({ where: { id: req.params.id } });
            if (!apagados) return res.status(404).json({ erro: 'Aula não encontrada.' });
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    }
};
