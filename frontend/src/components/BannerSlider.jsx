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
  const [isPaused, setIsPaused] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/Banner?isActive=true')
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        setBanners(data);
        setCurrent(0);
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

  // Tự động trượt đồng bộ cả 3 banner mỗi 3 giây (không bị dừng trên cảm ứng điện thoại)
  useEffect(() => {
    if (len <= 1 || isPaused) return;
    const timer = setInterval(next, intervalMs);
    return () => clearInterval(timer);
  }, [len, isPaused, next, intervalMs]);

  if (len === 0) return null;

  const handlePointerEnter = (e) => {
    if (e.pointerType === 'mouse') setIsPaused(true);
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType === 'mouse') setIsPaused(false);
  };

  const handleClick = (banner) => {
    if (banner?.linkUrl) {
      if (banner.linkUrl.startsWith('http')) {
        window.open(banner.linkUrl, '_blank');
      } else {
        navigate(banner.linkUrl);
      }
    }
  };

  // ── GRID MODE (TRANG CHỦ): Cả 3 banner (1 lớn + 2 phụ) đều tự động trượt mượt đồng bộ ──
  if (mode === 'grid') {
    const sub1Index = len > 1 ? (current + 1) % len : 0;
    const sub2Index = len > 2 ? (current + 2) % len : 0;

    return (
      <div
        className="banner-grid-layout"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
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

        {/* 2 Banner phụ bên dưới: Tự động trượt ngang mượt đồng bộ cùng banner chính */}
        {len > 1 && (
          <div className="banner-grid-subs">
            <div className="banner-grid-sub">
              <div
                className="banner-track banner-sub-track"
                style={{ transform: `translateX(-${sub1Index * 100}%)` }}
              >
                {banners.map((banner) => (
                  <div
                    key={`sub1-${banner.id}`}
                    className={`banner-sub-slide ${banner.linkUrl ? 'clickable' : ''}`}
                    onClick={() => handleClick(banner)}
                  >
                    <img src={resolveBannerImg(banner.imageUrl)} alt={banner.title} />
                    {banner.title && (
                      <div className="banner-overlay banner-overlay-sub">
                        <h2 className="banner-slide-title banner-sub-title">{banner.title}</h2>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {len > 2 && (
              <div className="banner-grid-sub">
                <div
                  className="banner-track banner-sub-track"
                  style={{ transform: `translateX(-${sub2Index * 100}%)` }}
                >
                  {banners.map((banner) => (
                    <div
                      key={`sub2-${banner.id}`}
                      className={`banner-sub-slide ${banner.linkUrl ? 'clickable' : ''}`}
                      onClick={() => handleClick(banner)}
                    >
                      <img src={resolveBannerImg(banner.imageUrl)} alt={banner.title} />
                      {banner.title && (
                        <div className="banner-overlay banner-overlay-sub">
                          <h2 className="banner-slide-title banner-sub-title">{banner.title}</h2>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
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
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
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
