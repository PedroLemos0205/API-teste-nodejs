/**
 * @file password.js
 * @description Utilitários para hash e verificação de senhas usando PBKDF2 (nativo do Node.js).
 * Não depende de bibliotecas externas.
 */

'use strict';

const crypto = require('crypto');

const ITERATIONS = 100000;
const KEY_LENGTH = 64;
const DIGEST = 'sha512';
const SALT_LENGTH = 16;

/**
 * Gera o hash de uma senha usando PBKDF2 com salt aleatório.
 * @param {string} password - Senha em texto plano.
 * @returns {string} Hash no formato "salt:hash" (hex)
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verifica se uma senha em texto plano corresponde ao hash armazenado.
 * @param {string} password - Senha em texto plano.
 * @param {string} storedHash - Hash no formato "salt:hash"
 * @returns {boolean}
 */
function verifyPassword(password, storedHash) {
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
  // Comparação segura contra timing attacks
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

module.exports = { hashPassword, verifyPassword };
