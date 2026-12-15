const Joi = require('joi');
const { OBJECT_ID_REGEX, objectIdField } = require('./commonValidation');

const productQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Số trang (page) phải là số nguyên.',
    'number.min': 'Số trang (page) tối thiểu là 1.',
  }),
  pageSize: Joi.number().integer().min(1).max(200).default(10).messages({
    'number.base': 'Kích thước trang (pageSize) phải là số nguyên.',
    'number.min': 'Kích thước trang (pageSize) tối thiểu là 1.',
    'number.max': 'Kích thước trang (pageSize) tối đa là 200.',
  }),
  categoryId: Joi.string()
    .trim()
    .pattern(OBJECT_ID_REGEX)
    .allow('', null)
    .optional()
    .messages({
      'string.pattern.base': 'Mã danh mục (categoryId) không hợp lệ.',
    }),
  searchTerm: Joi.string().trim().max(200).allow('', null).optional().messages({
    'string.max': 'Từ khóa tìm kiếm không được vượt quá 200 ký tự.',
  }),
});

const imageItemSchema = Joi.object({
  imageUrl: Joi.string().trim().min(1).required().messages({
    'string.empty': 'Đường dẫn ảnh (imageUrl) không được để trống.',
    'any.required': 'Đường dẫn ảnh (imageUrl) là bắt buộc.',
  }),
  isMain: Joi.boolean().optional(),
});

const variantItemSchema = Joi.object({
  sku: Joi.string().trim().max(100).allow('', null).optional().messages({
    'string.max': 'Mã SKU không được vượt quá 100 ký tự.',
  }),
  color: Joi.string().trim().max(100).allow('', null).optional().messages({
    'string.max': 'Màu sắc không được vượt quá 100 ký tự.',
  }),
  size: Joi.string().trim().max(100).allow('', null).optional().messages({
    'string.max': 'Dung lượng / Kích thước không được vượt quá 100 ký tự.',
  }),
  condition: Joi.string().trim().max(100).allow('', null).optional().messages({
    'string.max': 'Tình trạng máy không được vượt quá 100 ký tự.',
  }),
  price: Joi.number().min(0).required().messages({
    'number.base': 'Giá bán biến thể phải là số.',
    'number.min': 'Giá bán biến thể không được nhỏ hơn 0.',
    'any.required': 'Vui lòng nhập giá bán biến thể.',
  }),
  stockQuantity: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Số lượng tồn kho phải là số nguyên.',
    'number.integer': 'Số lượng tồn kho phải là số nguyên.',
    'number.min': 'Số lượng tồn kho không được nhỏ hơn 0.',
  }),
  images: Joi.array().items(imageItemSchema).optional().messages({
    'array.base': 'Danh sách hình ảnh biến thể không hợp lệ.',
  }),
});

const specItemSchema = Joi.object({
  specName: Joi.string().trim().max(150).allow('', null).optional(),
  key: Joi.string().trim().max(150).allow('', null).optional(),
  specValue: Joi.string().trim().max(500).allow('', null).optional(),
  value: Joi.string().trim().max(500).allow('', null).optional(),
});

const createProductSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).required().messages({
    'string.empty': 'Tên sản phẩm không được để trống.',
    'string.min': 'Tên sản phẩm phải có ít nhất 2 ký tự.',
    'string.max': 'Tên sản phẩm không được vượt quá 200 ký tự.',
    'any.required': 'Vui lòng nhập tên sản phẩm.',
  }),
  description: Joi.string().trim().max(10000).allow('', null).optional().messages({
    'string.max': 'Mô tả sản phẩm không được vượt quá 10.000 ký tự.',
  }),
  categoryId: objectIdField('Danh mục sản phẩm').required(),
  variants: Joi.array().items(variantItemSchema).min(1).required().messages({
    'array.base': 'Danh sách biến thể phải là một mảng.',
    'array.min': 'Sản phẩm phải có ít nhất 1 biến thể.',
    'any.required': 'Sản phẩm phải có ít nhất 1 biến thể.',
  }),
  specifications: Joi.array().items(specItemSchema).optional().messages({
    'array.base': 'Thông số kỹ thuật phải là danh sách hợp lệ.',
  }),
});

const updateProductSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).required().messages({
    'string.empty': 'Tên sản phẩm không được để trống.',
    'string.min': 'Tên sản phẩm phải có ít nhất 2 ký tự.',
    'string.max': 'Tên sản phẩm không được vượt quá 200 ký tự.',
    'any.required': 'Vui lòng nhập tên sản phẩm.',
  }),
  description: Joi.string().trim().max(10000).allow('', null).optional().messages({
    'string.max': 'Mô tả sản phẩm không được vượt quá 10.000 ký tự.',
  }),
  categoryId: objectIdField('Danh mục sản phẩm').required(),
  specifications: Joi.array().items(specItemSchema).optional().messages({
    'array.base': 'Thông số kỹ thuật phải là danh sách hợp lệ.',
  }),
});

const createVariantSchema = variantItemSchema;

const updateVariantSchema = Joi.object({
  sku: Joi.string().trim().max(100).allow('', null).optional(),
  color: Joi.string().trim().max(100).allow('', null).optional(),
  size: Joi.string().trim().max(100).allow('', null).optional(),
  condition: Joi.string().trim().max(100).allow('', null).optional(),
  price: Joi.number().min(0).optional().messages({
    'number.base': 'Giá bán biến thể phải là số.',
    'number.min': 'Giá bán biến thể không được nhỏ hơn 0.',
  }),
  stockQuantity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Số lượng tồn kho phải là số nguyên.',
    'number.integer': 'Số lượng tồn kho phải là số nguyên.',
    'number.min': 'Số lượng tồn kho không được nhỏ hơn 0.',
  }),
  images: Joi.array().items(imageItemSchema).optional(),
});

const compareQuerySchema = Joi.object({
  ids: Joi.alternatives()
    .try(
      Joi.string()
        .trim()
        .custom((value, helpers) => {
          const parts = value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          if (parts.length < 1 || parts.length > 4) {
            return helpers.error('any.invalid');
          }
          if (parts.some((id) => !OBJECT_ID_REGEX.test(id))) {
            return helpers.error('string.pattern.base');
          }
          return parts.join(',');
        }),
      Joi.array().items(Joi.string().trim().pattern(OBJECT_ID_REGEX)).min(1).max(4)
    )
    .required()
    .messages({
      'any.required': 'Vui lòng chọn ít nhất 1 sản phẩm để so sánh.',
      'any.invalid': 'Chỉ hỗ trợ so sánh từ 1 đến tối đa 4 sản phẩm cùng lúc.',
      'string.empty': 'Danh sách sản phẩm so sánh không được để trống.',
      'string.pattern.base': 'Danh sách chứa mã sản phẩm (ObjectId) không hợp lệ.',
      'alternatives.match': 'Tham số danh sách sản phẩm so sánh (ids) không hợp lệ (tối đa 4 sản phẩm).',
    }),
});

module.exports = {
  productQuerySchema,
  compareQuerySchema,
  createProductSchema,
  updateProductSchema,
  createVariantSchema,
  updateVariantSchema,
};
