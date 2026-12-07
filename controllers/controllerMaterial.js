// Controller de Material: CRUD de materiais (acesso liberado para admin e professora pelo middleware nas rotas).
const db = require('../config/db_sequelize');

// Busca as aulas para o <select>, já com o nome da turma, para mostrar "Turma - Aula"
// (várias turmas podem ter aulas com o mesmo título). Marca a aula atual como "selecionada".
async function listaAulas(aulaAtualId) {
    const aulas = await db.Aula.findAll({
        attributes: ['id', 'titulo'],
        include: { model: db.Turma, as: 'turma', attributes: ['nome'] },
        order: [['data', 'DESC']]
    });
    return aulas.map(a => ({
        id: a.id,
        // a.turma é null quando a turma da aula foi excluída (a aula ficou "Sem turma")
        nome: (a.turma ? a.turma.nome : 'Sem turma') + ' - ' + a.titulo,
        selecionado: a.id == aulaAtualId
    }));
}

// Lista de tipos para o <select>, marcando o tipo atual.
function listaTipos(tipoAtual) {
    return ['pdf', 'video'].map(t => ({ valor: t, selecionado: t == tipoAtual }));
}

module.exports = {
    async getCreate(req, res) {
        try {
            res.render('material/materialCreate', { aulas: await listaAulas(), tipos: listaTipos() });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async postCreate(req, res) {
        try {
            const { titulo, tipo, url, aula_id } = req.body;
            // create() faz o INSERT. Antes, o Sequelize roda as validações (isIn do tipo, isUrl da url).
            await db.Material.create({ titulo, tipo, url, aula_id });
            res.redirect('/materialList');
        } catch (err) {
            console.log(err);
            res.render('material/materialCreate', {
                erro: 'Erro ao cadastrar material. Confira se a URL é um link válido (ex.: https://...).',
                material: req.body,
                aulas: await listaAulas(req.body.aula_id),
                tipos: listaTipos(req.body.tipo)
            });
        }
    },
    async getList(req, res) {
        try {
            // include ANINHADO: cada material vem com a aula dele, e a aula vem com a turma dela
            // (dois JOINs: materiais -> aulas -> turmas). Na view: material.aula.turma.nome
            const materiais = await db.Material.findAll({
                include: {
                    model: db.Aula, as: 'aula', attributes: ['titulo'],
                    include: { model: db.Turma, as: 'turma', attributes: ['nome'] }
                },
                order: [['titulo', 'ASC']]
            });
            res.render('material/materialList', { materiais: materiais.map(m => m.toJSON()) });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getUpdate(req, res) {
        try {
            const material = await db.Material.findByPk(req.params.id);
            if (!material) return res.redirect('/materialList');
            res.render('material/materialUpdate', {
                material: material.toJSON(),
                aulas: await listaAulas(material.aula_id),
                tipos: listaTipos(material.tipo)
            });
        } catch (err) {
            console.log(err);
            res.redirect('/materialList');
        }
    },
    async postUpdate(req, res) {
        try {
            const { id, titulo, tipo, url, aula_id } = req.body;
            await db.Material.update({ titulo, tipo, url, aula_id }, { where: { id: id } });
            res.redirect('/materialList');
        } catch (err) {
            console.log(err);
            res.render('material/materialUpdate', {
                erro: 'Erro ao editar material. Confira se a URL é um link válido (ex.: https://...).',
                material: req.body,
                aulas: await listaAulas(req.body.aula_id),
                tipos: listaTipos(req.body.tipo)
            });
        }
    },
    async getDelete(req, res) {
        try {
            await db.Material.destroy({ where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/materialList');
    }
}
