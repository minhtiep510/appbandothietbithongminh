const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendEmail } = require('../utils/emailService');
const { generateOtp } = require('../utils/helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_VERY_SECURE_SECRET_KEY_FOR_JWT_12345';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role || 'User',
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác.' });
    }

    if (!user.emailConfirmed) {
      // Nếu vừa mới gửi OTP trong vòng 60 giây gần đây thì tái sử dụng mã cũ, tránh spam email
      const hasRecentOtp =
        user.otpCode &&
        user.otpExpiresAt &&
        user.otpExpiresAt.getTime() - Date.now() > 4 * 60 * 1000;

      if (hasRecentOtp) {
        return res.status(403).json({
          requiresOtpVerification: true,
          email: user.email,
          message: 'Tài khoản chưa xác thực email. Vui lòng nhập mã OTP vừa được gửi về hộp thư của bạn.',
        });
      }

      const otp = generateOtp();
      user.otpCode = otp;
      user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 phút
      await user.save();

      console.log(`\n[DEBUG OTP - LOGIN] >>> MÃ XÁC THỰC OTP CHO EMAIL ${user.email} LÀ: ${otp} <<<\n`);
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <h2 style="color: #d70018; margin-top: 0;">Xác thực tài khoản MobileStore</h2>
          <p>Xin chào <strong>${user.fullName}</strong>,</p>
          <p>Tài khoản của bạn chưa hoàn tất xác thực email. Mã OTP mới của bạn là:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #d70018; background: #fef2f2; padding: 12px 20px; text-align: center; border-radius: 6px; margin: 16px 0;">
            ${otp}
          </div>
          <p style="color: #4b5563; font-size: 14px;">Mã có hiệu lực trong vòng <strong>5 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
        </div>
      `;
      const sent = await sendEmail(user.email, 'Mã xác thực OTP - MobileStore', html);

      return res.status(403).json({
        requiresOtpVerification: true,
        email: user.email,
        message: sent
          ? 'Tài khoản chưa xác thực email. Hệ thống đã gửi mã OTP mới về hộp thư của bạn.'
          : 'Tài khoản chưa xác thực email. Vui lòng nhập mã OTP mới (hoặc bấm Gửi lại mã).',
      });
    }

    const token = generateToken(user);
    return res.json({
      message: 'Đăng nhập thành công',
      token,
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.register = async (req, res, next) => {
  try {
    const { fullName, email, password, phoneNumber } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin bắt buộc.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing && existing.emailConfirmed) {
      return res.status(400).json({ message: 'Email đã được sử dụng.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 phút

    let user;
    if (existing && !existing.emailConfirmed) {
      // Tài khoản đã đăng ký trước đó nhưng chưa xác thực OTP -> Cập nhật thông tin & cấp lại mã OTP mới
      existing.fullName = fullName.trim();
      existing.passwordHash = passwordHash;
      existing.phoneNumber = phoneNumber ? phoneNumber.trim() : existing.phoneNumber;
      existing.otpCode = otp;
      existing.otpExpiresAt = otpExpiresAt;
      user = await existing.save();
    } else {
      user = await User.create({
        fullName: fullName.trim(),
        email: normalizedEmail,
        passwordHash,
        phoneNumber: phoneNumber ? phoneNumber.trim() : '',
        address: '',
        role: 'User',
        emailConfirmed: false,
        otpCode: otp,
        otpExpiresAt,
      });
    }

    console.log(`\n[DEBUG OTP] >>> MÃ XÁC THỰC OTP CHO EMAIL ${user.email} LÀ: ${otp} <<<\n`);
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #d70018; margin-top: 0;">Xác thực tài khoản MobileStore</h2>
        <p>Xin chào <strong>${user.fullName}</strong>,</p>
        <p>Mã xác thực OTP của bạn là:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #d70018; background: #fef2f2; padding: 12px 20px; text-align: center; border-radius: 6px; margin: 16px 0;">
          ${otp}
        </div>
        <p style="color: #4b5563; font-size: 14px;">Mã có hiệu lực trong vòng <strong>5 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
      </div>
    `;
    const sent = await sendEmail(user.email, 'Mã xác thực OTP - MobileStore', html);

    if (!sent) {
      return res.json({
        message: 'Đăng ký thành công. Không thể gửi email lúc này, vui lòng xem mã OTP trên Terminal hoặc bấm Gửi lại mã.',
      });
    }

    return res.json({ message: 'Đăng ký thành công. Vui lòng kiểm tra hộp thư đến (hoặc mục Thư rác/Spam) để nhận mã OTP.' });
  } catch (err) {
    next(err);
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email: (email || '').trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Tài khoản không tồn tại' });
    }

    if (!user.otpCode || user.otpCode !== String(otp).trim() || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'Mã OTP không hợp lệ hoặc đã hết hạn' });
    }

    user.emailConfirmed = true;
    user.otpCode = null;
    user.otpExpiresAt = null;
    await user.save();

    const token = generateToken(user);
    return res.json({
      message: 'Xác thực email thành công.',
      token,
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.resendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: (email || '').trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Tài khoản không tồn tại' });
    }

    const otp = generateOtp();
    user.otpCode = otp;
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();

    console.log(`\n[DEBUG OTP] >>> MÃ OTP MỚI CHO EMAIL ${user.email} LÀ: ${otp} <<<\n`);
    const html = `<h3>Mã xác thực OTP mới</h3><p>Mã OTP của bạn là: <strong>${otp}</strong></p><p>Mã có hiệu lực trong 5 phút.</p>`;
    await sendEmail(user.email, 'Mã xác thực OTP - MobileStore', html);

    return res.json({ message: 'Mã OTP mới đã được gửi đến email của bạn.' });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: (email || '').trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Email không tồn tại trong hệ thống' });
    }

    const otp = generateOtp();
    user.otpCode = otp;
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();

    console.log(`\n[DEBUG OTP] >>> MÃ ĐẶT LẠI MẬT KHẨU CHO ${user.email} LÀ: ${otp} <<<\n`);
    const html = `<h3>Đặt lại mật khẩu</h3><p>Mã OTP của bạn là: <strong>${otp}</strong></p><p>Mã có hiệu lực trong 5 phút.</p>`;
    await sendEmail(user.email, 'Đặt lại mật khẩu - MobileStore', html);

    return res.json({ message: 'Mã OTP đã được gửi đến email của bạn.' });
  } catch (err) {
    next(err);
  }
};

exports.verifyResetOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email: (email || '').trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Tài khoản không tồn tại' });
    }

    if (!user.otpCode || user.otpCode !== String(otp).trim() || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'Mã OTP không hợp lệ hoặc đã hết hạn' });
    }

    return res.json({ message: 'Mã OTP hợp lệ.' });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    const user = await User.findOne({ email: (email || '').trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Tài khoản không tồn tại' });
    }

    if (!user.otpCode || user.otpCode !== String(otp).trim() || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'Mã OTP không hợp lệ hoặc đã hết hạn' });
    }

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.emailConfirmed = true;
    user.otpCode = null;
    user.otpExpiresAt = null;
    await user.save();

    return res.json({ message: 'Đặt lại mật khẩu thành công.' });
  } catch (err) {
    next(err);
  }
};
