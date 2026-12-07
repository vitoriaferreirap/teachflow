// Controller da Área do Aluno: telas só de leitura com as turmas em que o aluno logado
// está matriculado, e as aulas e materiais de cada uma.
// Quem garante que é um aluno (permitir('aluno')) e que ele está matriculado na turma
// (alunoMatriculado) são os middlewares nas rotas, antes de chegar aqui.
const db = require('../config/db_sequelize');

// Converte '2026-12-06' (formato do banco) em '06/12/2026' para mostrar na tela.
function formatarData(data) {
    return data ? data.split('-').reverse().join('/') : '';
}

module.exports = {
    async getMinhasTurmas(req, res) {
        try {
            // O admin não tem matrículas: para ele, mostramos TODAS as turmas (visão do aluno, só leitura).
            if (req.session.perfil == 'admin') {
                const todas = await db.Turma.findAll({
                    include: { model: db.Usuario, as: 'professora', attributes: ['nome'] },
                    order: [['nome', 'ASC']]
                });
                return res.render('aluno/minhasTurmas', { turmas: todas.map(t => t.toJSON()), visaoAdmin: true });
            }

            // Aqui o relacionamento N:N 
            // busca o aluno logado (id guardado na sessão no login) e, com include 'turmasMatriculadas'
            // (belongsToMany), o Sequelize faz o JOIN usuarios -> matriculas -> turmas
            // e traz só as turmas em que ele está matriculado. Cada turma vem também com a professora.
            const aluno = await db.Usuario.findByPk(req.session.usuarioId, {
                include: {
                    model: db.Turma, as: 'turmasMatriculadas',
                    include: { model: db.Usuario, as: 'professora', attributes: ['nome'] }
                },
                order: [[{ model: db.Turma, as: 'turmasMatriculadas' }, 'nome', 'ASC']]
            });
            const turmas = aluno ? aluno.turmasMatriculadas.map(t => t.toJSON()) : [];
            res.render('aluno/minhasTurmas', { turmas });
        } catch (err) {
            console.log(err);
            res.redirect('/home');
        }
    },
    async getTurma(req, res) {
        try {
            // Busca a turma com as aulas (1:N) e, dentro de cada aula, os materiais (1:N):
            // include aninhado turma -> aulas -> materiais. Aulas da mais recente para a mais antiga.
            const turma = await db.Turma.findByPk(req.params.id, {
                include: [
                    { model: db.Usuario, as: 'professora', attributes: ['nome'] },
                    { model: db.Aula, as: 'aulas', include: { model: db.Material, as: 'materiais' } }
                ],
                order: [[{ model: db.Aula, as: 'aulas' }, 'data', 'DESC']]
            });
            if (!turma) return res.redirect('/minhasTurmas');

            const dados = turma.toJSON();
            const alunoId = req.session.usuarioId;
            dados.aulas = dados.aulas.map(a => ({
                ...a,
                dataFormatada: formatarData(a.data),
                // Se a aula foi remarcada, monta o aviso com a data antiga e a resposta deste aluno (se já respondeu).
                aviso: a.data_anterior ? {
                    de: formatarData(a.data_anterior),
                    confirmou: a.confirmados.includes(alunoId),
                    recusou: a.recusados.includes(alunoId)
                } : null
            }));
            // podeResponder: só o aluno responde; o admin, na "Visão do aluno", só vê o aviso.
            res.render('aluno/turmaDetalhe', { turma: dados, podeResponder: req.session.perfil == 'aluno' });
        } catch (err) {
            console.log(err);
            res.redirect('/minhasTurmas');
        }
    },
    // POST /minhasTurmas/:id/resposta -> o aluno responde ao aviso de remarcação de uma aula.
    // O middleware alunoMatriculado já garantiu que o aluno está na turma :id.
    async postResposta(req, res) {
        try {
            // where com id E turma_id: a aula precisa ser desta turma (o aluno não responde por outra turma).
            const aula = await db.Aula.findOne({ where: { id: req.body.aula_id, turma_id: req.params.id } });
            // Só responde se a aula existe e tem aviso de remarcação
            if (aula && aula.data_anterior) {
                // responderAviso é o método criado no model Aula; resposta vem do botão clicado.
                await aula.responderAviso(req.session.usuarioId, req.body.resposta == 'confirmo');
            }
        } catch (err) {
            console.log(err);
        }
        // Volta para a página da turma, que agora mostra a resposta dada
        res.redirect('/minhasTurmas/' + req.params.id);
    }
}
