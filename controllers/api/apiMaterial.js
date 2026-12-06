// API - Materiais. Espelha o controllerMaterial (Entrega 1). Rotas: GET/POST /api/materiais e GET/PUT/DELETE /api/materiais/:id.
// Extra da API: filtro opcional GET /api/materiais?aula_id=5.
const db = require('../../config/db_sequelize');
const responderErro = require('./responderErro');
const pegarCampos = require('./pegarCampos');

// Include aninhado, como na Entrega 1: material -> aula -> turma.
const INCLUIR_AULA = {
    model: db.Aula, as: 'aula', attributes: ['id', 'titulo'],
    include: { model: db.Turma, as: 'turma', attributes: ['id', 'nome'] }
};
const CAMPOS = ['titulo', 'tipo', 'url', 'aula_id'];

module.exports = {
    async listar(req, res) {
        try {
            const where = req.query.aula_id ? { aula_id: req.query.aula_id } : {};
            const materiais = await db.Material.findAll({ where, include: INCLUIR_AULA, order: [['titulo', 'ASC']] });
            res.json(materiais);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async buscar(req, res) {
        try {
            const material = await db.Material.findByPk(req.params.id, { include: INCLUIR_AULA });
            if (!material) return res.status(404).json({ erro: 'Material não encontrado.' });
            res.json(material);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async criar(req, res) {
        try {
            const material = await db.Material.create(pegarCampos(req.body, CAMPOS));
            res.status(201).json(material);
        } catch (err) {
            responderErro(res, err); // tipo fora de pdf/video ou url inválida -> 400
        }
    },
    async atualizar(req, res) {
        try {
            const material = await db.Material.findByPk(req.params.id);
            if (!material) return res.status(404).json({ erro: 'Material não encontrado.' });
            await material.update(pegarCampos(req.body, CAMPOS));
            res.json(material);
        } catch (err) {
            responderErro(res, err);
        }
    },
    async excluir(req, res) {
        try {
            const apagados = await db.Material.destroy({ where: { id: req.params.id } });
            if (!apagados) return res.status(404).json({ erro: 'Material não encontrado.' });
            res.status(204).end();
        } catch (err) {
            responderErro(res, err);
        }
    }
};
