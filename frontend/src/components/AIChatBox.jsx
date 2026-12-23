import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Send,
  X,
  RotateCcw,
  ArrowLeftRight,
  ExternalLink,
  Headphones,
  Bot,
  Inbox,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api, { API_BASE_URL } from '../services/api';
import { getSupportSocket, joinCustomerSupportRoom } from '../services/supportSocket';
import { useCompare } from '../context/CompareContext';
import '../styles/AIChatBox.css';

const GUEST_TOKEN_KEY = 'cps_support_guest_token';

const getOrCreateGuestToken = () => {
  try {
    let tok = localStorage.getItem(GUEST_TOKEN_KEY);
    if (!tok) {
      tok = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_TOKEN_KEY, tok);
    }
    return tok;
  } catch {
    return `guest_${Date.now()}`;
  }
};

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const DEFAULT_SUGGESTIONS = [
  'Điện thoại dưới 25 triệu',
  'Mã giảm giá hôm nay',
  'So sánh iPhone 16 Pro Max và iPhone 15 Pro Max',
  'Kiểm tra đơn hàng của tôi',
  'Chính sách bảo hành & VietQR',
];

const INITIAL_WELCOME = {
  id: 'welcome-0',
  role: 'assistant',
  content:
    'Xin chào! 👋 Mình là **Trợ lý AI Tư vấn Mua sắm** của Apple Store.\n' +
    'Mình kết nối trực tiếp với **dữ liệu kho thời gian thực**, có thể giúp bạn:\n' +
    '• Tìm điện thoại, MacBook, iPad, phụ kiện theo **tầm giá**\n' +
    '• Kiểm tra **màu sắc, tồn kho, cấu hình** & **so sánh máy**\n' +
    '• Săn **mã giảm giá (Voucher)** & tra cứu **đơn hàng của bạn**\n' +
    '• Hoặc bấm **"Gặp NV"** ở góc trên bất cứ lúc nào để chat trực tiếp với Nhân viên!',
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

  const currentUser = getCurrentUser();
  const userScopeId = currentUser?.id ? `user_${currentUser.id}` : getOrCreateGuestToken();
  const storageKey = `cps_ai_chat_v2_${userScopeId}`;
  const isStaffOrAdmin = ['admin', 'staff'].includes((currentUser?.role || '').toLowerCase());

  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(() => {
    try {
      return sessionStorage.getItem('cps_ai_teaser_closed') !== '1';
    } catch {
      return true;
    }
  });

  // AI Mode states
  const [messages, setMessages] = useState([INITIAL_WELCOME]);
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);

  // Live Human Support Mode states: 'ai' | 'waiting_staff' | 'staff_active'
  const [chatMode, setChatMode] = useState('ai');
  const [liveConv, setLiveConv] = useState(null);
  const [unreadLiveCount, setUnreadLiveCount] = useState(0);
  const [switchingMode, setSwitchingMode] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  const scrollSuggestions = (dir) => {
    if (!suggestionsRef.current) return;
    suggestionsRef.current.scrollBy({ left: dir === 'left' ? -180 : 180, behavior: 'smooth' });
  };

  const handleSuggestionsWheel = (e) => {
    if (!suggestionsRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      suggestionsRef.current.scrollLeft += e.deltaY;
    }
  };

  // Load isolated AI chat history whenever userScopeId changes (e.g. login/logout)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setMessages(
          Array.isArray(parsed.messages) && parsed.messages.length > 0
            ? parsed.messages
            : [INITIAL_WELCOME]
        );
        setSuggestions(
          Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0
            ? parsed.suggestions
            : DEFAULT_SUGGESTIONS
        );
      } else {
        setMessages([INITIAL_WELCOME]);
        setSuggestions(DEFAULT_SUGGESTIONS);
      }
    } catch {
      setMessages([INITIAL_WELCOME]);
      setSuggestions(DEFAULT_SUGGESTIONS);
    }
  }, [storageKey]);

  // Persist isolated AI chat history per user
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          messages: messages.slice(-24),
          suggestions,
        })
      );
    } catch {
      // ignore
    }
  }, [messages, suggestions, storageKey]);

  // Sync live human support session from backend
  const syncLiveSession = useCallback(
    async (markReadFlag = isOpen) => {
      if (isStaffOrAdmin) return;
      try {
        const res = await api.get(
          `/Support/my-session?sessionToken=${encodeURIComponent(userScopeId)}&markRead=${markReadFlag ? 'true' : 'false'}`
        );
        const conv = res.data?.conversation;
        if (!conv) {
          setLiveConv(null);
          if (chatMode !== 'ai') setChatMode('ai');
          return;
        }
        setLiveConv(conv);
        setUnreadLiveCount(markReadFlag ? 0 : conv.unreadByCustomer || 0);

        if (conv.mode === 'waiting_staff' || conv.mode === 'staff_active') {
          setChatMode(conv.mode);
        } else if (conv.mode === 'resolved' && chatMode !== 'ai') {
          setChatMode('ai');
        }
      } catch {
        // silent poll
      }
    },
    [userScopeId, isOpen, chatMode, isStaffOrAdmin]
  );

  const isOpenRef = useRef(isOpen);
  const chatModeRef = useRef(chatMode);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);
  useEffect(() => {
    chatModeRef.current = chatMode;
  }, [chatMode]);

  // Initial sync & realtime socket listener for Live Staff mode
  useEffect(() => {
    syncLiveSession(isOpen);
  }, [syncLiveSession, isOpen]);

  useEffect(() => {
    if (isStaffOrAdmin) return;
    const socket = getSupportSocket();

    const handleConnect = () => {
      joinCustomerSupportRoom(userScopeId);
    };

    const handleSessionUpdated = ({ conversation: conv }) => {
      if (!conv) return;
      setLiveConv(conv);
      setUnreadLiveCount(isOpenRef.current ? 0 : conv.unreadByCustomer || 0);

      if (conv.mode === 'waiting_staff' || conv.mode === 'staff_active') {
        setChatMode(conv.mode);
      } else if (conv.mode === 'resolved' && chatModeRef.current !== 'ai') {
        setChatMode('ai');
      }
    };

    if (socket.connected) {
      joinCustomerSupportRoom(userScopeId);
    }
    socket.on('connect', handleConnect);
    socket.on('support:session_updated', handleSessionUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('support:session_updated', handleSessionUpdated);
    };
  }, [userScopeId, isStaffOrAdmin]);

  useEffect(() => {
    if (isOpen) {
      setUnreadLiveCount(0);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [messages, liveConv, isLoading, isOpen, chatMode]);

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
      sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const handleRequestHuman = async () => {
    if (switchingMode) return;
    try {
      setSwitchingMode(true);
      const recentMessages = messages
        .filter((m) => m.id !== 'welcome-0')
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await api.post('/Support/request-human', {
        sessionToken: userScopeId,
        customerName: currentUser?.fullName || '',
        recentMessages,
      });

      if (res.data?.conversation) {
        setLiveConv(res.data.conversation);
        setChatMode(res.data.conversation.mode || 'waiting_staff');
      }
    } catch (err) {
      console.error('Lỗi kết nối nhân viên:', err);
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleSwitchBackToAi = async () => {
    if (switchingMode) return;
    try {
      setSwitchingMode(true);
      await api.post('/Support/back-to-ai', { sessionToken: userScopeId });
      setChatMode('ai');
    } catch (err) {
      console.error('Lỗi quay lại AI:', err);
      setChatMode('ai');
    } finally {
      setSwitchingMode(false);
    }
  };

  const sendMessage = async (rawText) => {
    const cleanText = String(rawText ?? inputValue).trim();
    if (!cleanText || isLoading) return;

    setInputValue('');

    // 1. LIVE STAFF MODE: Gửi thẳng tới hộp thư Nhân viên CSKH
    if (chatMode !== 'ai') {
      setIsLoading(true);
      try {
        const res = await api.post('/Support/customer-message', {
          sessionToken: userScopeId,
          message: cleanText,
        });
        if (res.data?.conversation) {
          setLiveConv(res.data.conversation);
          setChatMode(res.data.conversation.mode || 'waiting_staff');
        }
      } catch (err) {
        console.error('Lỗi gửi tin nhắn tới nhân viên:', err);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // 2. AI ASSISTANT MODE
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
          'Xin lỗi, mình chưa xử lý được câu hỏi này. Bạn thử diễn đạt lại hoặc bấm Gặp NV để được hỗ trợ nhé!',
        products: Array.isArray(data.products) ? data.products : [],
        suggestHumanHandover: Boolean(data.suggestHumanHandover),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        'Không thể kết nối tới Trợ lý AI lúc này. Bạn có thể bấm "Gặp NV" để nhắn trực tiếp cho nhân viên nhé!';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          products: [],
          suggestHumanHandover: true,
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

  let wrapperShiftClass = '';
  if (compareItems.length > 0) {
    wrapperShiftClass = isBarCollapsed ? 'shift-for-pill' : 'shift-for-tray';
  }

  const isHumanMode = chatMode === 'waiting_staff' || chatMode === 'staff_active';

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
          <strong>Trợ lý AI & CSKH</strong> sẵn sàng tư vấn chọn máy, săn Voucher & kiểm tra kho!
        </div>
      )}

      {!isOpen ? (
        <button
          type="button"
          className="ai-chat-launcher"
          onClick={handleOpenChat}
          title="Chat với Trợ lý AI hoặc Nhân viên tư vấn"
          aria-label="Mở khung chat"
        >
          {isHumanMode ? <Headphones size={24} /> : <Sparkles size={25} />}
          {unreadLiveCount > 0 ? (
            <span className="ai-launcher-unread">{unreadLiveCount}</span>
          ) : (
            <span className="ai-chat-launcher-pulse" />
          )}
        </button>
      ) : (
        <div className="ai-chat-panel">
          {/* Header */}
          <div className="ai-chat-header">
            <div className="ai-chat-header-info">
              <div
                className="ai-chat-avatar"
                style={
                  isHumanMode
                    ? { background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }
                    : undefined
                }
              >
                {isHumanMode ? <Headphones size={20} /> : <Sparkles size={20} />}
              </div>
              <div className="ai-chat-title-wrap">
                <h4>
                  {chatMode === 'staff_active'
                    ? liveConv?.assignedStaffName || 'Nhân viên CSKH'
                    : chatMode === 'waiting_staff'
                      ? 'Kết nối Nhân viên'
                      : 'Trợ lý AI Apple Store'}
                </h4>
                <div className="ai-chat-status">
                  <span
                    className={`ai-status-dot ${chatMode === 'waiting_staff' ? 'waiting' : ''}`}
                  />
                  <span>
                    {chatMode === 'staff_active'
                      ? 'Đang tư vấn trực tiếp'
                      : chatMode === 'waiting_staff'
                        ? 'Đang chờ nhân viên tiếp nhận...'
                        : 'AI trực tuyến • Kho thực tế'}
                  </span>
                </div>
              </div>
            </div>

            <div className="ai-chat-header-actions">
              {isStaffOrAdmin ? (
                <button
                  type="button"
                  className="ai-handover-btn active-human"
                  onClick={() => navigate('/admin/support')}
                  title="Mở màn hình Hộp thư CSKH dành cho Nhân viên & Admin"
                >
                  <Inbox size={13} />
                  Hộp thư CSKH
                </button>
              ) : isHumanMode ? (
                <button
                  type="button"
                  className="ai-handover-btn active-human"
                  onClick={handleSwitchBackToAi}
                  disabled={switchingMode}
                  title="Chuyển về chat tự động với Trợ lý AI"
                >
                  <Bot size={13} />
                  Về AI
                </button>
              ) : (
                <button
                  type="button"
                  className="ai-handover-btn"
                  onClick={handleRequestHuman}
                  disabled={switchingMode}
                  title="Chuyển cuộc trò chuyện cho Nhân viên tư vấn trực tiếp"
                >
                  <Headphones size={13} />
                  Gặp NV
                </button>
              )}

              {!isHumanMode && (
                <button
                  type="button"
                  className="ai-header-icon-btn"
                  onClick={handleResetChat}
                  title="Làm mới cuộc trò chuyện"
                >
                  <RotateCcw size={15} />
                </button>
              )}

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

          {/* Messages Stream */}
          <div className="ai-chat-messages">
            {isHumanMode ? (
              <>
                {(liveConv?.messages || []).map((m) => {
                  if (m.senderRole === 'system') {
                    return (
                      <div key={m.id} className="ai-system-pill">
                        {m.content}
                      </div>
                    );
                  }
                  const isCustomer = m.senderRole === 'customer';
                  return (
                    <div
                      key={m.id}
                      className={`ai-msg-row ${isCustomer ? 'user' : 'assistant'}`}
                    >
                      {!isCustomer && (
                        <span className="ai-sender-tag">
                          {m.senderRole === 'staff'
                            ? `🎧 ${m.senderName || 'Nhân viên CSKH'}`
                            : '🤖 Trợ lý AI'}
                        </span>
                      )}
                      <div className="ai-msg-bubble">{renderFormattedContent(m.content)}</div>
                    </div>
                  );
                })}
              </>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`ai-msg-row ${msg.role}`}>
                  <div className="ai-msg-bubble">
                    {renderFormattedContent(msg.content)}
                    {msg.suggestHumanHandover && !isStaffOrAdmin && (
                      <div>
                        <button
                          type="button"
                          className="ai-inline-handover-cta"
                          onClick={handleRequestHuman}
                        >
                          <Headphones size={14} />
                          Kết nối Nhân viên tư vấn ngay
                        </button>
                      </div>
                    )}
                  </div>

                  {msg.role === 'assistant' &&
                    Array.isArray(msg.products) &&
                    msg.products.length > 0 && (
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
              ))
            )}

            {isLoading && (
              <div className="ai-msg-row assistant">
                <div className="ai-typing-bubble" aria-label="Đang tra cứu">
                  <div className="ai-typing-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  {isHumanMode && <span>Đang gửi tin nhắn...</span>}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Strip (AI Mode only) */}
          {!isHumanMode && suggestions.length > 0 && (
            <div className="ai-chat-suggestions-wrap">
              <button
                type="button"
                className="ai-sug-scroll-btn"
                onClick={() => scrollSuggestions('left')}
                aria-label="Cuộn trái câu hỏi gợi ý"
              >
                <ChevronLeft size={14} />
              </button>
              <div
                className="ai-chat-suggestions"
                ref={suggestionsRef}
                onWheel={handleSuggestionsWheel}
              >
                {suggestions.map((sug, idx) => (
                  <button
                    key={`${sug}-${idx}`}
                    type="button"
                    className="ai-suggestion-chip"
                    disabled={isLoading}
                    onClick={() => sendMessage(sug)}
                  >
                    {sug}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ai-sug-scroll-btn"
                onClick={() => scrollSuggestions('right')}
                aria-label="Cuộn phải câu hỏi gợi ý"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <div className="ai-chat-input-bar">
            <input
              ref={inputRef}
              type="text"
              className="ai-chat-input"
              placeholder={
                isHumanMode
                  ? 'Nhập tin nhắn gửi Nhân viên CSKH...'
                  : 'Hỏi giá, tồn kho, so sánh máy, mã giảm giá...'
              }
              maxLength={500}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
            />
            <button
              type="button"
              className="ai-chat-send-btn"
              style={isHumanMode ? { background: '#2563eb' } : undefined}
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
