// Controller de Matrícula: CRUD da tabela intermediária do N:N aluno <-> turma
// (acesso liberado para admin e professora pelo middleware nas rotas).
const db = require('../config/db_sequelize');

// Busca os usuários com perfil aluno para o <select>, marcando o aluno atual.
async function listaAlunos(alunoAtualId) {
    const alunos = await db.Usuario.findAll({
        where: { perfil: 'aluno' },
        attributes: ['id', 'nome'],
        order: [['nome', 'ASC']]
    });
    return alunos.map(a => ({ id: a.id, nome: a.nome, selecionado: a.id == alunoAtualId }));
}

// Busca as turmas para o <select>, marcando a turma atual.
async function listaTurmas(turmaAtualId) {
    const turmas = await db.Turma.findAll({ attributes: ['id', 'nome'], order: [['nome', 'ASC']] });
    return turmas.map(t => ({ id: t.id, nome: t.nome, selecionado: t.id == turmaAtualId }));
}

// Regra de negócio: só usuários com perfil aluno podem ser matriculados.
// O <select> já mostra só alunos, mas o servidor confere de novo (o formulário pode ser alterado no navegador).
async function ehAluno(id) {
    const usuario = await db.Usuario.findOne({ where: { id: id, perfil: 'aluno' } });
    return usuario != null;
}
const ERRO_ALUNO = 'Só usuários com perfil aluno podem ser matriculados.';

// Mensagem de erro: SequelizeUniqueConstraintError = o índice único (aluno_id, turma_id) barrou a repetição.
function mensagemErro(err) {
    return err.name == 'SequelizeUniqueConstraintError'
        ? 'Este aluno já está matriculado nesta turma.'
        : 'Erro ao salvar matrícula. Confira os campos.';
}

module.exports = {
    async getCreate(req, res) {
        try {
            res.render('matricula/matriculaCreate', { alunos: await listaAlunos(), turmas: await listaTurmas() });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async postCreate(req, res) {
        try {
            const { aluno_id, turma_id } = req.body;
            if (!(await ehAluno(aluno_id))) {
                return res.render('matricula/matriculaCreate', { erro: ERRO_ALUNO, alunos: await listaAlunos(), turmas: await listaTurmas(turma_id) });
            }
            // create() faz o INSERT de uma linha na tabela intermediária.
            await db.Matricula.create({ aluno_id, turma_id });
            res.redirect('/matriculaList');
        } catch (err) {
            console.log(err);
            res.render('matricula/matriculaCreate', {
                erro: mensagemErro(err),
                alunos: await listaAlunos(req.body.aluno_id),
                turmas: await listaTurmas(req.body.turma_id)
            });
        }
    },
    async getList(req, res) {
        try {
            // include de dois models ao mesmo tempo (array): cada matrícula vem com o aluno e com a turma.
            const matriculas = await db.Matricula.findAll({
                include: [
                    { model: db.Usuario, as: 'aluno', attributes: ['nome', 'email'] },
                    { model: db.Turma, as: 'turma', attributes: ['nome'] }
                ],
                order: [[{ model: db.Turma, as: 'turma' }, 'nome', 'ASC']]
            });
            res.render('matricula/matriculaList', { matriculas: matriculas.map(m => m.toJSON()) });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getUpdate(req, res) {
        try {
            const matricula = await db.Matricula.findByPk(req.params.id);
            if (!matricula) return res.redirect('/matriculaList');
            res.render('matricula/matriculaUpdate', {
                matricula: matricula.toJSON(),
                alunos: await listaAlunos(matricula.aluno_id),
                turmas: await listaTurmas(matricula.turma_id)
            });
        } catch (err) {
            console.log(err);
            res.redirect('/matriculaList');
        }
    },
    async postUpdate(req, res) {
        try {
            const { id, aluno_id, turma_id } = req.body;
            if (!(await ehAluno(aluno_id))) {
                return res.render('matricula/matriculaUpdate', { erro: ERRO_ALUNO, matricula: req.body, alunos: await listaAlunos(), turmas: await listaTurmas(turma_id) });
            }
            // Editar uma matrícula = trocar o aluno ou a turma daquela linha.
            await db.Matricula.update({ aluno_id, turma_id }, { where: { id: id } });
            res.redirect('/matriculaList');
        } catch (err) {
            console.log(err);
            res.render('matricula/matriculaUpdate', {
                erro: mensagemErro(err),
                matricula: req.body,
                alunos: await listaAlunos(req.body.aluno_id),
                turmas: await listaTurmas(req.body.turma_id)
            });
        }
    },
    async getDelete(req, res) {
        try {
            // Excluir a matrícula tira o aluno da turma (o aluno e a turma continuam existindo).
            await db.Matricula.destroy({ where: { id: req.params.id } });
        } catch (err) {
            console.log(err);
        }
        res.redirect('/matriculaList');
    }
}
