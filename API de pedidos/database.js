/**
 * @file database.js
 * @description Configuração do banco de dados SQLite usando o módulo nativo do Node.js 22+.
 * Cria as tabelas necessárias para pedidos, itens e usuários.
 */

'use strict';

const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../database.sqlite');

// Singleton da conexão com o banco
let db;

/**
 * Retorna a instância do banco de dados (abre se necessário).
 * @returns {DatabaseSync}
 */
function getDb() {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
  }
  return db;
}

/**
 * Inicializa o banco de dados criando as tabelas se não existirem.
 */
function initializeDatabase() {
  const database = getDb();

  // Habilita suporte a chaves estrangeiras
  database.exec('PRAGMA foreign_keys = ON;');

  // Tabela de usuários (autenticação JWT)
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now'))
    );
  `);

  // Tabela de pedidos
  database.exec(`
    CREATE TABLE IF NOT EXISTS "Order" (
      orderId TEXT PRIMARY KEY,
      value REAL NOT NULL,
      creationDate TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );
  `);

  // Tabela de itens do pedido (FK -> Order)
  database.exec(`
    CREATE TABLE IF NOT EXISTS Items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      orderId TEXT NOT NULL,
      productId INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      FOREIGN KEY (orderId) REFERENCES "Order"(orderId) ON DELETE CASCADE
    );
  `);

  console.log('✅ Banco de dados SQLite inicializado com sucesso.');
}

module.exports = { getDb, initializeDatabase };
