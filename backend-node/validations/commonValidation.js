const Joi = require('joi');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const ORDER_ID_OR_NUMBER_REGEX = /^([0-9a-fA-F]{24}|\d+)$/;
const PHONE_REGEX = /^(0|\+?84|\+?\d{1,3})?[0-9]{8,13}$/;

const objectIdField = (label = 'ID') =>
  Joi.string()
    .trim()
    .pattern(OBJECT_ID_REGEX)
    .messages({
      'string.base': `${label} phải là chuỗi ký tự.`,
      'string.empty': `${label} không được để trống.`,
      'string.pattern.base': `${label} không đúng định dạng ObjectId hợp lệ.`,
      'any.required': `${label} là bắt buộc.`,
    });

const idParam = Joi.object({
  id: objectIdField('ID').required(),
});

const productIdParam = Joi.object({
  productId: objectIdField('Mã sản phẩm').required(),
});

const orderIdOrNumberParam = Joi.object({
  id: Joi.string().trim().pattern(ORDER_ID_OR_NUMBER_REGEX).required().messages({
    'string.empty': 'Mã đơn hàng không được để trống.',
    'string.pattern.base': 'Mã đơn hàng không hợp lệ.',
    'any.required': 'Mã đơn hàng là bắt buộc.',
  }),
});

const sepayOrderIdParam = Joi.object({
  orderId: Joi.string().trim().pattern(ORDER_ID_OR_NUMBER_REGEX).required().messages({
    'string.empty': 'Mã đơn hàng không được để trống.',
    'string.pattern.base': 'Mã đơn hàng không hợp lệ.',
    'any.required': 'Mã đơn hàng là bắt buộc.',
  }),
});

const paginationQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Số trang (page) phải là số nguyên.',
    'number.integer': 'Số trang (page) phải là số nguyên.',
    'number.min': 'Số trang (page) tối thiểu là 1.',
  }),
  pageSize: Joi.number().integer().min(1).max(200).default(10).messages({
    'number.base': 'Kích thước trang (pageSize) phải là số nguyên.',
    'number.integer': 'Kích thước trang (pageSize) phải là số nguyên.',
    'number.min': 'Kích thước trang (pageSize) tối thiểu là 1.',
    'number.max': 'Kích thước trang (pageSize) tối đa là 200.',
  }),
  searchTerm: Joi.string().trim().max(200).allow('', null).optional().messages({
    'string.max': 'Từ khóa tìm kiếm không được vượt quá 200 ký tự.',
  }),
});

const optionalPhoneField = Joi.string()
  .trim()
  .pattern(PHONE_REGEX)
  .allow('', null)
  .optional()
  .messages({
    'string.pattern.base': 'Số điện thoại không hợp lệ (gồm 9–15 chữ số).',
  });

const requiredPhoneField = Joi.string()
  .trim()
  .pattern(PHONE_REGEX)
  .required()
  .messages({
    'string.empty': 'Vui lòng nhập số điện thoại.',
    'string.pattern.base': 'Số điện thoại không hợp lệ (gồm 9–15 chữ số).',
    'any.required': 'Số điện thoại là bắt buộc.',
  });

module.exports = {
  OBJECT_ID_REGEX,
  PHONE_REGEX,
  objectIdField,
  idParam,
  productIdParam,
  orderIdOrNumberParam,
  sepayOrderIdParam,
  paginationQuery,
  optionalPhoneField,
  requiredPhoneField,
};
