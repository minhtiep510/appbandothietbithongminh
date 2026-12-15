const errorHandler = (err, req, res, next) => {
  console.error('[GlobalError]', err.stack || err.message);

  // 1. Lỗi cú pháp JSON không hợp lệ từ express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'Dữ liệu JSON gửi lên không đúng cú pháp.',
    });
  }

  // 2. Lỗi Mongoose Schema ValidationError
  if (err.name === 'ValidationError' && err.errors) {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      message: errors[0]?.message || 'Dữ liệu không hợp lệ.',
      errors,
    });
  }

  // 3. Lỗi Mongoose CastError (ObjectId không hợp lệ)
  if (err.name === 'CastError') {
    return res.status(400).json({
      message: `Giá trị '${err.value}' không hợp lệ cho trường '${err.path}'.`,
    });
  }

  // 4. Lỗi trùng khóa duy nhất MongoDB (Duplicate Key 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'Dữ liệu';
    return res.status(400).json({
      message: `${field} đã tồn tại trong hệ thống.`,
    });
  }

  // 5. Lỗi upload file từ Multer
  if (err.name === 'MulterError') {
    const multerMsg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Kích thước file tải lên vượt quá giới hạn cho phép.'
        : `Lỗi tải file lên: ${err.message}`;
    return res.status(400).json({
      message: multerMsg,
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    message: err.message || 'Đã xảy ra lỗi hệ thống.',
  });
};

module.exports = errorHandler;
