/**
 * @file orderController.js
 * @description Controller de pedidos — lógica de negócio para CRUD de pedidos.
 */

'use strict';

const OrderModel = require('../models/orderModel');
const { mapRequestToDb, mapUpdateRequestToDb } = require('../utils/mapper');

const OrderController = {

  /**
   * POST /order
   * Cria um novo pedido com mapeamento de campos.
   */
  create(req, res) {
    try {
      const { numeroPedido, valorTotal, dataCriacao, items } = req.body;

      // Validação dos campos obrigatórios
      if (!numeroPedido || valorTotal === undefined || !dataCriacao || !items) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'Campos obrigatórios: numeroPedido, valorTotal, dataCriacao, items.'
        });
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'O campo items deve ser um array com pelo menos um elemento.'
        });
      }

      for (const item of items) {
        if (!item.idItem || item.quantidadeItem === undefined || item.valorItem === undefined) {
          return res.status(400).json({
            error: 'Dados inválidos',
            message: 'Cada item deve conter: idItem, quantidadeItem e valorItem.'
          });
        }
      }

      if (isNaN(new Date(dataCriacao).getTime())) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'O campo dataCriacao deve ser uma data válida em formato ISO 8601.'
        });
      }

      if (OrderModel.exists(numeroPedido)) {
        return res.status(409).json({
          error: 'Conflito',
          message: `Já existe um pedido com o número '${numeroPedido}'.`
        });
      }

      // Mapeia e persiste
      const mapped = mapRequestToDb(req.body);
      const created = OrderModel.create(mapped);

      return res.status(201).json({
        message: 'Pedido criado com sucesso.',
        data: created
      });

    } catch (err) {
      console.error('[OrderController.create]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao criar pedido.' });
    }
  },

  /**
   * GET /order/:orderId
   * Busca um pedido pelo número do pedido.
   */
  getById(req, res) {
    try {
      const { orderId } = req.params;
      const order = OrderModel.findById(orderId);

      if (!order) {
        return res.status(404).json({
          error: 'Não encontrado',
          message: `Pedido '${orderId}' não foi encontrado.`
        });
      }

      return res.status(200).json({
        message: 'Pedido encontrado.',
        data: order
      });

    } catch (err) {
      console.error('[OrderController.getById]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao buscar pedido.' });
    }
  },

  /**
   * GET /order/list
   * Lista todos os pedidos.
   */
  listAll(req, res) {
    try {
      const orders = OrderModel.findAll();

      return res.status(200).json({
        message: `${orders.length} pedido(s) encontrado(s).`,
        total: orders.length,
        data: orders
      });

    } catch (err) {
      console.error('[OrderController.listAll]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao listar pedidos.' });
    }
  },

  /**
   * PUT /order/:orderId
   * Atualiza um pedido existente.
   */
  update(req, res) {
    try {
      const { orderId } = req.params;

      if (!OrderModel.exists(orderId)) {
        return res.status(404).json({
          error: 'Não encontrado',
          message: `Pedido '${orderId}' não foi encontrado.`
        });
      }

      const updateData = mapUpdateRequestToDb(req.body);

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({
          error: 'Dados inválidos',
          message: 'Nenhum campo válido para atualização foi enviado (valorTotal, dataCriacao, items).'
        });
      }

      const updated = OrderModel.update(orderId, updateData);

      return res.status(200).json({
        message: 'Pedido atualizado com sucesso.',
        data: updated
      });

    } catch (err) {
      console.error('[OrderController.update]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao atualizar pedido.' });
    }
  },

  /**
   * DELETE /order/:orderId
   * Remove um pedido pelo número.
   */
  delete(req, res) {
    try {
      const { orderId } = req.params;
      const deleted = OrderModel.delete(orderId);

      if (!deleted) {
        return res.status(404).json({
          error: 'Não encontrado',
          message: `Pedido '${orderId}' não foi encontrado.`
        });
      }

      return res.status(200).json({
        message: `Pedido '${orderId}' removido com sucesso.`
      });

    } catch (err) {
      console.error('[OrderController.delete]', err);
      return res.status(500).json({ error: 'Erro interno', message: 'Erro ao deletar pedido.' });
    }
  }
};

module.exports = OrderController;
