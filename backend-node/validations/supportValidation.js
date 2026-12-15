const Joi = require('joi');

const recentMsgSchema = Joi.object({
  role: Joi.string().valid('user', 'assistant', 'customer', 'ai', 'staff', 'system').required(),
  content: Joi.string().trim().min(1).max(4000).required(),
});

const requestHumanSchema = Joi.object({
  sessionToken: Joi.string().trim().min(4).max(120).required().messages({
    'any.required': 'Thiếu mã phiên trò chuyện (sessionToken).',
  }),
  customerName: Joi.string().trim().max(100).allow('', null).optional(),
  recentMessages: Joi.array().items(recentMsgSchema).max(12).default([]),
});

const mySessionQuerySchema = Joi.object({
  sessionToken: Joi.string().trim().min(4).max(120).required(),
  markRead: Joi.string().valid('true', 'false').optional(),
});

const customerMessageSchema = Joi.object({
  sessionToken: Joi.string().trim().min(4).max(120).required(),
  message: Joi.string().trim().min(1).max(1500).required().messages({
    'string.empty': 'Vui lòng nhập nội dung tin nhắn.',
    'any.required': 'Vui lòng nhập nội dung tin nhắn.',
  }),
});

const backToAiSchema = Joi.object({
  sessionToken: Joi.string().trim().min(4).max(120).required(),
});

const listConversationsQuerySchema = Joi.object({
  status: Joi.string().valid('all', 'waiting_staff', 'staff_active', 'resolved').default('all'),
  searchTerm: Joi.string().trim().max(120).allow('').optional(),
});

const staffReplySchema = Joi.object({
  message: Joi.string().trim().min(1).max(2000).required().messages({
    'string.empty': 'Vui lòng nhập nội dung phản hồi.',
    'any.required': 'Vui lòng nhập nội dung phản hồi.',
  }),
});

module.exports = {
  requestHumanSchema,
  mySessionQuerySchema,
  customerMessageSchema,
  backToAiSchema,
  listConversationsQuerySchema,
  staffReplySchema,
};
