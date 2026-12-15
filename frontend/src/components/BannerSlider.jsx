import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { API_BASE_URL } from '../services/api';
import '../styles/BannerSlider.css';

const resolveBannerImg = (url) => {
  if (!url) return '';
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
};

export default function BannerSlider({ mode = 'slider', intervalMs = 3000 }) {
  const [banners, setBanners] = useState([]);
  const [current, setCurrent] = useState(0);
  const [subStep, setSubStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/Banner?isActive=true')
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        setBanners(data);
        setCurrent(0);
        setSubStep(0);
      })
      .catch(() => setBanners([]));
  }, []);

  const len = banners.length;

  const next = useCallback(() => {
    if (len <= 1) return;
    setCurrent((prev) => (prev + 1) % len);
  }, [len]);

  const prev = useCallback(() => {
    if (len <= 1) return;
    setCurrent((prev) => (prev - 1 + len) % len);
  }, [len]);

  // Tự động chạy chuyển banner chính liên tục mỗi 3 giây (cả chế độ Grid & Slider)
  useEffect(() => {
    if (len <= 1 || isPaused) return;
    const timer = setInterval(next, intervalMs);
    return () => clearInterval(timer);
  }, [len, isPaused, next, intervalMs]);

  // 2 banner nhỏ bên dưới trong chế độ Grid cũng tự động xoay vòng liên tục lệch nhịp
  useEffect(() => {
    if (mode !== 'grid' || len <= 2 || isPaused) return;
    const subTimer = setInterval(() => {
      setSubStep((prevStep) => (prevStep + 1) % len);
    }, intervalMs + 800);
    return () => clearInterval(subTimer);
  }, [mode, len, isPaused, intervalMs]);

  if (len === 0) return null;

  const handleClick = (banner) => {
    if (banner?.linkUrl) {
      if (banner.linkUrl.startsWith('http')) {
        window.open(banner.linkUrl, '_blank');
      } else {
        navigate(banner.linkUrl);
      }
    }
  };

  // ── GRID MODE (TRANG CHỦ): 1 Banner lớn trượt tự động + 2 Banner phụ xoay vòng mượt ──
  if (mode === 'grid') {
    const sub1Index = len > 1 ? (subStep + 1) % len : null;
    const sub2Index = len > 2 ? (subStep + 2) % len : null;
    const sub1 = sub1Index !== null ? banners[sub1Index] : null;
    const sub2 = sub2Index !== null ? banners[sub2Index] : null;

    return (
      <div
        className="banner-grid-layout"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Banner lớn trên cùng: Trượt ngang mượt liên tục kèm nút & chấm điều hướng */}
        <div className="banner-grid-main">
          <div
            className="banner-track"
            style={{ transform: `translateX(-${current * 100}%)` }}
          >
            {banners.map((banner) => (
              <div
                key={`grid-main-${banner.id}`}
                className={`banner-slide ${banner.linkUrl ? 'clickable' : ''}`}
                onClick={() => handleClick(banner)}
              >
                <img src={resolveBannerImg(banner.imageUrl)} alt={banner.title} />
                {banner.title && (
                  <div className="banner-overlay">
                    <h2 className="banner-slide-title">{banner.title}</h2>
                  </div>
                )}
              </div>
            ))}
          </div>

          {len > 1 && (
            <>
              <button
                type="button"
                className="banner-nav banner-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  prev();
                }}
              >
                &#8249;
              </button>
              <button
                type="button"
                className="banner-nav banner-next"
                onClick={(e) => {
                  e.stopPropagation();
                  next();
                }}
              >
                &#8250;
              </button>
              <div className="banner-dots">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`banner-dot ${idx === current ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrent(idx);
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* 2 Banner phụ bên dưới: Tự động đổi ảnh kèm hiệu ứng chuyển mượt */}
        {(sub1 || sub2) && (
          <div className="banner-grid-subs">
            {sub1 && (
              <div
                key={`sub1-${sub1.id}`}
                className={`banner-grid-sub banner-fade-anim ${sub1.linkUrl ? 'clickable' : ''}`}
                onClick={() => handleClick(sub1)}
              >
                <img src={resolveBannerImg(sub1.imageUrl)} alt={sub1.title} />
                {sub1.title && (
                  <div className="banner-overlay banner-overlay-sub">
                    <h2 className="banner-slide-title banner-sub-title">{sub1.title}</h2>
                  </div>
                )}
              </div>
            )}
            {sub2 && (
              <div
                key={`sub2-${sub2.id}`}
                className={`banner-grid-sub banner-fade-anim ${sub2.linkUrl ? 'clickable' : ''}`}
                onClick={() => handleClick(sub2)}
              >
                <img src={resolveBannerImg(sub2.imageUrl)} alt={sub2.title} />
                {sub2.title && (
                  <div className="banner-overlay banner-overlay-sub">
                    <h2 className="banner-slide-title banner-sub-title">{sub2.title}</h2>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── SLIDER MODE (TRANG DANH MỤC): Tự động trượt ngang liên tục mỗi 3 giây ──
  return (
    <div
      className="banner-slider"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className="banner-track"
        style={{ transform: `translateX(-${current * 100}%)` }}
      >
        {banners.map((banner) => (
          <div
            key={banner.id}
            className={`banner-slide ${banner.linkUrl ? 'clickable' : ''}`}
            onClick={() => handleClick(banner)}
          >
            <img src={resolveBannerImg(banner.imageUrl)} alt={banner.title} />
            {banner.title && (
              <div className="banner-overlay">
                <h2 className="banner-slide-title">{banner.title}</h2>
              </div>
            )}
          </div>
        ))}
      </div>

      {len > 1 && (
        <>
          <button type="button" className="banner-nav banner-prev" onClick={prev}>
            &#8249;
          </button>
          <button type="button" className="banner-nav banner-next" onClick={next}>
            &#8250;
          </button>
          <div className="banner-dots">
            {banners.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`banner-dot ${idx === current ? 'active' : ''}`}
                onClick={() => setCurrent(idx)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
