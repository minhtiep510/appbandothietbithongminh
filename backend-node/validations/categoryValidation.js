const Joi = require('joi');

const categoryBodySchema = Joi.object({
  name: Joi.string().trim().min(1).max(150).required().messages({
    'string.empty': 'Tên danh mục không được để trống.',
    'string.min': 'Tên danh mục không được để trống.',
    'string.max': 'Tên danh mục không được vượt quá 150 ký tự.',
    'any.required': 'Tên danh mục là bắt buộc.',
  }),
  description: Joi.string().trim().max(1000).allow('', null).optional().messages({
    'string.max': 'Mô tả danh mục không được vượt quá 1000 ký tự.',
  }),
});

module.exports = {
  createCategorySchema: categoryBodySchema,
  updateCategorySchema: categoryBodySchema,
};
