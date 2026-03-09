/**
 * @file authController.js
 * @description Controller de autenticação — registro e login com JWT.
 * Usa apenas módulos nativos do Node.js (sem dependências externas).
 */

'use strict';

const UserModel = require('../models/userModel');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateToken } = require('../utils/jwt');

const AuthController = {

  /**
   * POST /auth/register
   * Cria um novo usuário com senha hasheada via PBKDF2.
   */
  register(req, res) {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'Os campos username e password são obrigatórios.'
        });
      }

      if (password.length < 6) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'A senha deve ter no mínimo 6 caracteres.'
        });
      }

      if (UserModel.findByUsername(username)) {
        return res.status(409).json({
          error: 'Conflito',
          message: 'Username já está em uso.'
        });
      }

      const hashed = hashPassword(password);
      const user = UserModel.create(username, hashed);

      return res.status(201).json({
        message: 'Usuário registrado com sucesso.',
        data: { id: user.id, username: user.username }
      });

    } catch (err) {
      console.error('[AuthController.register]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao registrar usuário.' });
    }
  },

  /**
   * POST /auth/login
   * Valida credenciais e retorna um token JWT.
   */
  login(req, res) {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'Os campos username e password são obrigatórios.'
        });
      }

      const user = UserModel.findByUsername(username);
      if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({
          error: 'Não autorizado',
          message: 'Credenciais inválidas.'
        });
      }

      const token = generateToken({ id: user.id, username: user.username });
      const expiresIn = process.env.JWT_EXPIRES_IN_SECONDS || '86400';

      return res.status(200).json({
        message: 'Login realizado com sucesso.',
        token,
        expiresIn: `${expiresIn}s`
      });

    } catch (err) {
      console.error('[AuthController.login]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao realizar login.' });
    }
  }
};

module.exports = AuthController;
