const Joi = require('joi');

const chatMessageItemSchema = Joi.object({
  role: Joi.string().valid('user', 'assistant').required(),
  content: Joi.string().trim().max(4000).required(),
  productIds: Joi.array().items(Joi.string().trim()).max(10).optional(),
});

const askChatSchema = Joi.object({
  message: Joi.string().trim().min(1).max(1000).required().messages({
    'string.empty': 'Vui lòng nhập nội dung tin nhắn.',
    'string.max': 'Tin nhắn không được vượt quá 1000 ký tự.',
    'any.required': 'Vui lòng nhập nội dung tin nhắn.',
  }),
  history: Joi.array().items(chatMessageItemSchema).max(16).default([]),
});

module.exports = {
  askChatSchema,
};
