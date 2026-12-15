const Joi = require('joi');

const monthlyRevenueQuerySchema = Joi.object({
  year: Joi.number().integer().min(2000).max(2100).optional().messages({
    'number.base': 'Năm thống kê (year) phải là số nguyên.',
    'number.integer': 'Năm thống kê (year) phải là số nguyên.',
    'number.min': 'Năm thống kê (year) không hợp lệ.',
    'number.max': 'Năm thống kê (year) không hợp lệ.',
  }),
});

const bestSellersQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).optional().messages({
    'number.base': 'Giới hạn số lượng (limit) phải là số nguyên.',
    'number.integer': 'Giới hạn số lượng (limit) phải là số nguyên.',
    'number.min': 'Giới hạn số lượng (limit) tối thiểu là 1.',
    'number.max': 'Giới hạn số lượng (limit) tối đa là 50.',
  }),
});

const sepayWebhookSchema = Joi.object({
  transferAmount: Joi.number().min(0).optional().messages({
    'number.base': 'Số tiền giao dịch (transferAmount) không hợp lệ.',
    'number.min': 'Số tiền giao dịch không được âm.',
  }),
  content: Joi.string().allow('', null).optional(),
  description: Joi.string().allow('', null).optional(),
  transferType: Joi.string().allow('', null).optional(),
}).required();

module.exports = {
  monthlyRevenueQuerySchema,
  bestSellersQuerySchema,
  sepayWebhookSchema,
};
