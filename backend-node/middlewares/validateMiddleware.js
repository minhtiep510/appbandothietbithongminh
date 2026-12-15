const Joi = require('joi');

/**
 * Middleware kiểm tra dữ liệu đầu vào (body, params, query) bằng Joi.
 * Hỗ trợ truyền trực tiếp 1 Joi Schema (mặc định kiểm tra req.body)
 * hoặc truyền object { body, params, query }.
 */
const validate = (schemas) => {
  const isDirectSchema = Joi.isSchema(schemas);
  const schemaMap = isDirectSchema ? { body: schemas } : schemas || {};

  return (req, res, next) => {
    const validationOptions = {
      abortEarly: false,
      allowUnknown: true,
      stripUnknown: false,
    };

    const collectedErrors = [];

    for (const source of ['params', 'query', 'body']) {
      const schema = schemaMap[source];
      if (!schema) continue;

      const { error, value } = schema.validate(req[source], validationOptions);
      if (error) {
        for (const detail of error.details) {
          collectedErrors.push({
            source,
            field: detail.path.join('.') || source,
            message: detail.message.replace(/["]/g, ''),
          });
        }
      } else {
        req[source] = value;
      }
    }

    if (collectedErrors.length > 0) {
      return res.status(400).json({
        message: collectedErrors[0].message,
        errors: collectedErrors,
      });
    }

    return next();
  };
};

module.exports = validate;
