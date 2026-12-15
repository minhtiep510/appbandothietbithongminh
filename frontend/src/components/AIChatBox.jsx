import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Send, X, RotateCcw, ArrowLeftRight, ExternalLink, MessageCircle } from 'lucide-react';
import api, { API_BASE_URL } from '../services/api';
import { useCompare } from '../context/CompareContext';
import '../styles/AIChatBox.css';

const SESSION_KEY = 'cps_ai_assistant_state_v1';

const DEFAULT_SUGGESTIONS = [
  '📱 Điện thoại dưới 25 triệu',
  '🎁 Mã giảm giá hôm nay',
  '⚖️ So sánh iPhone 16 Pro Max và iPhone 15 Pro Max',
  '📦 Kiểm tra đơn hàng của tôi',
  '🛡️ Chính sách bảo hành & VietQR',
];

const INITIAL_WELCOME = {
  id: 'welcome-0',
  role: 'assistant',
  content:
    'Xin chào! 👋 Mình là **Trợ lý AI Tư vấn Mua sắm** của Apple Store.\n' +
    'Mình kết nối trực tiếp với **dữ liệu kho thời gian thực**, có thể giúp bạn:\n' +
    '• Tìm điện thoại, MacBook, iPad, phụ kiện theo **tầm giá**\n' +
    '• Kiểm tra **màu sắc, tồn kho, cấu hình** & **so sánh máy**\n' +
    '• Săn **mã giảm giá (Voucher)** & tra cứu **đơn hàng của bạn**',
  products: [],
};

const formatCurrency = (val) =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(val) || 0))}đ`;

const resolveThumb = (url) => {
  if (!url) {
    return 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=200&q=80';
  }
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
};

// Render **bold** text safely without dangerouslySetInnerHTML
const renderFormattedContent = (text = '') => {
  const lines = String(text).split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={lineIdx} className="ai-msg-line">
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={idx}>{part.slice(2, -2)}</strong>;
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
};

export default function AIChatBox() {
  const navigate = useNavigate();
  const { compareItems, isBarCollapsed, toggleCompare, isInCompare } = useCompare();

  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(() => {
    try {
      return sessionStorage.getItem('cps_ai_teaser_closed') !== '1';
    } catch {
      return true;
    }
  });

  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          return parsed.messages;
        }
      }
    } catch {
      // ignore
    }
    return [INITIAL_WELCOME];
  });

  const [suggestions, setSuggestions] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
          return parsed.suggestions;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_SUGGESTIONS;
  });

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          messages: messages.slice(-24),
          suggestions,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [messages, suggestions]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [messages, isLoading, isOpen]);

  const dismissTeaser = (e) => {
    if (e) e.stopPropagation();
    setShowTeaser(false);
    try {
      sessionStorage.setItem('cps_ai_teaser_closed', '1');
    } catch {
      // ignore
    }
  };

  const handleOpenChat = () => {
    setIsOpen(true);
    dismissTeaser();
  };

  const handleResetChat = () => {
    setMessages([INITIAL_WELCOME]);
    setSuggestions(DEFAULT_SUGGESTIONS);
    setInputValue('');
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const sendMessage = async (rawText) => {
    const cleanText = String(rawText ?? inputValue).trim();
    if (!cleanText || isLoading) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: cleanText,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome-0')
      .slice(-10)
      .map((m) => ({
        role: m.role,
        content: m.content,
        ...(Array.isArray(m.products) && m.products.length > 0
          ? { productIds: m.products.map((p) => String(p.id)) }
          : {}),
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      const res = await api.post('/Chat/ask', {
        message: cleanText,
        history: historyPayload,
      });

      const data = res.data || {};
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content:
          data.reply ||
          'Xin lỗi, mình chưa xử lý được câu hỏi này. Bạn thử diễn đạt lại hoặc chọn gợi ý bên dưới nhé!',
        products: Array.isArray(data.products) ? data.products : [],
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        'Không thể kết nối tới Trợ lý AI lúc này. Bạn vui lòng thử lại sau giây lát nhé!';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          products: [],
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  // Tránh đè lên thanh/nút So sánh sản phẩm khi người dùng đang chọn máy so sánh
  let wrapperShiftClass = '';
  if (compareItems.length > 0) {
    wrapperShiftClass = isBarCollapsed ? 'shift-for-pill' : 'shift-for-tray';
  }

  return (
    <div className={`ai-chat-wrapper ${wrapperShiftClass}`}>
      {!isOpen && showTeaser && (
        <div className="ai-chat-teaser" onClick={handleOpenChat}>
          <button
            type="button"
            className="ai-chat-teaser-close"
            onClick={dismissTeaser}
            aria-label="Đóng gợi ý"
          >
            <X size={12} />
          </button>
          <strong>Trợ lý AI</strong> sẵn sàng tư vấn chọn máy, săn Voucher & kiểm tra kho!
        </div>
      )}

      {!isOpen ? (
        <button
          type="button"
          className="ai-chat-launcher"
          onClick={handleOpenChat}
          title="Chat với Trợ lý AI Apple Store"
          aria-label="Mở Trợ lý AI"
        >
          <Sparkles size={25} />
          <span className="ai-chat-launcher-pulse" />
        </button>
      ) : (
        <div className="ai-chat-panel">
          {/* Header */}
          <div className="ai-chat-header">
            <div className="ai-chat-header-info">
              <div className="ai-chat-avatar">
                <Sparkles size={20} />
              </div>
              <div className="ai-chat-title-wrap">
                <h4>Trợ lý AI Apple Store</h4>
                <div className="ai-chat-status">
                  <span className="ai-status-dot" />
                  <span>Trực tuyến • Kho thời gian thực</span>
                </div>
              </div>
            </div>

            <div className="ai-chat-header-actions">
              <button
                type="button"
                className="ai-header-icon-btn"
                onClick={handleResetChat}
                title="Làm mới cuộc trò chuyện"
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                className="ai-header-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Thu gọn"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="ai-chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`ai-msg-row ${msg.role}`}>
                <div className="ai-msg-bubble">{renderFormattedContent(msg.content)}</div>

                {msg.role === 'assistant' && Array.isArray(msg.products) && msg.products.length > 0 && (
                  <div className="ai-product-cards">
                    {msg.products.map((prod) => {
                      const inCompare = isInCompare(prod.id);
                      const inStock = (Number(prod.totalStock) || 0) > 0;
                      return (
                        <div key={`${msg.id}-${prod.id}`} className="ai-product-card">
                          <img
                            src={resolveThumb(prod.thumbnailUrl)}
                            alt={prod.name}
                            className="ai-product-thumb"
                            onClick={() => navigate(`/product/${prod.id}`)}
                            onError={(e) => {
                              e.currentTarget.src =
                                'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=200&q=80';
                            }}
                          />
                          <div className="ai-product-meta">
                            <div className="ai-product-top-badges">
                              {prod.categoryName && (
                                <span className="ai-product-cat">{prod.categoryName}</span>
                              )}
                              <span className={`ai-product-stock ${inStock ? 'in' : 'out'}`}>
                                {inStock ? `Sẵn ${prod.totalStock}` : 'Hết hàng'}
                              </span>
                            </div>
                            <h5
                              className="ai-product-name"
                              title={prod.name}
                              onClick={() => navigate(`/product/${prod.id}`)}
                            >
                              {prod.name}
                            </h5>
                            <div className="ai-product-price">
                              Từ {formatCurrency(prod.startingPrice)}
                            </div>
                          </div>

                          <div className="ai-product-actions">
                            <button
                              type="button"
                              className="ai-prod-btn primary"
                              onClick={() => navigate(`/product/${prod.id}`)}
                            >
                              <ExternalLink size={12} />
                              Xem
                            </button>
                            <button
                              type="button"
                              className={`ai-prod-btn secondary ${inCompare ? 'active' : ''}`}
                              onClick={() => toggleCompare(prod)}
                            >
                              <ArrowLeftRight size={12} />
                              {inCompare ? 'Đã chọn' : 'So sánh'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="ai-msg-row assistant">
                <div className="ai-typing-bubble">
                  <div className="ai-typing-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span>AI đang tra cứu kho...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Dynamic Follow-up Suggestion Chips */}
          {suggestions.length > 0 && (
            <div className="ai-chat-suggestions">
              {suggestions.map((sug, idx) => (
                <button
                  key={`${sug}-${idx}`}
                  type="button"
                  className="ai-suggestion-chip"
                  disabled={isLoading}
                  onClick={() => {
                    // Bỏ emoji đầu chuỗi nếu có khi gửi câu hỏi cho tự nhiên
                    const cleanedPrompt = sug.replace(/^[\p{Emoji}\uFE0F\s]+/u, '').trim() || sug;
                    sendMessage(cleanedPrompt);
                  }}
                >
                  {sug}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <div className="ai-chat-input-bar">
            <input
              ref={inputRef}
              type="text"
              className="ai-chat-input"
              placeholder="Hỏi giá, tồn kho, so sánh máy, mã giảm giá..."
              maxLength={500}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
            />
            <button
              type="button"
              className="ai-chat-send-btn"
              onClick={() => sendMessage(inputValue)}
              disabled={isLoading || !inputValue.trim()}
              title="Gửi tin nhắn"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
