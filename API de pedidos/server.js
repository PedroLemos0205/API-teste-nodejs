/**
 * @file server.js
 * @description Servidor HTTP da Order Management API.
 * Implementado com o módulo nativo `http` do Node.js — sem dependências externas.
 *
 * Rotas disponíveis:
 *   POST   /auth/register
 *   POST   /auth/login
 *   POST   /order
 *   GET    /order/list
 *   GET    /order/:orderId
 *   PUT    /order/:orderId
 *   DELETE /order/:orderId
 *   GET    /                → healthcheck
 *   GET    /api-docs        → Documentação OpenAPI (JSON)
 */

'use strict';

require('./utils/env');  // Carrega variáveis de ambiente do .env

const http = require('http');
const { initializeDatabase } = require('./config/database');

// Controllers
const AuthController  = require('./controllers/authController');
const OrderController = require('./controllers/orderController');

// Middleware de autenticação JWT
const { authenticateToken } = require('./middlewares/authMiddleware');

const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────────────────────
// Helpers de request/response
// ─────────────────────────────────────────────────────────────

/**
 * Lê o body completo da requisição como JSON.
 * @param {http.IncomingMessage} req
 * @returns {Promise<Object>}
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON inválido no body da requisição.'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Envia uma resposta JSON padronizada.
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {Object} data
 */
function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Powered-By': 'Order-API/1.0'
  });
  res.end(body);
}

// ─────────────────────────────────────────────────────────────
// Wrapper para adaptar controllers ao http nativo
// Cria objetos req/res compatíveis com o padrão Express-like
// ─────────────────────────────────────────────────────────────

/**
 * Cria um objeto de requisição simplificado.
 * @param {http.IncomingMessage} req
 * @param {Object} body
 * @param {Object} params - Parâmetros extraídos da URL (ex: { orderId: '...' })
 * @returns {Object}
 */
function makeReq(req, body, params = {}) {
  return {
    method: req.method,
    url: req.url,
    headers: req.headers,
    body,
    params,
    user: null  // Preenchido pelo middleware JWT
  };
}

/**
 * Cria um objeto de resposta simplificado que escreve para res do http.
 * @param {http.ServerResponse} nativeRes
 * @returns {Object}
 */
function makeRes(nativeRes) {
  let _status = 200;
  return {
    status(code) { _status = code; return this; },
    json(data)   { sendJson(nativeRes, _status, data); }
  };
}

// ─────────────────────────────────────────────────────────────
// Roteador manual
// ─────────────────────────────────────────────────────────────

/**
 * Extrai o parâmetro dinâmico :orderId da URL.
 * Ex: "/order/v10089015vdb-01" → "v10089015vdb-01"
 * @param {string} url
 * @returns {string|null}
 */
function extractOrderId(url) {
  const parts = url.split('?')[0].split('/').filter(Boolean);
  // parts = ['order', '<orderId>']
  if (parts.length === 2 && parts[0] === 'order') {
    return decodeURIComponent(parts[1]);
  }
  return null;
}

/**
 * Roteador principal — analisa method + pathname e chama o handler correto.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 * @param {Object} body - Body já parseado
 */
async function router(req, res, body) {
  const pathname = req.url.split('?')[0];
  const method   = req.method.toUpperCase();

  // ── Healthcheck ──────────────────────────────────────────
  if (method === 'GET' && pathname === '/') {
    return sendJson(res, 200, {
      status: 'online',
      message: 'Order Management API está funcionando!',
      version: '1.0.0',
      docs: `http://localhost:${PORT}/api-docs`
    });
  }

  // ── Documentação OpenAPI (JSON) ───────────────────────────
  if (method === 'GET' && pathname === '/api-docs') {
    return sendJson(res, 200, getSwaggerDoc());
  }

  // ── Auth: POST /auth/register ─────────────────────────────
  if (method === 'POST' && pathname === '/auth/register') {
    return AuthController.register(makeReq(req, body), makeRes(res));
  }

  // ── Auth: POST /auth/login ────────────────────────────────
  if (method === 'POST' && pathname === '/auth/login') {
    return AuthController.login(makeReq(req, body), makeRes(res));
  }

  // ── Rotas protegidas por JWT ──────────────────────────────
  const fakeReq = makeReq(req, body);
  const fakeRes = makeRes(res);

  // Middleware de autenticação (síncrono, retorna falso se negado)
  let jwtPassed = false;
  authenticateToken(fakeReq, fakeRes, () => { jwtPassed = true; });
  if (!jwtPassed) return; // resposta de erro já foi enviada

  // GET /order/list
  if (method === 'GET' && pathname === '/order/list') {
    return OrderController.listAll(fakeReq, fakeRes);
  }

  // POST /order
  if (method === 'POST' && pathname === '/order') {
    return OrderController.create(fakeReq, fakeRes);
  }

  // GET|PUT|DELETE /order/:orderId
  const orderId = extractOrderId(pathname);
  if (orderId) {
    fakeReq.params = { orderId };

    if (method === 'GET')    return OrderController.getById(fakeReq, fakeRes);
    if (method === 'PUT')    return OrderController.update(fakeReq, fakeRes);
    if (method === 'DELETE') return OrderController.delete(fakeReq, fakeRes);
  }

  // 404 — rota não encontrada
  sendJson(res, 404, {
    error: 'Rota não encontrada',
    message: `${method} ${pathname} não existe nesta API.`
  });
}

// ─────────────────────────────────────────────────────────────
// Documentação OpenAPI embutida (acessível em GET /api-docs)
// ─────────────────────────────────────────────────────────────

function getSwaggerDoc() {
  return {
    openapi: '3.0.0',
    info: {
      title: 'Order Management API',
      version: '1.0.0',
      description: 'API RESTful para gerenciamento de pedidos. Zero dependências externas — 100% Node.js nativo.'
    },
    servers: [{ url: `http://localhost:${PORT}` }],
    tags: [
      { name: 'Auth', description: 'Registro e login' },
      { name: 'Orders', description: 'CRUD de pedidos' }
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      },
      schemas: {
        OrderRequest: {
          type: 'object',
          required: ['numeroPedido', 'valorTotal', 'dataCriacao', 'items'],
          properties: {
            numeroPedido: { type: 'string', example: 'v10089015vdb-01' },
            valorTotal:   { type: 'number', example: 10000 },
            dataCriacao:  { type: 'string', format: 'date-time', example: '2023-07-19T12:24:11.5299601+00:00' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                required: ['idItem', 'quantidadeItem', 'valorItem'],
                properties: {
                  idItem:         { type: 'string',  example: '2434' },
                  quantidadeItem: { type: 'integer', example: 1 },
                  valorItem:      { type: 'number',  example: 1000 }
                }
              }
            }
          }
        }
      }
    },
    paths: {
      '/auth/register': {
        post: {
          tags: ['Auth'], summary: 'Registrar usuário',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { username: { type: 'string' }, password: { type: 'string' } } } } } },
          responses: { '201': { description: 'Usuário criado' }, '409': { description: 'Usuário já existe' } }
        }
      },
      '/auth/login': {
        post: {
          tags: ['Auth'], summary: 'Login — obtém token JWT',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { username: { type: 'string' }, password: { type: 'string' } } } } } },
          responses: { '200': { description: 'Token JWT retornado' }, '401': { description: 'Credenciais inválidas' } }
        }
      },
      '/order': {
        post: {
          tags: ['Orders'], summary: 'Criar pedido', security: [{ bearerAuth: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: { '$ref': '#/components/schemas/OrderRequest' } } } },
          responses: { '201': { description: 'Pedido criado' }, '409': { description: 'Pedido já existe' } }
        }
      },
      '/order/list': {
        get: {
          tags: ['Orders'], summary: 'Listar todos os pedidos', security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Lista de pedidos' } }
        }
      },
      '/order/{orderId}': {
        get: {
          tags: ['Orders'], summary: 'Buscar pedido por ID', security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'orderId', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Pedido encontrado' }, '404': { description: 'Não encontrado' } }
        },
        put: {
          tags: ['Orders'], summary: 'Atualizar pedido', security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'orderId', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { '$ref': '#/components/schemas/OrderRequest' } } } },
          responses: { '200': { description: 'Pedido atualizado' }, '404': { description: 'Não encontrado' } }
        },
        delete: {
          tags: ['Orders'], summary: 'Deletar pedido', security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'orderId', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Pedido removido' }, '404': { description: 'Não encontrado' } }
        }
      }
    }
  };
}

// ─────────────────────────────────────────────────────────────
// Servidor HTTP
// ─────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);

  // Adiciona headers CORS para facilitar uso com ferramentas externas
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  try {
    const body = await readBody(req);
    await router(req, res, body);
  } catch (err) {
    console.error('Erro ao processar requisição:', err.message);
    sendJson(res, 400, {
      error: 'Requisição inválida',
      message: err.message
    });
  }
});

// ─────────────────────────────────────────────────────────────
// Inicialização
// ─────────────────────────────────────────────────────────────

initializeDatabase();

server.listen(PORT, () => {
  console.log('');
  console.log('🚀  Order Management API iniciada!');
  console.log(`📡  Servidor:      http://localhost:${PORT}`);
  console.log(`📋  Documentação:  http://localhost:${PORT}/api-docs`);
  console.log('');
  console.log('  Endpoints:');
  console.log('    POST   /auth/register');
  console.log('    POST   /auth/login');
  console.log('    POST   /order');
  console.log('    GET    /order/list');
  console.log('    GET    /order/:orderId');
  console.log('    PUT    /order/:orderId');
  console.log('    DELETE /order/:orderId');
  console.log('');
});

module.exports = server;
