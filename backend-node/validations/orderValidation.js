const Joi = require('joi');
const { requiredPhoneField } = require('./commonValidation');

const ORDER_STATUS_REGEX = /^(pending|processing|shipped|delivered|cancelled)$/i;
const PAYMENT_STATUS_REGEX = /^(Unpaid|Paid)$/i;

const orderStatusField = Joi.string()
  .trim()
  .pattern(ORDER_STATUS_REGEX)
  .messages({
    'string.empty': 'Trạng thái đơn hàng không được để trống.',
    'string.pattern.base':
      'Trạng thái đơn hàng chỉ được phép là: pending, processing, shipped, delivered hoặc cancelled.',
    'any.required': 'Trạng thái đơn hàng là bắt buộc.',
  });

const paymentStatusField = Joi.string()
  .trim()
  .pattern(PAYMENT_STATUS_REGEX)
  .messages({
    'string.empty': 'Trạng thái thanh toán không được để trống.',
    'string.pattern.base': 'Trạng thái thanh toán chỉ được phép là: Unpaid hoặc Paid.',
    'any.required': 'Trạng thái thanh toán là bắt buộc.',
  });

const orderQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Số trang (page) phải là số nguyên.',
    'number.min': 'Số trang (page) tối thiểu là 1.',
  }),
  pageSize: Joi.number().integer().min(1).max(200).default(10).messages({
    'number.base': 'Kích thước trang (pageSize) phải là số nguyên.',
    'number.min': 'Kích thước trang (pageSize) tối thiểu là 1.',
    'number.max': 'Kích thước trang (pageSize) tối đa là 200.',
  }),
  searchTerm: Joi.string().trim().max(200).allow('', null).optional(),
  status: Joi.string().trim().pattern(ORDER_STATUS_REGEX).allow('', null).optional().messages({
    'string.pattern.base': 'Bộ lọc trạng thái đơn hàng không hợp lệ.',
  }),
});

const checkoutSchema = Joi.object({
  shippingAddress: Joi.string().trim().min(5).max(500).required().messages({
    'string.empty': 'Địa chỉ giao hàng không được để trống.',
    'string.min': 'Địa chỉ giao hàng phải có ít nhất 5 ký tự.',
    'string.max': 'Địa chỉ giao hàng không được vượt quá 500 ký tự.',
    'any.required': 'Vui lòng nhập địa chỉ giao hàng.',
  }),
  phone: requiredPhoneField,
  paymentMethod: Joi.string()
    .trim()
    .valid('COD', 'VietQR', 'BankTransfer')
    .default('COD')
    .messages({
      'any.only': 'Phương thức thanh toán chỉ hỗ trợ COD, VietQR hoặc BankTransfer.',
    }),
  shippingFee: Joi.number().min(0).default(0).messages({
    'number.base': 'Phí vận chuyển phải là số.',
    'number.min': 'Phí vận chuyển không được nhỏ hơn 0.',
  }),
  couponCode: Joi.string().trim().max(50).allow('', null).optional().messages({
    'string.max': 'Mã giảm giá không được vượt quá 50 ký tự.',
  }),
  cartItemIds: Joi.array().items(Joi.string().trim().min(1)).min(1).optional().messages({
    'array.base': 'Danh sách sản phẩm thanh toán không hợp lệ.',
    'array.min': 'Vui lòng chọn ít nhất 1 sản phẩm để thanh toán.',
  }),
});

// Hỗ trợ cả JSON string primitive ("processing") lẫn JSON object ({ status: "processing" })
const updateOrderStatusSchema = Joi.alternatives()
  .try(
    orderStatusField.required(),
    Joi.object({
      status: orderStatusField.required(),
    })
  )
  .messages({
    'alternatives.match':
      'Trạng thái đơn hàng không hợp lệ (chấp nhận: pending, processing, shipped, delivered, cancelled).',
  });

const updatePaymentStatusSchema = Joi.alternatives()
  .try(
    paymentStatusField.required(),
    Joi.object({
      paymentStatus: paymentStatusField.required(),
    })
  )
  .messages({
    'alternatives.match': 'Trạng thái thanh toán không hợp lệ (chấp nhận: Unpaid, Paid).',
  });

module.exports = {
  orderQuerySchema,
  checkoutSchema,
  updateOrderStatusSchema,
  updatePaymentStatusSchema,
};
