const Joi = require('joi');

const COUPON_CODE_REGEX = /^[A-Za-z0-9_-]{2,50}$/;
const VALID_RANKS = ['All', 'Bronze', 'Silver', 'Gold', 'Diamond'];

const createCouponSchema = Joi.object({
  code: Joi.string().trim().uppercase().pattern(COUPON_CODE_REGEX).required().messages({
    'string.empty': 'Vui lòng nhập mã coupon.',
    'string.pattern.base': 'Mã coupon dài 2–50 ký tự, chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.',
    'any.required': 'Vui lòng nhập mã coupon.',
  }),
  discountAmount: Joi.number().greater(0).required().messages({
    'number.base': 'Số tiền giảm giá phải là số.',
    'number.greater': 'Số tiền giảm giá phải lớn hơn 0.',
    'any.required': 'Vui lòng nhập số tiền giảm giá.',
  }),
  minimumOrderAmount: Joi.number().min(0).default(0).messages({
    'number.base': 'Giá trị đơn hàng tối thiểu phải là số.',
    'number.min': 'Giá trị đơn hàng tối thiểu không được nhỏ hơn 0.',
  }),
  requiredRank: Joi.string().trim().valid(...VALID_RANKS, '').default('All').messages({
    'any.only': 'Hạng thành viên yêu cầu không hợp lệ (All, Bronze, Silver, Gold, Diamond).',
  }),
  usageLimit: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Giới hạn lượt dùng phải là số nguyên.',
    'number.integer': 'Giới hạn lượt dùng phải là số nguyên.',
    'number.min': 'Giới hạn lượt dùng không được nhỏ hơn 0.',
  }),
  expirationDate: Joi.date().required().messages({
    'date.base': 'Ngày hết hạn không đúng định dạng ngày tháng.',
    'any.required': 'Vui lòng chọn ngày hết hạn cho mã giảm giá.',
  }),
  isActive: Joi.boolean().default(true).messages({
    'boolean.base': 'Trạng thái kích hoạt (isActive) phải là kiểu boolean.',
  }),
});

const updateCouponSchema = Joi.object({
  code: Joi.string().trim().uppercase().pattern(COUPON_CODE_REGEX).optional().messages({
    'string.empty': 'Mã coupon không được để trống.',
    'string.pattern.base': 'Mã coupon dài 2–50 ký tự, chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.',
  }),
  discountAmount: Joi.number().greater(0).optional().messages({
    'number.base': 'Số tiền giảm giá phải là số.',
    'number.greater': 'Số tiền giảm giá phải lớn hơn 0.',
  }),
  minimumOrderAmount: Joi.number().min(0).optional().messages({
    'number.base': 'Giá trị đơn hàng tối thiểu phải là số.',
    'number.min': 'Giá trị đơn hàng tối thiểu không được nhỏ hơn 0.',
  }),
  requiredRank: Joi.string().trim().valid(...VALID_RANKS, '').optional().messages({
    'any.only': 'Hạng thành viên yêu cầu không hợp lệ (All, Bronze, Silver, Gold, Diamond).',
  }),
  usageLimit: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Giới hạn lượt dùng phải là số nguyên.',
    'number.integer': 'Giới hạn lượt dùng phải là số nguyên.',
    'number.min': 'Giới hạn lượt dùng không được nhỏ hơn 0.',
  }),
  expirationDate: Joi.date().optional().messages({
    'date.base': 'Ngày hết hạn không đúng định dạng ngày tháng.',
  }),
  isActive: Joi.boolean().optional(),
});

const applyCouponSchema = Joi.object({
  code: Joi.string().trim().min(1).max(50).required().messages({
    'string.empty': 'Vui lòng nhập mã giảm giá.',
    'string.max': 'Mã giảm giá không được vượt quá 50 ký tự.',
    'any.required': 'Vui lòng nhập mã giảm giá.',
  }),
  orderAmount: Joi.number().min(0).default(0).messages({
    'number.base': 'Tổng tiền đơn hàng phải là số.',
    'number.min': 'Tổng tiền đơn hàng không được nhỏ hơn 0.',
  }),
});

module.exports = {
  createCouponSchema,
  updateCouponSchema,
  applyCouponSchema,
};
