// Copia do corpo da requisição (req.body) só os campos permitidos E que foram enviados.
// Ex.: pegarCampos({ nome: 'A', perfil: 'x', hack: 1 }, ['nome', 'email']) -> { nome: 'A' }
// - Protege contra campos extras (o cliente não consegue mudar "id" ou "createdAt", por exemplo).
// - No PUT, permite atualizar só o que foi enviado, sem apagar os outros campos.
module.exports = function pegarCampos(corpo, permitidos) {
    const dados = {};
    for (const campo of permitidos) {
        if (corpo[campo] !== undefined) dados[campo] = corpo[campo];
    }
    return dados;
};
