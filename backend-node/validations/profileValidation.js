const Joi = require('joi');
const { optionalPhoneField } = require('./commonValidation');

const updateProfileSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).optional().messages({
    'string.empty': 'Họ và tên không được để trống.',
    'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
    'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
  }),
  phoneNumber: optionalPhoneField,
  address: Joi.string().trim().max(300).allow('', null).optional().messages({
    'string.max': 'Địa chỉ không được vượt quá 300 ký tự.',
  }),
});

const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().min(1).required().messages({
    'string.empty': 'Vui lòng nhập mật khẩu hiện tại.',
    'any.required': 'Mật khẩu hiện tại là bắt buộc.',
  }),
  newPassword: Joi.string().min(6).max(100).required().messages({
    'string.empty': 'Vui lòng nhập mật khẩu mới.',
    'string.min': 'Mật khẩu mới phải có ít nhất 6 ký tự.',
    'string.max': 'Mật khẩu mới không được vượt quá 100 ký tự.',
    'any.required': 'Mật khẩu mới là bắt buộc.',
  }),
});

module.exports = {
  updateProfileSchema,
  changePasswordSchema,
};
