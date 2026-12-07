// Controller de Aula: CRUD de aulas (acesso liberado para admin e professora pelo middleware nas rotas).
const db = require('../config/db_sequelize');
// Op traz os operadores do Sequelize para o where. Op.ne = "diferente de" (!=).
const { Op } = require('sequelize');

// Busca as turmas para o <select> do formulário, marcando a turma atual da aula como "selecionada".
async function listaTurmas(turmaAtualId) {
    const turmas = await db.Turma.findAll({ attributes: ['id', 'nome'], order: [['nome', 'ASC']] });
    return turmas.map(t => ({ id: t.id, nome: t.nome, selecionado: t.id == turmaAtualId }));
}

// A aula pode ficar sem turma (quando a turma é excluída), mas criar e editar sempre exigem uma turma.
const ERRO_TURMA = 'Escolha uma turma para a aula.';

// Converte '2026-12-06' (formato do banco) em '06/12/2026' para mostrar na tela.
function formatarData(data) {
    return data ? data.split('-').reverse().join('/') : '';
}

// Monta a seção de avisos da lista de aulas: só as aulas remarcadas (data_anterior preenchida),
// com os alunos da turma separados em confirmaram / não podem / ainda não responderam.
async function listaAvisos() {
    const remarcadas = await db.Aula.findAll({
        where: { data_anterior: { [Op.ne]: null } }, // WHERE data_anterior IS NOT NULL
        // include aninhado: aula -> turma -> alunos da turma (N:N pela tabela matriculas).
        // through: { attributes: [] } não traz as colunas da tabela intermediária.
        include: {
            model: db.Turma, as: 'turma', attributes: ['nome'],
            include: { model: db.Usuario, as: 'alunos', attributes: ['id', 'nome'], through: { attributes: [] } }
        },
        order: [['data', 'ASC']]
    });
    return remarcadas.map(aula => {
        // Aula "Sem turma" (turma excluída): não há alunos para responder; a professora pode encerrar o aviso.
        const alunos = aula.turma ? aula.turma.alunos : [];
        // includes() confere se o id do aluno está na lista de ids
        const confirmaram = alunos.filter(a => aula.confirmados.includes(a.id)).map(a => a.nome);
        const recusaram = alunos.filter(a => aula.recusados.includes(a.id)).map(a => a.nome);
        const pendentes = alunos.filter(a => !aula.confirmados.includes(a.id) && !aula.recusados.includes(a.id)).map(a => a.nome);
        return {
            id: aula.id,
            titulo: aula.titulo,
            turma: aula.turma ? aula.turma.nome : 'Sem turma',
            de: formatarData(aula.data_anterior),
            para: formatarData(aula.data),
            confirmaram, recusaram, pendentes
        };
    });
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
            if (!turma_id) {
                return res.render('aula/aulaCreate', { erro: ERRO_TURMA, aula: req.body, turmas: await listaTurmas() });
            }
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
                aulas: aulas.map(a => ({ ...a.toJSON(), dataFormatada: formatarData(a.data) })),
                avisos: await listaAvisos()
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
            // Busca a aula primeiro e altera pela instância (aula.update): assim o hook beforeUpdate
            // do model consegue comparar a data nova com a antiga e criar o aviso de remarcação.
            // Uma aula "Sem turma" pode ser vinculada a outra turma aqui, mas não dá para salvar sem turma.
            if (!turma_id) {
                return res.render('aula/aulaUpdate', { erro: ERRO_TURMA, aula: req.body, turmas: await listaTurmas() });
            }
            const aula = await db.Aula.findByPk(id);
            if (!aula) return res.redirect('/aulaList');
            await aula.update({ titulo, descricao, data, turma_id });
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
    // Encerra o aviso de remarcação: a aula continua na data nova, só o aviso some.
    async postEncerrarAviso(req, res) {
        try {
            // Aula.update(valores, { where }) altera direto no banco (UPDATE ... WHERE id = ?).
            await db.Aula.update({ data_anterior: null, confirmados: [], recusados: [] }, { where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/aulaList');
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
