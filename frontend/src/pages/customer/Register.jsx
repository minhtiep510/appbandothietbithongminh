import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';
import '../../styles/Auth.css';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      await api.post('/Auth/register', { 
        email: trimmedEmail, 
        password, 
        fullName: fullName.trim(), 
        phoneNumber: phone.trim() 
      });
      setMsg('Đăng ký thành công! Đang chuyển hướng đến trang xác thực OTP...');
      setTimeout(() => {
        navigate('/verify-otp', { state: { email: trimmedEmail } });
      }, 1500);
    } catch (err) {
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else if (err.response?.data?.errors && Array.isArray(err.response.data.errors)) {
        const errorMsgs = err.response.data.errors.map(e => e.message || e.description).filter(Boolean).join(' ');
        setError(`Đăng ký thất bại: ${errorMsgs}`);
      } else if (err.response?.data?.errors) {
        const errorObj = err.response.data.errors;
        const msgs = Object.values(errorObj).flat().join(' ');
        setError(`Đăng ký thất bại: ${msgs}`);
      } else {
        setError('Có lỗi xảy ra, vui lòng kiểm tra lại thông tin.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cps-auth-container">
      <div className="cps-auth-box">
        <h2 className="cps-auth-title">Đăng Ký Tài Khoản</h2>
        <p className="cps-auth-subtitle">Tạo tài khoản để nhận nhiều ưu đãi thành viên.</p>

        {error && <div className="cps-auth-error">{error}</div>}
        {msg && <div className="cps-auth-success">{msg}</div>}

        <form onSubmit={handleSubmit} className="cps-auth-form">
          <div className="cps-auth-group">
            <label>Họ và tên *</label>
            <input 
              type="text" 
              required 
              value={fullName} 
              onChange={e => setFullName(e.target.value)}
              placeholder="Nhập họ và tên của bạn"
            />
          </div>

          <div className="cps-auth-group">
            <label>Số điện thoại *</label>
            <input 
              type="tel" 
              required 
              value={phone} 
              onChange={e => setPhone(e.target.value)}
              placeholder="Nhập số điện thoại"
            />
          </div>

          <div className="cps-auth-group">
            <label>Email *</label>
            <input 
              type="email" 
              required 
              value={email} 
              onChange={e => setEmail(e.target.value)}
              placeholder="Nhập địa chỉ email"
            />
          </div>
          
          <div className="cps-auth-group">
            <label>Mật khẩu *</label>
            <div className="cps-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
              />
              <button
                type="button"
                className="cps-password-toggle"
                onClick={() => setShowPassword(prev => !prev)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="cps-btn-auth" disabled={loading}>
            {loading ? 'Đang xử lý...' : 'ĐĂNG KÝ'}
          </button>
        </form>

        <div className="cps-auth-footer">
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </div>
      </div>
    </div>
  );
}
