const Joi = require('joi');
const { optionalPhoneField } = require('./commonValidation');

const emailField = Joi.string().trim().lowercase().email().required().messages({
  'string.empty': 'Email không được để trống.',
  'string.email': 'Địa chỉ email không đúng định dạng.',
  'any.required': 'Vui lòng nhập email.',
});

const otpField = Joi.alternatives()
  .try(
    Joi.string().trim().pattern(/^\d{6}$/),
    Joi.number().integer().min(100000).max(999999)
  )
  .required()
  .messages({
    'alternatives.match': 'Mã OTP phải gồm đúng 6 chữ số.',
    'string.empty': 'Vui lòng nhập mã OTP.',
    'string.pattern.base': 'Mã OTP phải gồm đúng 6 chữ số.',
    'any.required': 'Mã OTP là bắt buộc.',
  });

const loginSchema = Joi.object({
  email: emailField,
  password: Joi.string().min(1).required().messages({
    'string.empty': 'Mật khẩu không được để trống.',
    'any.required': 'Vui lòng nhập mật khẩu.',
  }),
});

const registerSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Họ và tên không được để trống.',
    'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
    'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
    'any.required': 'Vui lòng nhập họ và tên.',
  }),
  email: emailField,
  password: Joi.string().min(6).max(100).required().messages({
    'string.empty': 'Mật khẩu không được để trống.',
    'string.min': 'Mật khẩu phải có ít nhất 6 ký tự.',
    'string.max': 'Mật khẩu không được vượt quá 100 ký tự.',
    'any.required': 'Vui lòng nhập mật khẩu.',
  }),
  phoneNumber: optionalPhoneField,
});

const verifyEmailSchema = Joi.object({
  email: emailField,
  otp: otpField,
});

const emailOnlySchema = Joi.object({
  email: emailField,
});

const resetPasswordSchema = Joi.object({
  email: emailField,
  otp: otpField,
  newPassword: Joi.string().min(6).max(100).required().messages({
    'string.empty': 'Mật khẩu mới không được để trống.',
    'string.min': 'Mật khẩu mới phải có ít nhất 6 ký tự.',
    'string.max': 'Mật khẩu mới không được vượt quá 100 ký tự.',
    'any.required': 'Vui lòng nhập mật khẩu mới.',
  }),
});

module.exports = {
  loginSchema,
  registerSchema,
  verifyEmailSchema,
  emailOnlySchema,
  resetPasswordSchema,
};
