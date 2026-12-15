const Joi = require('joi');

const bannerQuerySchema = Joi.object({
  isActive: Joi.string().trim().valid('true', 'false', '').optional().messages({
    'any.only': 'Tham số isActive chỉ chấp nhận true hoặc false.',
  }),
});

const bannerBodySchema = Joi.object({
  title: Joi.string().trim().min(1).max(200).required().messages({
    'string.empty': 'Tiêu đề banner không được để trống.',
    'string.max': 'Tiêu đề banner không được vượt quá 200 ký tự.',
    'any.required': 'Vui lòng nhập tiêu đề banner.',
  }),
  imageUrl: Joi.string().trim().min(1).required().messages({
    'string.empty': 'Hình ảnh banner không được để trống.',
    'any.required': 'Vui lòng tải lên hoặc nhập đường dẫn ảnh banner.',
  }),
  linkUrl: Joi.string().trim().max(500).allow('', null).optional().messages({
    'string.max': 'Đường dẫn liên kết không được vượt quá 500 ký tự.',
  }),
  isActive: Joi.boolean().default(true).messages({
    'boolean.base': 'Trạng thái hiển thị (isActive) phải là boolean.',
  }),
  displayOrder: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Thứ tự hiển thị phải là số nguyên.',
    'number.integer': 'Thứ tự hiển thị phải là số nguyên.',
    'number.min': 'Thứ tự hiển thị không được nhỏ hơn 0.',
  }),
});

module.exports = {
  bannerQuerySchema,
  createBannerSchema: bannerBodySchema,
  updateBannerSchema: bannerBodySchema,
};
