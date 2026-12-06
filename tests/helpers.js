// Ferramentas usadas pelos testes.
// Um teste UNITÁRIO testa uma função sozinha, sem servidor, sem navegador e sem banco.
// Para isso, criamos objetos "falsos" (req e res) que imitam os do Express.

// Cria um "res" falso: em vez de mandar uma página ao navegador, ele só ANOTA o que o controller pediu.
// Depois o teste confere essas anotações (qual view renderizou, para onde redirecionou, qual status).
function criarRes() {
    const res = { view: null, dados: null, redirecionou: null, statusCode: 200, locals: {} };
    res.render = (view, dados) => { res.view = view; res.dados = dados; return res; };
    res.redirect = (url) => { res.redirecionou = url; return res; };
    res.status = (codigo) => { res.statusCode = codigo; return res; };
    return res;
}

// Imita um registro do Sequelize: o controller chama toJSON() nele.
function registroFalso(dados) {
    return { ...dados, toJSON: () => dados };
}

module.exports = { criarRes, registroFalso };
