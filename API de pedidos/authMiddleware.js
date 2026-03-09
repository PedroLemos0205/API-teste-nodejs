/**
 * @file authMiddleware.js
 * @description Middleware de autenticação JWT usando implementação nativa (sem libs externas).
 */

'use strict';

const { verifyToken } = require('../utils/jwt');

/**
 * Valida o token Bearer no header Authorization.
 * Anexa req.user com os dados do usuário autenticado se válido.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      error: 'Não autorizado',
      message: 'Token de acesso não fornecido. Faça login em POST /auth/login.'
    });
  }

  const { valid, payload, error } = verifyToken(token);

  if (!valid) {
    return res.status(403).json({
      error: 'Acesso negado',
      message: error || 'Token inválido.'
    });
  }

  req.user = payload;
  next();
}

module.exports = { authenticateToken };
