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
    409: erro('Registro duplicado (ex.: email já cadastrado, aluno já matriculado na turma)')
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

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'TeachFlow - API REST (Entrega 2)',
        version: '1.0.0',
        description:
            'API do sistema de aulas de inglês: usuários, turmas, aulas, materiais e matrículas.\n\n' +
            '**Autenticação:** faça `POST /login` com email e senha. A resposta traz um `token` (JWT, válido por 2 horas). ' +
            'Clique em **Authorize** (cadeado) e cole o token: ele será enviado em todas as rotas no cabeçalho ' +
            '`Authorization: Bearer <token>`.\n\n' +
            '**Perfis:** `admin` (tudo), `professora` (turmas, aulas, materiais e matrículas) e `aluno` (só leitura das próprias turmas).\n\n' +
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
        ...crud('/usuarios', 'Usuários', 'Usuario', 'admin'),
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
        }
    },
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token recebido no POST /login' }
        },
        schemas: {
            Erro: { type: 'object', properties: { erro: { type: 'string', example: 'Dados inválidos.' }, detalhes: { type: 'array', items: { type: 'string' } } } },
            Login: { type: 'object', required: ['email', 'senha'], properties: { email: { type: 'string', example: 'admin@admin.com' }, senha: { type: 'string', example: '1234' } } },
            LoginResposta: { type: 'object', properties: { token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }, usuario: ref('UsuarioResumo') } },

            UsuarioResumo: { type: 'object', properties: { id: { type: 'integer', example: 2 }, nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, perfil: { type: 'string', example: 'professora' } } },
            Usuario: { type: 'object', description: 'A senha nunca é devolvida.', properties: { id: { type: 'integer', example: 2 }, nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, perfil: { type: 'string', enum: ['admin', 'professora', 'aluno'] }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } },
            UsuarioEntrada: { type: 'object', required: ['nome', 'email', 'senha', 'perfil'], description: 'No PUT, todos os campos são opcionais; a senha só muda se for enviada.', properties: { nome: { type: 'string', example: 'Ana' }, email: { type: 'string', example: 'ana@email.com' }, senha: { type: 'string', example: 'abc123' }, perfil: { type: 'string', enum: ['admin', 'professora', 'aluno'] } } },

            Turma: { type: 'object', properties: { id: { type: 'integer', example: 1 }, nome: { type: 'string', example: 'Inglês Básico' }, descricao: { type: 'string', nullable: true, example: 'Turma da manhã' }, professora_id: { type: 'integer', example: 2 }, professora: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, email: { type: 'string' } } } } },
            TurmaEntrada: { type: 'object', required: ['nome', 'professora_id'], properties: { nome: { type: 'string', example: 'Inglês Básico' }, descricao: { type: 'string', example: 'Turma da manhã' }, professora_id: { type: 'integer', example: 2, description: 'Id de um usuário com perfil professora' } } },
            TurmaCompleta: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, descricao: { type: 'string' }, professora: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } }, aulas: { type: 'array', items: { allOf: [ref('Aula'), { type: 'object', properties: { materiais: { type: 'array', items: ref('Material') } } }] } } } },

            Aula: { type: 'object', properties: { id: { type: 'integer', example: 1 }, titulo: { type: 'string', example: 'Present Simple' }, descricao: { type: 'string', nullable: true }, data: { type: 'string', format: 'date', example: '2026-12-06' }, turma_id: { type: 'integer', example: 1 }, turma: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } } } },
            AulaEntrada: { type: 'object', required: ['titulo', 'data', 'turma_id'], properties: { titulo: { type: 'string', example: 'Present Simple' }, descricao: { type: 'string', example: 'Verbos no presente' }, data: { type: 'string', format: 'date', example: '2026-12-06' }, turma_id: { type: 'integer', example: 1 } } },

            Material: { type: 'object', properties: { id: { type: 'integer', example: 1 }, titulo: { type: 'string', example: 'Lista de verbos' }, tipo: { type: 'string', enum: ['pdf', 'video'] }, url: { type: 'string', example: 'https://exemplo.com/verbos.pdf' }, aula_id: { type: 'integer', example: 1 } } },
            MaterialEntrada: { type: 'object', required: ['titulo', 'tipo', 'url', 'aula_id'], properties: { titulo: { type: 'string', example: 'Lista de verbos' }, tipo: { type: 'string', enum: ['pdf', 'video'] }, url: { type: 'string', example: 'https://exemplo.com/verbos.pdf', description: 'Precisa ser um link válido' }, aula_id: { type: 'integer', example: 1 } } },

            Matricula: { type: 'object', properties: { id: { type: 'integer', example: 1 }, aluno_id: { type: 'integer', example: 3 }, turma_id: { type: 'integer', example: 1 }, aluno: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' }, email: { type: 'string' } } }, turma: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } } } },
            MatriculaEntrada: { type: 'object', required: ['aluno_id', 'turma_id'], properties: { aluno_id: { type: 'integer', example: 3, description: 'Id de um usuário com perfil aluno' }, turma_id: { type: 'integer', example: 1 } } }
        }
    }
};
