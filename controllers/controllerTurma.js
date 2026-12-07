// Controller de Turma: CRUD de turmas (acesso liberado para admin e professora pelo middleware nas rotas).
const db = require('../config/db_sequelize');

// Busca as usuárias com perfil professora para o <select> do formulário.
// Marca como "selecionado" a professora atual da turma (usado na tela de edição).
async function listaProfessoras(professoraAtualId) {
    // findAll({ where }) faz SELECT ... WHERE perfil = 'professora'.
    const professoras = await db.Usuario.findAll({
        where: { perfil: 'professora' },
        attributes: ['id', 'nome'],
        order: [['nome', 'ASC']]
    });
    return professoras.map(p => ({ id: p.id, nome: p.nome, selecionado: p.id == professoraAtualId }));
}

// Regra de negócio: a responsável pela turma precisa ser um usuário com perfil professora.
// O <select> já mostra só professoras, mas o HTML pode ser alterado no navegador (ex.: pelo DevTools),
// então o servidor confere de novo antes de gravar. Nunca confie só no que vem do formulário.
async function ehProfessora(id) {
    const usuario = await db.Usuario.findOne({ where: { id: id, perfil: 'professora' } });
    return usuario != null;
}
const ERRO_PROFESSORA = 'O(a) responsável pela turma precisa ser um usuário com perfil professor(a).';

module.exports = {
    async getCreate(req, res) {
        try {
            res.render('turma/turmaCreate', { professoras: await listaProfessoras() });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async postCreate(req, res) {
        try {
            const { nome, descricao, professora_id } = req.body;
            if (!(await ehProfessora(professora_id))) {
                return res.render('turma/turmaCreate', { erro: ERRO_PROFESSORA, turma: req.body, professoras: await listaProfessoras() });
            }
            // create() faz o INSERT. professora_id é a chave estrangeira que liga a turma à professora.
            await db.Turma.create({ nome, descricao, professora_id });
            res.redirect('/turmaList');
        } catch (err) {
            console.log(err);
            res.render('turma/turmaCreate', {
                erro: 'Erro ao cadastrar turma. Confira os campos.',
                turma: req.body,
                professoras: await listaProfessoras(req.body.professora_id)
            });
        }
    },
    async getList(req, res) {
        try {
            // include: carrega junto o registro relacionado (JOIN), usando o apelido "professora"
            // definido no belongsTo. Assim a view pode mostrar turma.professora.nome.
            const turmas = await db.Turma.findAll({
                include: { model: db.Usuario, as: 'professora', attributes: ['nome'] },
                order: [['nome', 'ASC']]
            });
            res.render('turma/turmaList', { turmas: turmas.map(t => t.toJSON()) });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getUpdate(req, res) {
        try {
            // findByPk busca a turma pela chave primária (id vindo da URL).
            const turma = await db.Turma.findByPk(req.params.id);
            if (!turma) return res.redirect('/turmaList');
            res.render('turma/turmaUpdate', {
                turma: turma.toJSON(),
                professoras: await listaProfessoras(turma.professora_id)
            });
        } catch (err) {
            console.log(err);
            res.redirect('/turmaList');
        }
    },
    async postUpdate(req, res) {
        try {
            const { id, nome, descricao, professora_id } = req.body;
            if (!(await ehProfessora(professora_id))) {
                return res.render('turma/turmaUpdate', { erro: ERRO_PROFESSORA, turma: req.body, professoras: await listaProfessoras() });
            }
            // update(dados, { where }) faz o UPDATE só da turma com esse id.
            await db.Turma.update({ nome, descricao, professora_id }, { where: { id: id } });
            res.redirect('/turmaList');
        } catch (err) {
            console.log(err);
            res.render('turma/turmaUpdate', {
                erro: 'Erro ao editar turma. Confira os campos.',
                turma: req.body,
                professoras: await listaProfessoras(req.body.professora_id)
            });
        }
    },
    async getDelete(req, res) {
        try {
            // destroy faz o DELETE. O banco aplica as regras das chaves estrangeiras:
            //   matrículas da turma -> apagadas (CASCADE);
            //   aulas da turma -> ficam com turma_id = null, "Sem turma" (SET NULL). Os materiais continuam nas aulas.
            await db.Turma.destroy({ where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/turmaList');
    }
}
