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

// "res" falso para a API (Entrega 2): anota o status e o JSON enviado.
// statusCode começa em 200, que é o padrão do Express quando ninguém chama res.status().
function criarResApi() {
    const res = { statusCode: 200, corpo: undefined, encerrou: false };
    res.status = (codigo) => { res.statusCode = codigo; return res; };
    res.json = (dados) => { res.corpo = dados; return res; };
    res.end = () => { res.encerrou = true; return res; };
    return res;
}

// Imita um registro do Sequelize que pode ser atualizado: update() copia os dados para o próprio objeto.
function registroEditavel(dados) {
    const registro = { ...dados };
    registro.toJSON = () => { const { toJSON, update, ...resto } = registro; return resto; };
    registro.update = async (novos) => { Object.assign(registro, novos); return registro; };
    return registro;
}

module.exports = { criarRes, registroFalso, criarResApi, registroEditavel };
