const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_VERY_SECURE_SECRET_KEY_FOR_JWT_12345';

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: decoded.id || decoded.nameid || decoded.sub,
      email: decoded.email,
      fullName: decoded.fullName || decoded.unique_name,
      role: decoded.role || 'User',
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};

const POLICIES = {
  AdminOnly: (user) => ['admin'].includes((user.role || '').toLowerCase()),
  StaffOrAdmin: (user) => ['admin', 'staff'].includes((user.role || '').toLowerCase()),
  UserOrAdmin: (user) => ['admin', 'staff', 'user', 'customer'].includes((user.role || '').toLowerCase()),
};

const authorizePolicy = (policyName) => {
  return (req, res, next) => {
    verifyToken(req, res, () => {
      const check = POLICIES[policyName];
      if (!check) {
        return res.status(500).json({ message: `Policy '${policyName}' không tồn tại.` });
      }
      if (!check(req.user)) {
        return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
      }
      next();
    });
  };
};

module.exports = { verifyToken, authorizePolicy };
