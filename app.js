// Arquivo principal: cria o servidor Express, configura tudo e liga o servidor.

// process.loadEnvFile() (recurso nativo do Node, sem biblioteca) lê o arquivo .env
// e coloca cada variável em process.env. Ex.: process.env.PG_USER.
// Precisa ser a PRIMEIRA linha, antes de qualquer require que use essas variáveis
// (as rotas carregam o config/db_sequelize.js, que lê os dados do banco).
process.loadEnvFile();

const routes = require('./routers/route');
const rotasApi = require('./routers/api');
const swaggerUi = require('swagger-ui-express');
const documentacaoApi = require('./docs/swagger');
const handlebars = require('express-handlebars');
const express = require('express');
var session = require('express-session');
const middlewares = require('./middlewares/middlewares');
const app = express();
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));

// express-session cria uma sessão para cada navegador. Os dados ficam em req.session
// e o navegador guarda só um cookie com o id da sessão. maxAge = 30 minutos.
// O secret (chave que assina o cookie) vem do .env, para não ficar exposto no código.
// resave: false -> não regrava a sessão a cada requisição se nada mudou.
// saveUninitialized: false -> só cria a sessão quando algo é guardado nela (no login),
// evitando sessões vazias para quem só abriu a tela de login.
app.use(session({secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie:{maxAge: 30*60*1000}}));

// Configura o Handlebars como "view engine": res.render('nome') procura views/nome.handlebars
// e coloca o conteúdo dentro do layout padrão views/layouts/main.handlebars.
app.engine('handlebars', handlebars.engine({defaultLayout:'main'}));
app.set('view engine','handlebars');

// Permitem ler o corpo das requisições em req.body:
// express.json() para JSON e express.urlencoded() para dados de formulários HTML.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== ENTREGA 2: API REST =====
// Registrada ANTES do sessionControl: a API não usa sessão (usa token), então não pode ser
// redirecionada para a tela de login. O Express testa as rotas na ordem em que são registradas.
// /api      -> rotas da API (routers/api.js), protegidas por token JWT
// /api-docs -> documentação interativa (Swagger UI), gerada a partir de docs/swagger.js
app.use('/api', middlewares.logRegister, rotasApi);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(documentacaoApi));
// Middleware de erro (tem 4 parâmetros): se o corpo enviado à API não for um JSON válido,
// o express.json() gera um erro; aqui ele vira uma resposta 400 em JSON, em vez de uma página HTML.
app.use('/api', (err, req, res, next) => res.status(400).json({ erro: 'Corpo da requisição não é um JSON válido.' }));

// ===== ENTREGA 1: MVC =====
// Middlewares globais: rodam em TODA requisição, antes das rotas.
// logRegister registra a requisição no console; sessionControl exige login.
app.use(middlewares.logRegister,middlewares.sessionControl)
app.use(routes);

// app.listen liga o servidor na porta definida em PORT no .env.
app.listen(process.env.PORT, function(){
        console.log("Servidor no http://localhost:" + process.env.PORT)
});
