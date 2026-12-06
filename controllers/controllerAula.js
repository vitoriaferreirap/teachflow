// Controller de Aula: CRUD de aulas (acesso liberado para admin e professora pelo middleware nas rotas).
const db = require('../config/db_sequelize');

// Busca as turmas para o <select> do formulário, marcando a turma atual da aula como "selecionada".
async function listaTurmas(turmaAtualId) {
    const turmas = await db.Turma.findAll({ attributes: ['id', 'nome'], order: [['nome', 'ASC']] });
    return turmas.map(t => ({ id: t.id, nome: t.nome, selecionado: t.id == turmaAtualId }));
}

// Converte '2026-12-06' (formato do banco) em '06/12/2026' para mostrar na tela.
function formatarData(data) {
    return data ? data.split('-').reverse().join('/') : '';
}

module.exports = {
    async getCreate(req, res) {
        try {
            res.render('aula/aulaCreate', { turmas: await listaTurmas() });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async postCreate(req, res) {
        try {
            const { titulo, descricao, data, turma_id } = req.body;
            // create() faz o INSERT. turma_id é a chave estrangeira que liga a aula à turma.
            await db.Aula.create({ titulo, descricao, data, turma_id });
            res.redirect('/aulaList');
        } catch (err) {
            console.log(err);
            res.render('aula/aulaCreate', {
                erro: 'Erro ao cadastrar aula. Confira os campos.',
                aula: req.body,
                turmas: await listaTurmas(req.body.turma_id)
            });
        }
    },
    async getList(req, res) {
        try {
            // include carrega junto a turma de cada aula (JOIN), pelo apelido "turma" do belongsTo.
            // order: primeiro as aulas mais recentes (DESC = decrescente).
            const aulas = await db.Aula.findAll({
                include: { model: db.Turma, as: 'turma', attributes: ['nome'] },
                order: [['data', 'DESC']]
            });
            res.render('aula/aulaList', {
                aulas: aulas.map(a => ({ ...a.toJSON(), dataFormatada: formatarData(a.data) }))
            });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getUpdate(req, res) {
        try {
            const aula = await db.Aula.findByPk(req.params.id);
            if (!aula) return res.redirect('/aulaList');
            res.render('aula/aulaUpdate', {
                aula: aula.toJSON(),
                turmas: await listaTurmas(aula.turma_id)
            });
        } catch (err) {
            console.log(err);
            res.redirect('/aulaList');
        }
    },
    async postUpdate(req, res) {
        try {
            const { id, titulo, descricao, data, turma_id } = req.body;
            await db.Aula.update({ titulo, descricao, data, turma_id }, { where: { id: id } });
            res.redirect('/aulaList');
        } catch (err) {
            console.log(err);
            res.render('aula/aulaUpdate', {
                erro: 'Erro ao editar aula. Confira os campos.',
                aula: req.body,
                turmas: await listaTurmas(req.body.turma_id)
            });
        }
    },
    async getDelete(req, res) {
        try {
            // Por causa do onDelete: 'CASCADE', excluir a aula também exclui os materiais dela (próxima etapa).
            await db.Aula.destroy({ where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/aulaList');
    }
}
