import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';
import '../../styles/Auth.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      const res = await api.post('/Auth/login', { email: trimmedEmail, password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));

      const userRole = (res.data.user.role || '').toLowerCase();
      if (userRole === 'admin') {
        window.location.href = '/admin/dashboard';
      } else if (userRole === 'staff') {
        window.location.href = '/admin/workspace';
      } else {
        window.location.href = '/';
      }
    } catch (err) {
      if (err.response?.data?.requiresOtpVerification) {
        navigate('/verify-otp', {
          state: {
            email: err.response.data.email || email.trim(),
            notice: err.response.data.message,
          },
        });
        return;
      }
      setError(err.response?.data?.message || 'Email hoặc mật khẩu không chính xác.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cps-auth-container">
      <div className="cps-auth-box">
        <h2 className="cps-auth-title">Đăng Nhập</h2>
        <p className="cps-auth-subtitle">Đăng nhập để theo dõi đơn hàng và nhận nhiều ưu đãi.</p>

        {error && <div className="cps-auth-error">{error}</div>}

        <form onSubmit={handleSubmit} className="cps-auth-form">
          <div className="cps-auth-group">
            <label>Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Nhập email của bạn"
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

          <div className="cps-auth-forgot">
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>

          <button type="submit" className="cps-btn-auth" disabled={loading}>
            {loading ? 'Đang đăng nhập...' : 'ĐĂNG NHẬP'}
          </button>
        </form>

        <div className="cps-auth-footer">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </div>
      </div>
    </div>
  );
}
