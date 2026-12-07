// Rotas da API REST (Entrega 2). Registradas no app.js com o prefixo /api.
// Princípios REST usados:
//  - URLs são RECURSOS (substantivos no plural): /api/turmas, /api/turmas/5
//  - O VERBO HTTP diz a ação: GET lista/busca, POST cria, PUT atualiza, DELETE exclui
//  - As respostas são JSON, com o código HTTP certo (200, 201, 204, 400, 401, 403, 404, 409)
//  - Sem sessão (stateless): toda requisição traz o token no cabeçalho Authorization
const express = require('express');
const api = require('../middlewares/middlewaresApi');
// O podeGerenciarUsuario é o MESMO middleware usado no MVC (ele sabe se está na API pelo req.usuario).
const { podeGerenciarUsuario } = require('../middlewares/middlewares');
const apiAuth = require('../controllers/api/apiAuth');
const apiUsuario = require('../controllers/api/apiUsuario');
const apiTurma = require('../controllers/api/apiTurma');
const apiAula = require('../controllers/api/apiAula');
const apiMaterial = require('../controllers/api/apiMaterial');
const apiMatricula = require('../controllers/api/apiMatricula');
const apiAluno = require('../controllers/api/apiAluno');

const router = express.Router();

// Login: única rota sem token (é ela que entrega o token).
router.post('/login', apiAuth.login);

// router.use(middleware) aplica o middleware em TODAS as rotas declaradas DEPOIS desta linha:
// daqui para baixo, toda rota exige um token válido.
router.use(api.verificarToken);

// Atalhos para os perfis de cada grupo de rotas (mesmas permissões da Entrega 1).
const gestao = api.permitir('admin', 'professora');
const leitura = api.permitir('aluno', 'admin');

// Usuários: admin gerencia todos; professora só alunos (podeGerenciarUsuario nas rotas com :id).
router.get('/usuarios', gestao, apiUsuario.listar);
router.post('/usuarios', gestao, apiUsuario.criar);
router.get('/usuarios/:id', gestao, podeGerenciarUsuario, apiUsuario.buscar);
router.put('/usuarios/:id', gestao, podeGerenciarUsuario, apiUsuario.atualizar);
router.delete('/usuarios/:id', gestao, podeGerenciarUsuario, apiUsuario.excluir);

// Turmas: admin e professora
router.get('/turmas', gestao, apiTurma.listar);
router.post('/turmas', gestao, apiTurma.criar);
router.get('/turmas/:id', gestao, apiTurma.buscar);
router.put('/turmas/:id', gestao, apiTurma.atualizar);
router.delete('/turmas/:id', gestao, apiTurma.excluir);
router.get('/turmas/:id/alunos', gestao, apiTurma.listarAlunos); // N:N: alunos matriculados na turma

// Aulas: admin e professora
router.get('/aulas', gestao, apiAula.listar);
router.post('/aulas', gestao, apiAula.criar);
router.get('/aulas/:id', gestao, apiAula.buscar);
router.put('/aulas/:id', gestao, apiAula.atualizar);
router.delete('/aulas/:id', gestao, apiAula.excluir);
// Encerra o aviso de remarcação da aula (os campos do aviso voltam a ficar vazios)
router.delete('/aulas/:id/aviso', gestao, apiAula.encerrarAviso);

// Materiais: admin e professora
router.get('/materiais', gestao, apiMaterial.listar);
router.post('/materiais', gestao, apiMaterial.criar);
router.get('/materiais/:id', gestao, apiMaterial.buscar);
router.put('/materiais/:id', gestao, apiMaterial.atualizar);
router.delete('/materiais/:id', gestao, apiMaterial.excluir);

// Matrículas (tabela intermediária do N:N): admin e professora
router.get('/matriculas', gestao, apiMatricula.listar);
router.post('/matriculas', gestao, apiMatricula.criar);
router.get('/matriculas/:id', gestao, apiMatricula.buscar);
router.put('/matriculas/:id', gestao, apiMatricula.atualizar);
router.delete('/matriculas/:id', gestao, apiMatricula.excluir);

// Área do aluno (só leitura): aluno e admin. Na turma, o alunoMatriculado confere a matrícula.
router.get('/minhas-turmas', leitura, apiAluno.minhasTurmas);
router.get('/minhas-turmas/:id', leitura, api.alunoMatriculado, apiAluno.turma);
// Resposta ao aviso de remarcação: só o aluno (o admin apenas visualiza)
router.post('/minhas-turmas/:id/resposta', api.permitir('aluno'), api.alunoMatriculado, apiAluno.responder);

// Qualquer outra URL dentro de /api: 404 em JSON (em vez da página HTML padrão do Express).
router.use((req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

module.exports = router;
