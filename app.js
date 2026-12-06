// Arquivo principal: cria o servidor Express, configura tudo e liga o servidor.

// process.loadEnvFile() (recurso nativo do Node, sem biblioteca) lê o arquivo .env
// e coloca cada variável em process.env. Ex.: process.env.PG_USER.
// Precisa ser a PRIMEIRA linha, antes de qualquer require que use essas variáveis
// (as rotas carregam o config/db_sequelize.js, que lê os dados do banco).
process.loadEnvFile();

const routes = require('./routers/route');
const handlebars = require('express-handlebars');
const express = require('express');
var session = require('express-session');
const middlewares = require('./middlewares/middlewares');
const app = express();
const path = require('path');

// express.static serve arquivos da pasta public (CSS, imagens) direto pela URL. Ex.: /css/estilo.css
app.use(express.static(path.join(__dirname, 'public')));

// express-session cria uma sessão para cada navegador. Os dados ficam em req.session
// e o navegador guarda só um cookie com o id da sessão. maxAge = 30 minutos.
// O secret (chave que assina o cookie) vem do .env, para não ficar exposto no código.
app.use(session({secret: process.env.SESSION_SECRET,
        cookie:{maxAge: 30*60*1000}}));

// Configura o Handlebars como "view engine": res.render('nome') procura views/nome.handlebars
// e coloca o conteúdo dentro do layout padrão views/layouts/main.handlebars.
app.engine('handlebars', handlebars.engine({defaultLayout:'main'}));
app.set('view engine','handlebars');

// Permitem ler o corpo das requisições em req.body:
// express.json() para JSON e express.urlencoded() para dados de formulários HTML.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Middlewares globais: rodam em TODA requisição, antes das rotas.
// logRegister registra a requisição no console; sessionControl exige login.
app.use(middlewares.logRegister,middlewares.sessionControl)
app.use(routes);

app.use(
    express.urlencoded({
      extended: true
    })
)

// app.listen liga o servidor na porta definida em PORT no .env.
app.listen(process.env.PORT, function(){
        console.log("Servidor no http://localhost:" + process.env.PORT)
});
