/**
 * @file mapper.js
 * @description Mapeamento dos campos do request para o formato do banco de dados.
 *
 * Transformação:
 *   numeroPedido     → orderId
 *   valorTotal       → value
 *   dataCriacao      → creationDate (normalizado para ISO 8601)
 *   items[].idItem         → items[].productId
 *   items[].quantidadeItem → items[].quantity
 *   items[].valorItem      → items[].price
 */

'use strict';

/**
 * Mapeia o body completo do request para o formato do banco de dados.
 * @param {Object} body
 * @returns {Object}
 */
function mapRequestToDb(body) {
  return {
    orderId: body.numeroPedido,
    value: body.valorTotal,
    creationDate: new Date(body.dataCriacao).toISOString(),
    items: (body.items || []).map(item => ({
      productId: parseInt(item.idItem, 10),
      quantity: item.quantidadeItem,
      price: item.valorItem
    }))
  };
}

/**
 * Mapeia apenas os campos presentes no body para atualização parcial.
 * @param {Object} body
 * @returns {Object}
 */
function mapUpdateRequestToDb(body) {
  const result = {};

  if (body.valorTotal !== undefined)  result.value = body.valorTotal;
  if (body.dataCriacao !== undefined) result.creationDate = new Date(body.dataCriacao).toISOString();
  if (Array.isArray(body.items)) {
    result.items = body.items.map(item => ({
      productId: parseInt(item.idItem, 10),
      quantity: item.quantidadeItem,
      price: item.valorItem
    }));
  }

  return result;
}

module.exports = { mapRequestToDb, mapUpdateRequestToDb };
