/**
 * @file jwt.js
 * @description Implementação de JWT (HS256) usando apenas o módulo nativo `crypto` do Node.js.
 * Não depende de bibliotecas externas.
 */

'use strict';

const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'order_api_secret_key_2024';
const JWT_EXPIRES_IN = parseInt(process.env.JWT_EXPIRES_IN_SECONDS || '86400', 10); // 24h padrão

/**
 * Codifica uma string em Base64URL (formato usado em JWT).
 * @param {string|Buffer} data
 * @returns {string}
 */
function base64urlEncode(data) {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

/**
 * Decodifica uma string Base64URL.
 * @param {string} str
 * @returns {string}
 */
function base64urlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padding), 'base64').toString('utf8');
}

/**
 * Gera a assinatura HMAC-SHA256 do header.payload.
 * @param {string} headerPayload
 * @returns {string} Assinatura em Base64URL
 */
function sign(headerPayload) {
  return base64urlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(headerPayload).digest()
  );
}

/**
 * Gera um token JWT com o payload fornecido.
 * @param {Object} payload - Dados a incluir no token (ex: { id, username }).
 * @returns {string} Token JWT no formato header.payload.signature
 */
function generateToken(payload) {
  const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    ...payload,
    iat: now,
    exp: now + JWT_EXPIRES_IN
  };
  const body = base64urlEncode(JSON.stringify(claims));
  const signature = sign(`${header}.${body}`);
  return `${header}.${body}.${signature}`;
}

/**
 * Verifica e decodifica um token JWT.
 * @param {string} token
 * @returns {{ valid: boolean, payload?: Object, error?: string }}
 */
function verifyToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false, error: 'Formato de token inválido.' };
    }

    const [header, body, signature] = parts;

    // Recomputa a assinatura e compara
    const expectedSignature = sign(`${header}.${body}`);
    if (signature !== expectedSignature) {
      return { valid: false, error: 'Assinatura do token inválida.' };
    }

    const payload = JSON.parse(base64urlDecode(body));

    // Verifica expiração
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now > payload.exp) {
      return { valid: false, error: 'Token expirado. Faça login novamente.' };
    }

    return { valid: true, payload };
  } catch (err) {
    return { valid: false, error: 'Token inválido.' };
  }
}

module.exports = { generateToken, verifyToken };
