z// In-memory Rate Limiter & OTP Cooldown Middleware (zero external dependencies)

const buckets = new Map();

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

const getNormalizedEmail = (req) => {
  const raw = req.body?.email;
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
};

const hitCounter = (key, windowMs) => {
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
  }
  entry.count += 1;
  buckets.set(key, entry);
  return {
    count: entry.count,
    retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
};

// Dọn dẹp định kỳ các bucket đã hết hạn để tránh rò rỉ bộ nhớ
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}, 5 * 60 * 1000);
if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

/**
 * Chống spam gửi OTP (/register, /resend-otp, /forgot-password):
 * - Cooldown 60 giây cho cùng 1 email
 * - Tối đa 5 lần / 15 phút cho cùng 1 email
 * - Tối đa 10 lần / 15 phút cho cùng 1 IP
 */
const otpSendRateLimit = (req, res, next) => {
  const ip = getClientIp(req);
  const email = getNormalizedEmail(req);
  const now = Date.now();

  if (email) {
    const cooldownKey = `otp_cd:${email}`;
    const cdEntry = buckets.get(cooldownKey);
    if (cdEntry && cdEntry.resetAt > now) {
      const waitSec = Math.max(1, Math.ceil((cdEntry.resetAt - now) / 1000));
      res.set('Retry-After', String(waitSec));
      return res.status(429).json({
        message: `Vui lòng đợi ${waitSec} giây trước khi yêu cầu gửi lại mã OTP.`,
        retryAfter: waitSec,
      });
    }

    const emailHit = hitCounter(`otp_email:${email}`, 15 * 60 * 1000);
    if (emailHit.count > 5) {
      res.set('Retry-After', String(emailHit.retryAfterSec));
      return res.status(429).json({
        message: 'Email này đã yêu cầu gửi mã OTP quá nhiều lần. Vui lòng thử lại sau 15 phút.',
        retryAfter: emailHit.retryAfterSec,
      });
    }

    // Đặt cooldown 60 giây cho email này
    buckets.set(cooldownKey, { count: 1, resetAt: now + 60 * 1000 });
  }

  const ipHit = hitCounter(`otp_ip:${ip}`, 15 * 60 * 1000);
  if (ipHit.count > 10) {
    res.set('Retry-After', String(ipHit.retryAfterSec));
    return res.status(429).json({
      message: 'Bạn đã gửi quá nhiều yêu cầu OTP từ thiết bị này. Vui lòng thử lại sau 15 phút.',
      retryAfter: ipHit.retryAfterSec,
    });
  }

  return next();
};

/**
 * Chống dò mã OTP (Brute-force) trên /verify-email, /verify-reset-otp, /reset-password:
 * - Tối đa 8 lần thử / 15 phút cho mỗi cặp IP + email
 */
const otpVerifyRateLimit = (req, res, next) => {
  const ip = getClientIp(req);
  const email = getNormalizedEmail(req) || 'no_email';
  const hit = hitCounter(`otp_verify:${ip}:${email}`, 15 * 60 * 1000);

  if (hit.count > 8) {
    res.set('Retry-After', String(hit.retryAfterSec));
    return res.status(429).json({
      message: 'Bạn đã thử xác thực OTP quá nhiều lần. Vui lòng đợi 15 phút hoặc yêu cầu mã mới.',
      retryAfter: hit.retryAfterSec,
    });
  }

  return next();
};

/**
 * Chống brute-force & password spraying đăng nhập trên /Auth/login:
 * - Tối đa 15 lần / 15 phút cho mỗi cặp IP + email
 * - Tối đa 30 lần / 15 phút cho mỗi IP (chống dò nhiều email)
 */
const loginRateLimit = (req, res, next) => {
  const ip = getClientIp(req);
  const email = getNormalizedEmail(req) || 'no_email';

  const ipHit = hitCounter(`login_ip:${ip}`, 15 * 60 * 1000);
  if (ipHit.count > 30) {
    res.set('Retry-After', String(ipHit.retryAfterSec));
    return res.status(429).json({
      message: 'Thiết bị của bạn đã gửi quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau 15 phút.',
      retryAfter: ipHit.retryAfterSec,
    });
  }

  const hit = hitCounter(`login:${ip}:${email}`, 15 * 60 * 1000);
  if (hit.count > 15) {
    res.set('Retry-After', String(hit.retryAfterSec));
    return res.status(429).json({
      message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.',
      retryAfter: hit.retryAfterSec,
    });
  }

  return next();
};

/**
 * Chống spam tạo đơn hàng (/Order/checkout):
 * - Tối đa 10 lần đặt hàng / 10 phút cho mỗi IP/tài khoản
 */
const checkoutRateLimit = (req, res, next) => {
  const ip = getClientIp(req);
  const userKey = req.user?.id || ip;
  const hit = hitCounter(`checkout:${userKey}`, 10 * 60 * 1000);

  if (hit.count > 10) {
    res.set('Retry-After', String(hit.retryAfterSec));
    return res.status(429).json({
      message: 'Bạn thao tác đặt hàng quá nhanh. Vui lòng thử lại sau ít phút.',
      retryAfter: hit.retryAfterSec,
    });
  }

  return next();
};

/**
 * Chống flood endpoint kiểm tra trạng thái thanh toán (/Sepay/check-status/:orderId):
 * - Tối đa 60 lần / phút / IP (đủ cho polling mỗi 2s của VietQR, chặn spam flood)
 */
const paymentCheckRateLimit = (req, res, next) => {
  const ip = getClientIp(req);
  const hit = hitCounter(`pay_check:${ip}`, 60 * 1000);

  if (hit.count > 60) {
    res.set('Retry-After', String(hit.retryAfterSec));
    return res.status(429).json({
      message: 'Quá nhiều yêu cầu kiểm tra thanh toán. Vui lòng thử lại sau ít giây.',
      retryAfter: hit.retryAfterSec,
    });
  }

  return next();
};

module.exports = {
  otpSendRateLimit,
  otpVerifyRateLimit,
  loginRateLimit,
  checkoutRateLimit,
  paymentCheckRateLimit,
};
