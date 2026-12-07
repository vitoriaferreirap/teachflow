// Documentação da API REST no formato OpenAPI 3 (o padrão usado pelo Swagger).
// O swagger-ui-express transforma este objeto numa página interativa em http://localhost:8081/api-docs,
// onde dá para ler cada rota e também testá-la (botão "Try it out").
//
// Para não repetir o mesmo texto 5 vezes, as rotas de CRUD são geradas pela função crud() lá embaixo.

// ---------- Respostas de erro (iguais em toda a API) ----------
const erro = (descricao) => ({ description: descricao, content: { 'application/json': { schema: { $ref: '#/components/schemas/Erro' } } } });
const ERROS = {
    400: erro('Dados inválidos (validação, formato errado ou registro relacionado inexistente)'),
    401: erro('Token não informado, inválido ou expirado'),
    403: erro('O perfil do usuário não tem permissão'),
    404: erro('Registro não encontrado'),
    409: erro('Registro duplicado (ex.: email já cadastrado, aluno já matriculado na turma)'),
    500: erro('Erro inesperado no servidor (ex.: banco de dados fora do ar)')
};
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ref = (nome) => ({ $ref: '#/components/schemas/' + nome });
const parametroId = { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Id do registro' };

// ---------- Gera as 5 rotas de CRUD de um recurso ----------
// caminho: '/turmas' | tag: grupo na página | nome: 'Turma' (schema de resposta) | perfis: quem pode
function crud(caminho, tag, nome, perfis, filtro) {
    const quem = 'Perfis permitidos: ' + perfis;
    return {
        [caminho]: {
            get: {
                tags: [tag], summary: 'Listar', description: quem,
                parameters: filtro ? [filtro] : [],
                responses: { 200: { description: 'Lista de registros', ...json({ type: 'array', items: ref(nome) }) }, 401: ERROS[401], 403: ERROS[403] }
            },
            post: {
                tags: [tag], summary: 'Criar', description: quem,
                requestBody: { required: true, ...json(ref(nome + 'Entrada')) },
                responses: { 201: { description: 'Criado', ...json(ref(nome)) }, 400: ERROS[400], 401: ERROS[401], 403: ERROS[403], 409: ERROS[409] }
            }
        },
        [caminho + '/{id}']: {
            get: {
                tags: [tag], summary: 'Buscar por id', description: quem, parameters: [parametroId],
                responses: { 200: { description: 'Registro encontrado', ...json(ref(nome)) }, 400: ERROS[400], 401: ERROS[401], 403: ERROS[403], 404: ERROS[404] }
            },
            put: {
                tags: [tag], summary: 'Atualizar', description: quem + '. Envie só os campos que quer alterar.', parameters: [parametroId],
                requestBody: { required: true, ...json(ref(nome + 'Entrada')) },
                responses: { 200: { description: 'Atualizado', ...json(ref(nome)) }, 400: ERROS[400], 401: ERROS[401], 403: ERROS[403], 404: ERROS[404], 409: ERROS[409] }
            },
            delete: {
                tags: [tag], summary: 'Excluir', description: quem, parameters: [parametroId],
                responses: { 204: { description: 'Excluído (sem corpo na resposta)' }, 401: ERROS[401], 403: ERROS[403], 404: ERROS[404] }
            }
        }
    };
}

const documentacao = {
    openapi: '3.0.3',
    info: {
        title: 'TeachFlow - API REST (Entrega 2)',
        version: '1.0.0',
        description:
            'API do TeachFlow, plataforma para professores autônomos (de qualquer matéria): usuários, turmas, aulas, materiais e matrículas.\n\n' +
            '**Autenticação:** faça `POST /login` com email e senha. A resposta traz um `token` (JWT, válido por 2 horas). ' +
            'Clique em **Authorize** (cadeado) e cole o token: ele será enviado em todas as rotas no cabeçalho ' +
            '`Authorization: Bearer <token>`.\n\n' +
            '**Perfis:** `admin` (dono da plataforma: todos os usuários e tudo o mais), `professora` (nas telas aparece como "Professor(a)"; cliente da plataforma: os próprios alunos, turmas, aulas, materiais e matrículas) e `aluno` (vê as próprias turmas, aulas e materiais e responde aos avisos de remarcação de aula).\n\n' +
            '**Formato dos erros:** `{ "erro": "mensagem", "detalhes": ["..."] }`.'
    },
    servers: [{ url: '/api' }],
    // Por padrão, todas as rotas exigem o token (a de login desliga isso com security: []).
    security: [{ bearerAuth: [] }],
    tags: [
        { name: 'Autenticação' }, { name: 'Usuários' }, { name: 'Turmas' }, { name: 'Aulas' },
        { name: 'Materiais' }, { name: 'Matrículas' }, { name: 'Área do aluno' }
    ],
    paths: {
        '/login': {
            post: {
                tags: ['Autenticação'], summary: 'Fazer login e receber o token', security: [],
                requestBody: { required: true, ...json(ref('Login')) },
                responses: {
                    200: { description: 'Login feito', ...json(ref('LoginResposta')) },
                    400: erro('Email ou senha não informados'),
                    401: erro('Email ou senha inválidos')
                }
            }
        },
        ...crud('/usuarios', 'Usuários', 'Usuario', 'admin e professora'),
        ...crud('/turmas', 'Turmas', 'Turma', 'admin, professora'),
        '/turmas/{id}/alunos': {
            get: {
                tags: ['Turmas'], summary: 'Alunos matriculados na turma (relacionamento N:N)', description: 'Perfis permitidos: admin, professora',
                parameters: [parametroId],
                responses: { 200: { description: 'Alunos da turma', ...json({ type: 'array', items: ref('UsuarioResumo') }) }, 401: ERROS[401], 403: ERROS[403], 404: ERROS[404] }
            }
        },
        ...crud('/aulas', 'Aulas', 'Aula', 'admin, professora',
            { name: 'turma_id', in: 'query', required: false, schema: { type: 'integer' }, description: 'Filtrar pelas aulas de uma turma' }),
        ...crud('/materiais', 'Materiais', 'Material', 'admin, professora',
            { name: 'aula_id', in: 'query', required: false, schema: { type: 'integer' }, description: 'Filtrar pelos materiais de uma aula' }),
        ...crud('/matriculas', 'Matrículas', 'Matricula', 'admin, professora'),
        '/minhas-turmas': {
            get: {
                tags: ['Área do aluno'], summary: 'Turmas em que o aluno logado está matriculado', description: 'Perfis permitidos: aluno (as próprias turmas) e admin (todas as turmas)',
                responses: { 200: { description: 'Turmas', ...json({ type: 'array', items: ref('Turma') }) }, 401: ERROS[401], 403: ERROS[403] }
            }
        },
        '/minhas-turmas/{id}': {
            get: {
                tags: ['Área do aluno'], summary: 'Turma com aulas e materiais', description: 'Perfis permitidos: aluno (só se estiver matriculado na turma) e admin',
                parameters: [parametroId],
                responses: { 200: { description: 'Turma completa', ...json(ref('TurmaCompleta')) }, 400: ERROS[400], 401: ERROS[401], 403: erro('Perfil sem permissão ou aluno não matriculado na turma'), 404: ERROS[404] }
            }
        },
        '/minhas-turmas/{id}/resposta': {
            post: {
                tags: ['Área do aluno'], summary: 'Responder ao aviso de remarcação de uma aula',
                description: 'Perfil permitido: aluno matriculado na turma. Se responder de novo, a resposta nova substitui a anterior.',
                parameters: [parametroId],
                requestBody: { required: true, ...json(ref('RespostaAviso')) },
                responses: { 200: { description: 'Resposta registrada', ...json({ type: 'object', properties: { aula_id: { type: 'integer' }, resposta: { type: 'string' }, confirmados: { type: 'array', items: { type: 'integer' } }, recusados: { type: 'array', items: { type: 'integer' } } } }) }, 400: erro('Resposta inválida ou aula sem aviso de remarcação'), 401: ERROS[401], 403: erro('Não é aluno ou não está matriculado na turma'), 404: erro('Aula não encontrada nesta turma') }
            }
        },
        '/aulas/{id}/aviso': {
            delete: {
                tags: ['Aulas'], summary: 'Encerrar o aviso de remarcação da aula',
                description: 'Perfis permitidos: admin e professora. A aula continua na data nova; data_anterior, confirmados e recusados voltam a ficar vazios.',
                parameters: [parametroId],
                responses: { 204: { description: 'Aviso encerrado' }, 401: ERROS[401], 403: ERROS[403], 404: ERROS[404] }
            }
        }
    },
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token recebido no POST /login' }
        },
        schemas: {
            Erro: { type: 'object', properties: { erro: { type: 'string', example: 'Dados inválidos.' }, detalhes: { type: 'array', items: { type: 'string' } } } },
            Login: { type: 'object', required: ['email', 'senha'], properties: { email: { type: 'string', example: 'admin@admin.com' }, senha: { type: 'string', example: 'senha_do_admin' } } },
            LoginResposta: { type: 'object', properties: { token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }, usuario: ref('UsuarioResumo') } },

            UsuarioResumo: { type: 'object', properties: { id: { type: 'integer', example: 2 }, nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, perfil: { type: 'string', example: 'professora' } } },
            Usuario: { type: 'object', description: 'A senha nunca é devolvida.', properties: { id: { type: 'integer', example: 2 }, nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, perfil: { type: 'string', enum: ['admin', 'professora', 'aluno'] }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } },
            UsuarioEntrada: { type: 'object', required: ['nome', 'email', 'senha', 'perfil'], description: 'No PUT, todos os campos são opcionais; a senha só muda se for enviada.', properties: { nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, senha: { type: 'string', example: 'abc123' }, perfil: { type: 'string', enum: ['admin', 'professora', 'aluno'] } } },

            Turma: { type: 'object', properties: { id: { type: 'integer', example: 1 }, nome: { type: 'string', example: 'Violão Iniciante' }, descricao: { type: 'string', nullable: true, example: 'Turma da manhã' }, professora_id: { type: 'integer', example: 2 }, professora: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, email: { type: 'string' } } } } },
            TurmaEntrada: { type: 'object', required: ['nome', 'professora_id'], properties: { nome: { type: 'string', example: 'Violão Iniciante' }, descricao: { type: 'string', example: 'Turma da manhã' }, professora_id: { type: 'integer', example: 2, description: 'Id de um usuário com perfil professora' } } },
            TurmaCompleta: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, descricao: { type: 'string' }, professora: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } }, aulas: { type: 'array', items: { allOf: [ref('Aula'), { type: 'object', properties: { materiais: { type: 'array', items: ref('Material') } } }] } } } },

            Aula: { type: 'object', properties: { id: { type: 'integer', example: 1 }, titulo: { type: 'string', example: 'Acordes básicos' }, descricao: { type: 'string', nullable: true }, data: { type: 'string', format: 'date', example: '2026-12-06' }, turma_id: { type: 'integer', nullable: true, example: 1, description: 'null = aula "Sem turma" (a turma dela foi excluída)' }, data_anterior: { type: 'string', format: 'date', nullable: true, description: 'Preenchida quando a data foi alterada (aviso de remarcação). null = sem aviso.' }, confirmados: { type: 'array', items: { type: 'integer' }, description: 'Ids dos alunos que confirmaram a nova data' }, recusados: { type: 'array', items: { type: 'integer' }, description: 'Ids dos alunos que não podem na nova data' }, turma: { type: 'object', nullable: true, description: 'null quando a aula está "Sem turma"', properties: { id: { type: 'integer' }, nome: { type: 'string' } } } } },
            RespostaAviso: { type: 'object', required: ['aula_id', 'resposta'], properties: { aula_id: { type: 'integer', example: 5 }, resposta: { type: 'string', enum: ['confirmo', 'nao_posso'] } } },
            AulaEntrada: { type: 'object', required: ['titulo', 'data', 'turma_id'], description: 'turma_id é obrigatório: no POST precisa ser enviado e no PUT não pode ser null (400). Uma aula "Sem turma" volta a ter turma com um PUT enviando turma_id. Se um PUT mudar a data, a aula ganha um aviso de remarcação (data_anterior) e os alunos da turma precisam responder. Se um PUT mudar a turma, o aviso de remarcação é apagado (ele era para os alunos da turma antiga).', properties: { titulo: { type: 'string', example: 'Acordes básicos' }, descricao: { type: 'string', example: 'Dó, Ré, Mi, Fá e Sol maiores' }, data: { type: 'string', format: 'date', example: '2026-12-06' }, turma_id: { type: 'integer', example: 1 } } },

            Material: { type: 'object', properties: { id: { type: 'integer', example: 1 }, titulo: { type: 'string', example: 'Cifras da aula' }, tipo: { type: 'string', enum: ['pdf', 'video'] }, url: { type: 'string', example: 'https://exemplo.com/cifras.pdf' }, aula_id: { type: 'integer', example: 1 } } },
            MaterialEntrada: { type: 'object', required: ['titulo', 'tipo', 'url', 'aula_id'], properties: { titulo: { type: 'string', example: 'Cifras da aula' }, tipo: { type: 'string', enum: ['pdf', 'video'] }, url: { type: 'string', example: 'https://exemplo.com/cifras.pdf', description: 'Precisa ser um link válido' }, aula_id: { type: 'integer', example: 1 } } },

            Matricula: { type: 'object', properties: { id: { type: 'integer', example: 1 }, aluno_id: { type: 'integer', example: 3 }, turma_id: { type: 'integer', example: 1 }, aluno: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, email: { type: 'string' } } }, turma: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } } } },
            MatriculaEntrada: { type: 'object', required: ['aluno_id', 'turma_id'], properties: { aluno_id: { type: 'integer', example: 3, description: 'Id de um usuário com perfil aluno' }, turma_id: { type: 'integer', example: 1 } } }
        }
    }
};

// Usuários: o(a) professor(a) (perfil professora) só gerencia alunos. As descrições geradas pelo crud() ganham essa regra,
// e o 403 das rotas com {id} explica o caso do(a) professor(a) (middleware podeGerenciarUsuario).
const REGRA_PROFESSORA = ' O(a) professor(a) (perfil professora) só lista, cadastra, vê, edita e exclui usuários com perfil aluno: no cadastro e na edição feitos por ele(a), o perfil enviado é ignorado e o servidor grava "aluno".';
for (const caminho of ['/usuarios', '/usuarios/{id}']) {
    for (const operacao of Object.values(documentacao.paths[caminho])) {
        operacao.description += '.' + REGRA_PROFESSORA;
    }
}
for (const metodo of ['get', 'put', 'delete']) {
    documentacao.paths['/usuarios/{id}'][metodo].responses[403] = erro('Perfil sem permissão, ou professor(a) tentando acessar um admin ou outro(a) professor(a)');
}

// A exclusão de turma tem uma regra própria, então a descrição gerada pelo crud() ganha um complemento.
documentacao.paths['/turmas/{id}'].delete.description +=
    '. As matrículas da turma são excluídas junto (CASCADE). As aulas NÃO são excluídas: ficam com turma_id = null ("Sem turma"), com os materiais, e podem ser vinculadas a outra turma pelo PUT /aulas/{id}.';
documentacao.paths['/usuarios/{id}'].delete.description +=
    ' Ao excluir um(a) professor(a), as turmas dele(a) são excluídas (e as aulas dessas turmas ficam "Sem turma"). Ao excluir um aluno, as matrículas dele são excluídas.';

// O 500 pode acontecer em qualquer rota (o responderErro.js devolve 500 para erros inesperados).
// Em vez de repetir em cada rota, este laço passa por todas as rotas (paths) e por todos os
// métodos de cada uma (get, post...) e acrescenta o 500 na lista de respostas possíveis.
for (const caminho of Object.values(documentacao.paths)) {
    for (const operacao of Object.values(caminho)) {
        operacao.responses[500] = ERROS[500];
    }
}

module.exports = documentacao;
