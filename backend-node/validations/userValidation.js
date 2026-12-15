const Joi = require('joi');
const { optionalPhoneField } = require('./commonValidation');

const roleField = Joi.string()
  .trim()
  .valid('Admin', 'Staff', 'User', 'admin', 'staff', 'user', 'ADMIN', 'STAFF', 'USER', 'customer')
  .optional()
  .messages({
    'any.only': 'Vai trò (role) chỉ được phép là Admin, Staff hoặc User.',
  });

const createUserSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Họ tên không được để trống.',
    'string.min': 'Họ tên phải có ít nhất 2 ký tự.',
    'string.max': 'Họ tên không được vượt quá 100 ký tự.',
    'any.required': 'Họ tên là bắt buộc.',
  }),
  email: Joi.string().trim().lowercase().email().required().messages({
    'string.empty': 'Email không được để trống.',
    'string.email': 'Email không đúng định dạng.',
    'any.required': 'Email là bắt buộc.',
  }),
  password: Joi.string().min(6).max(100).allow('', null).optional().messages({
    'string.min': 'Mật khẩu phải có ít nhất 6 ký tự.',
    'string.max': 'Mật khẩu không được vượt quá 100 ký tự.',
  }),
  phoneNumber: optionalPhoneField,
  address: Joi.string().trim().max(300).allow('', null).optional().messages({
    'string.max': 'Địa chỉ không được vượt quá 300 ký tự.',
  }),
  role: roleField,
});

const updateUserSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Họ tên không được để trống.',
    'string.min': 'Họ tên phải có ít nhất 2 ký tự.',
    'string.max': 'Họ tên không được vượt quá 100 ký tự.',
    'any.required': 'Họ tên là bắt buộc.',
  }),
  email: Joi.string().trim().lowercase().email().required().messages({
    'string.empty': 'Email không được để trống.',
    'string.email': 'Email không đúng định dạng.',
    'any.required': 'Email là bắt buộc.',
  }),
  phoneNumber: optionalPhoneField,
  address: Joi.string().trim().max(300).allow('', null).optional().messages({
    'string.max': 'Địa chỉ không được vượt quá 300 ký tự.',
  }),
  role: roleField,
});

module.exports = {
  createUserSchema,
  updateUserSchema,
};
