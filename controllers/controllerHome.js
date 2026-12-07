// Controller da Home (painel). Em vez de repetir os links do menu, a Home mostra números
// e as próximas aulas, buscados no banco a cada acesso. O conteúdo muda conforme o perfil.
const db = require('../config/db_sequelize');
// Op traz os operadores do Sequelize para o where. Op.gte = "maior ou igual" (>=).
const { Op } = require('sequelize');

// Data de hoje no formato do banco (AAAA-MM-DD), no horário do computador.
// padStart(2, '0') completa com zero à esquerda: 6 vira "06".
function hojeNoBanco() {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0'); // getMonth() começa em 0 (janeiro = 0)
    const dia = String(hoje.getDate()).padStart(2, '0');
    return hoje.getFullYear() + '-' + mes + '-' + dia;
}

// "2026-12-06" -> { dia: "06", mes: "dez" }: usado na "folhinha" de calendário das próximas aulas.
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function separarData(data) {
    const partes = data.split('-');
    return { dia: partes[2], mes: MESES[Number(partes[1]) - 1] };
}

// Busca as próximas aulas (de hoje em diante), da mais próxima para a mais distante.
// filtroTurmas: undefined = todas as turmas; um array de ids = só essas turmas (caso do aluno).
async function buscarProximasAulas(filtroTurmas) {
    const where = { data: { [Op.gte]: hojeNoBanco() } }; // WHERE data >= hoje
    if (filtroTurmas) where.turma_id = filtroTurmas;     // turma_id: [1, 2] vira WHERE turma_id IN (1, 2)
    const aulas = await db.Aula.findAll({
        where: where,
        include: { model: db.Turma, as: 'turma', attributes: ['id', 'nome'] },
        order: [['data', 'ASC']],
        limit: 5 // LIMIT 5: só as cinco primeiras
    });
    return aulas.map(a => ({ ...a.toJSON(), ...separarData(a.data) }));
}

// Avisos de remarcação que o aluno ainda não respondeu (aulas das turmas dele com data_anterior preenchida).
async function buscarAvisosPendentes(alunoId, idsTurmas) {
    const remarcadas = await db.Aula.findAll({
        where: { turma_id: idsTurmas, data_anterior: { [Op.ne]: null } }, // Op.ne = diferente de (IS NOT NULL)
        include: { model: db.Turma, as: 'turma', attributes: ['id', 'nome'] },
        order: [['data', 'ASC']]
    });
    // filter: fica só com as aulas em que o id do aluno não está em nenhuma das duas listas
    return remarcadas
        .filter(a => !a.confirmados.includes(alunoId) && !a.recusados.includes(alunoId))
        .map(a => ({
            titulo: a.titulo,
            turma: a.turma.toJSON(),
            de: a.data_anterior.split('-').reverse().join('/'),   // '2026-12-08' -> '08/12/2026'
            para: a.data.split('-').reverse().join('/')
        }));
}

module.exports = {
    async getHome(req, res) {
        try {
            // toLocaleDateString('pt-BR', ...) escreve a data por extenso: "domingo, 6 de dezembro de 2026".
            let dataDeHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            // Só a primeira letra maiúscula: "Domingo, 6 de dezembro de 2026"
            dataDeHoje = dataDeHoje.charAt(0).toUpperCase() + dataDeHoje.slice(1);

            if (req.session.perfil == 'aluno') {
                // Aluno: primeiro descobre em quais turmas ele está (tabela matriculas, o N:N).
                const matriculas = await db.Matricula.findAll({ where: { aluno_id: req.session.usuarioId } });
                const idsTurmas = matriculas.map(m => m.turma_id);
                // Promise.all roda as consultas ao mesmo tempo e espera todas terminarem.
                // count() faz um SELECT COUNT(*) e devolve só o número.
                const [totalAulas, totalMateriais, proximasAulas, avisos] = await Promise.all([
                    db.Aula.count({ where: { turma_id: idsTurmas } }),
                    // include com where: junta materiais com aulas (JOIN) e conta só os das turmas do aluno
                    db.Material.count({ include: { model: db.Aula, as: 'aula', where: { turma_id: idsTurmas } } }),
                    buscarProximasAulas(idsTurmas),
                    buscarAvisosPendentes(req.session.usuarioId, idsTurmas)
                ]);
                return res.render('home', {
                    dataDeHoje,
                    proximasAulas,
                    avisos,
                    numeros: [
                        { titulo: 'Minhas turmas', valor: idsTurmas.length, icone: 'bi-easel', cor: 'indigo' },
                        { titulo: 'Aulas', valor: totalAulas, icone: 'bi-journal-text', cor: 'verde' },
                        { titulo: 'Materiais', valor: totalMateriais, icone: 'bi-collection-play', cor: 'laranja' }
                    ]
                });
            }

            // Admin e professora: números do sistema inteiro.
            const [totalTurmas, totalAlunos, totalAulas, totalMateriais, proximasAulas] = await Promise.all([
                db.Turma.count(),
                db.Usuario.count({ where: { perfil: 'aluno' } }),
                db.Aula.count(),
                db.Material.count(),
                buscarProximasAulas()
            ]);
            res.render('home', {
                dataDeHoje,
                proximasAulas,
                numeros: [
                    { titulo: 'Turmas', valor: totalTurmas, icone: 'bi-easel', cor: 'indigo' },
                    { titulo: 'Alunos', valor: totalAlunos, icone: 'bi-people', cor: 'verde' },
                    { titulo: 'Aulas', valor: totalAulas, icone: 'bi-journal-text', cor: 'laranja' },
                    { titulo: 'Materiais', valor: totalMateriais, icone: 'bi-collection-play', cor: 'rosa' }
                ]
            });
        } catch (err) {
            console.log(err);
            // Se o banco falhar, mostra a Home mesmo assim, só que sem os números.
            res.render('home', { erro: 'Não foi possível carregar os números agora.' });
        }
    }
};
