// Model Aula: representa a tabela "aulas" no banco.
module.exports = (sequelize, Sequelize) => {
    const Aula = sequelize.define('aula', {
        id: {
            type: Sequelize.INTEGER,
            autoIncrement: true, allowNull: false, primaryKey: true
        },
        titulo: {
            type: Sequelize.STRING, allowNull: false
        },
        descricao: {
            type: Sequelize.TEXT, allowNull: true
        },
        data: {
            // DATEONLY guarda só a data (sem hora), no formato 'AAAA-MM-DD'.
            // validate.isDate recusa textos que não são datas.
            type: Sequelize.DATEONLY, allowNull: false,
            validate: { isDate: true }
        },
        turma_id: {
            // Chave estrangeira (FK): id da turma a que a aula pertence.
            // allowNull: true porque, se a turma for excluída, o banco põe null aqui (ON DELETE SET NULL)
            // e a aula fica "Sem turma". Criar e editar pelos controllers continua exigindo uma turma.
            type: Sequelize.INTEGER, allowNull: true
        },

        // ===== Aviso de remarcação =====
        // Não é uma tabela nova: o aviso fica guardado na própria aula, nestes 3 campos.
        data_anterior: {
            // Data antiga quando a aula foi remarcada. null = a aula não tem aviso de remarcação.
            type: Sequelize.DATEONLY, allowNull: true
        },
        confirmados: {
            // ARRAY(INTEGER) é uma lista de números numa coluna só (recurso do PostgreSQL).
            // Aqui guarda os ids dos alunos que responderam "Confirmo" à nova data.
            type: Sequelize.ARRAY(Sequelize.INTEGER), allowNull: false, defaultValue: []
        },
        recusados: {
            // Ids dos alunos que responderam "Não posso".
            type: Sequelize.ARRAY(Sequelize.INTEGER), allowNull: false, defaultValue: []
        }
    }, {
        hooks: {
            // Hook = função que o Sequelize chama sozinho em um momento do ciclo do registro.
            // beforeUpdate roda logo antes de salvar uma alteração (aula.update(...)).
            // Por isso a remarcação funciona igual no MVC e na API, sem repetir código nos controllers.
            beforeUpdate(aula) {
                // changed('data') diz se o campo data foi alterado nesta edição.
                if (aula.changed('data')) {
                    // previous('data') devolve o valor que estava no banco antes da alteração.
                    aula.data_anterior = aula.previous('data');
                    // Nova remarcação: as respostas antigas não valem mais, todos voltam a "pendente".
                    aula.confirmados = [];
                    aula.recusados = [];
                }
                // Mudou de turma: o aviso era para os alunos da turma antiga, então deixa de valer.
                // (Isso também vale para a aula "Sem turma" que é vinculada a uma turma nova.)
                // O formulário manda turma_id como texto ("3") e o banco guarda número (3): para o Sequelize
                // isso já conta como "changed". Por isso compara também com != , que considera "3" igual a 3.
                if (aula.changed('turma_id') && aula.turma_id != aula.previous('turma_id')) {
                    aula.data_anterior = null;
                    aula.confirmados = [];
                    aula.recusados = [];
                }
            }
        }
    });

    // Método de instância: qualquer aula buscada no banco ganha aula.responderAviso(...).
    // Registra a resposta do aluno: tira o id dele das duas listas e coloca na lista certa.
    // Assim, se o aluno mudar de ideia, a resposta nova substitui a antiga.
    Aula.prototype.responderAviso = function (alunoId, confirma) {
        // filter cria uma lista nova sem o id do aluno (o Sequelize só percebe a mudança com uma lista nova).
        const confirmados = this.confirmados.filter(id => id != alunoId);
        const recusados = this.recusados.filter(id => id != alunoId);
        if (confirma) confirmados.push(Number(alunoId));
        else recusados.push(Number(alunoId));
        return this.update({ confirmados, recusados });
    };

    return Aula;
}
