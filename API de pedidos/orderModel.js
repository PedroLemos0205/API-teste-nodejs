/**
 * @file orderModel.js
 * @description Model de pedidos — operações CRUD usando SQLite nativo do Node.js 22+.
 */

'use strict';

const { getDb } = require('../config/database');

const OrderModel = {

  /**
   * Cria um pedido e seus itens de forma atômica.
   * @param {Object} data - { orderId, value, creationDate, items[] }
   * @returns {Object} Pedido criado com itens.
   */
  create(data) {
    const db = getDb();
    const { orderId, value, creationDate, items } = data;

    const insertOrder = db.prepare(`
      INSERT INTO "Order" (orderId, value, creationDate)
      VALUES (?, ?, ?)
    `);

    const insertItem = db.prepare(`
      INSERT INTO Items (orderId, productId, quantity, price)
      VALUES (?, ?, ?, ?)
    `);

    // Executa inserção em transação para garantir atomicidade
    db.exec('BEGIN');
    try {
      insertOrder.run(orderId, value, creationDate);
      for (const item of items) {
        insertItem.run(orderId, item.productId, item.quantity, item.price);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return OrderModel.findById(orderId);
  },

  /**
   * Busca um pedido pelo ID incluindo seus itens.
   * @param {string} orderId
   * @returns {Object|null}
   */
  findById(orderId) {
    const db = getDb();

    const order = db.prepare(`SELECT * FROM "Order" WHERE orderId = ?`).get(orderId);
    if (!order) return null;

    const items = db.prepare(`
      SELECT productId, quantity, price FROM Items WHERE orderId = ?
    `).all(orderId);

    return { ...order, items };
  },

  /**
   * Lista todos os pedidos com seus itens.
   * @returns {Array}
   */
  findAll() {
    const db = getDb();
    const orders = db.prepare(`SELECT * FROM "Order" ORDER BY createdAt DESC`).all();

    return orders.map(order => {
      const items = db.prepare(`
        SELECT productId, quantity, price FROM Items WHERE orderId = ?
      `).all(order.orderId);
      return { ...order, items };
    });
  },

  /**
   * Atualiza um pedido existente (parcial ou total).
   * @param {string} orderId
   * @param {Object} data - Campos para atualizar
   * @returns {Object|null}
   */
  update(orderId, data) {
    const db = getDb();
    const existing = OrderModel.findById(orderId);
    if (!existing) return null;

    const { value, creationDate, items } = data;

    db.exec('BEGIN');
    try {
      db.prepare(`
        UPDATE "Order"
        SET value = ?, creationDate = ?, updatedAt = datetime('now')
        WHERE orderId = ?
      `).run(
        value ?? existing.value,
        creationDate ?? existing.creationDate,
        orderId
      );

      if (items && items.length > 0) {
        db.prepare(`DELETE FROM Items WHERE orderId = ?`).run(orderId);
        const insertItem = db.prepare(`
          INSERT INTO Items (orderId, productId, quantity, price)
          VALUES (?, ?, ?, ?)
        `);
        for (const item of items) {
          insertItem.run(orderId, item.productId, item.quantity, item.price);
        }
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return OrderModel.findById(orderId);
  },

  /**
   * Remove um pedido pelo ID (itens removidos em cascata).
   * @param {string} orderId
   * @returns {boolean}
   */
  delete(orderId) {
    const db = getDb();
    const result = db.prepare(`DELETE FROM "Order" WHERE orderId = ?`).run(orderId);
    return result.changes > 0;
  },

  /**
   * Verifica se um pedido existe.
   * @param {string} orderId
   * @returns {boolean}
   */
  exists(orderId) {
    const db = getDb();
    return !!db.prepare(`SELECT 1 FROM "Order" WHERE orderId = ?`).get(orderId);
  }
};

module.exports = OrderModel;
