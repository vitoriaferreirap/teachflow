// Transforma um erro do Sequelize/banco na resposta HTTP certa, em JSON.
// Usado no catch de todos os controllers da API, para os códigos de erro ficarem iguais em toda a API.
//
// Códigos HTTP usados:
//   400 Bad Request  -> dados inválidos (validação do model, FK que não existe, formato errado)
//   409 Conflict     -> registro duplicado (email repetido, matrícula repetida)
//   500 Internal     -> erro inesperado no servidor
module.exports = function responderErro(res, err) {
    // Validação do model falhou (allowNull, isIn, isUrl, isDate...). err.errors traz cada problema.
    if (err.name == 'SequelizeValidationError') {
        return res.status(400).json({ erro: 'Dados inválidos.', detalhes: err.errors.map(e => e.message) });
    }
    // Restrição unique do banco (email único, índice único da matrícula).
    if (err.name == 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ erro: 'Registro duplicado.', detalhes: err.errors.map(e => e.message) });
    }
    // Chave estrangeira apontando para um registro que não existe (ex.: turma_id: 999).
    if (err.name == 'SequelizeForeignKeyConstraintError') {
        return res.status(400).json({ erro: 'Um registro relacionado informado não existe.' });
    }
    // Tipo errado que só o banco percebe (ex.: id "abc" onde deveria ser número).
    if (err.name == 'SequelizeDatabaseError') {
        return res.status(400).json({ erro: 'Dados em formato inválido.' });
    }
    console.log(err);
    return res.status(500).json({ erro: 'Erro interno do servidor.' });
};
