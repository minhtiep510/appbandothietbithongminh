const Joi = require('joi');
const { objectIdField } = require('./commonValidation');

const addToCartSchema = Joi.object({
  productVariantId: objectIdField('Biến thể sản phẩm').required(),
  quantity: Joi.number().integer().min(1).max(999).default(1).messages({
    'number.base': 'Số lượng sản phẩm phải là số nguyên.',
    'number.integer': 'Số lượng sản phẩm phải là số nguyên.',
    'number.min': 'Số lượng thêm vào giỏ tối thiểu là 1.',
    'number.max': 'Số lượng sản phẩm không được vượt quá 999.',
  }),
});

const updateCartItemSchema = Joi.object({
  quantity: Joi.number().integer().min(0).max(999).required().messages({
    'number.base': 'Số lượng sản phẩm phải là số nguyên.',
    'number.integer': 'Số lượng sản phẩm phải là số nguyên.',
    'number.min': 'Số lượng sản phẩm không được âm.',
    'number.max': 'Số lượng sản phẩm không được vượt quá 999.',
    'any.required': 'Vui lòng cung cấp số lượng cần cập nhật.',
  }),
});

module.exports = {
  addToCartSchema,
  updateCartItemSchema,
};
