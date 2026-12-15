import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Send, CheckCircle2, MessageSquare, Crown, Sparkles } from 'lucide-react';
import api from '../../services/api';
import {
  getSupportSocket,
  joinStaffSupportRoom,
  joinConversationRoom,
  leaveConversationRoom,
} from '../../services/supportSocket';
import { useToast } from '../../components/Toast';
import '../../styles/SupportChat.css';

const MODE_LABELS = {
  waiting_staff: 'Chờ tiếp nhận',
  staff_active: 'Đang tư vấn',
  resolved: 'Đã hoàn tất',
};

const QUICK_REPLIES = [
  'Chào bạn, mình là nhân viên CSKH Apple Store. Mình hỗ trợ bạn ngay nhé!',
  'Sản phẩm này hiện đang sẵn hàng chính hãng VN/A mới 100%, bảo hành 12 tháng ạ.',
  'Mình đã kiểm tra và ghi nhận ưu tiên xử lý đơn hàng giúp bạn rồi nhé!',
  'Bạn có thể chọn thanh toán VietQR khi đặt hàng, hệ thống sẽ xác nhận tự động ngay lập tức ạ.',
];

const formatTimeShort = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
};

export default function SupportChatManagement() {
  const toast = useToast();
  const [threads, setThreads] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  const fetchThreads = useCallback(async () => {
    try {
      const res = await api.get(
        `/Support/conversations?status=${statusFilter}&searchTerm=${encodeURIComponent(searchTerm)}`
      );
      if (res.data && Array.isArray(res.data.items)) {
        setThreads(res.data.items);
      }
    } catch (err) {
      console.error('Lỗi tải danh sách hội thoại CSKH:', err);
    }
  }, [statusFilter, searchTerm]);

  const fetchConversationDetail = useCallback(async (convId) => {
    if (!convId) return;
    try {
      const res = await api.get(`/Support/conversations/${convId}`);
      if (res.data?.conversation) {
        setActiveConv(res.data.conversation);
      }
    } catch (err) {
      console.error('Lỗi tải chi tiết hội thoại:', err);
    }
  }, []);

  useEffect(() => {
    fetchThreads();
  }, [fetchThreads]);

  useEffect(() => {
    const socket = getSupportSocket();
    const handleConnect = () => {
      joinStaffSupportRoom();
    };
    const handleThreadUpdated = ({ conversation }) => {
      if (!conversation) return;
      fetchThreads();
    };

    if (socket.connected) {
      joinStaffSupportRoom();
    }
    socket.on('connect', handleConnect);
    socket.on('support:thread_updated', handleThreadUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('support:thread_updated', handleThreadUpdated);
    };
  }, [fetchThreads]);

  useEffect(() => {
    if (!selectedId) return;
    fetchConversationDetail(selectedId);

    const socket = getSupportSocket();
    const handleConnect = () => {
      joinConversationRoom(selectedId);
    };
    const handleConvUpdated = ({ conversation }) => {
      if (!conversation || conversation.id !== selectedId) return;
      setActiveConv((prev) => ({
        ...conversation,
        customerMeta: prev?.customerMeta || conversation.customerMeta,
      }));
    };

    if (socket.connected) {
      joinConversationRoom(selectedId);
    }
    socket.on('connect', handleConnect);
    socket.on('support:conversation_updated', handleConvUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('support:conversation_updated', handleConvUpdated);
      leaveConversationRoom(selectedId);
    };
  }, [selectedId, fetchConversationDetail]);

  useEffect(() => {
    const count = activeConv?.messages?.length || 0;
    if (count !== prevMsgCountRef.current) {
      prevMsgCountRef.current = count;
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConv]);

  const handleSelectThread = (id) => {
    prevMsgCountRef.current = 0;
    setSelectedId(id);
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unreadByStaff: 0 } : t))
    );
  };

  const handleSendReply = async (customText) => {
    const content = String(customText ?? replyText).trim();
    if (!content || !selectedId || sending) return;

    try {
      setSending(true);
      const res = await api.post(`/Support/conversations/${selectedId}/reply`, {
        message: content,
      });
      if (res.data?.conversation) {
        setActiveConv((prev) => ({
          ...res.data.conversation,
          customerMeta: prev?.customerMeta || res.data.conversation.customerMeta,
        }));
      }
      if (customText === undefined) setReplyText('');
      fetchThreads();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Không thể gửi tin nhắn phản hồi.');
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async () => {
    if (!selectedId) return;
    try {
      const res = await api.put(`/Support/conversations/${selectedId}/resolve`);
      if (res.data?.conversation) {
        setActiveConv((prev) => ({
          ...res.data.conversation,
          customerMeta: prev?.customerMeta,
        }));
      }
      toast?.success('Đã đánh dấu hoàn tất phiên hỗ trợ khách hàng.');
      fetchThreads();
    } catch (err) {
      toast?.error('Không thể cập nhật trạng thái phiên hỗ trợ.');
    }
  };

  return (
    <div>
      <div className="admin-header" style={{ marginBottom: '16px' }}>
        <div>
          <h1 className="admin-title" style={{ marginBottom: '4px' }}>
            CSKH Trực tuyến (Live Chat)
          </h1>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Tiếp nhận & tư vấn trực tiếp các khách hàng chuyển phiên từ Trợ lý AI sang Nhân viên.
          </p>
        </div>
      </div>

      <div className="sup-desk-container">
        {/* Left Sidebar */}
        <div className="sup-sidebar">
          <div className="sup-sidebar-top">
            <div className="sup-search-box">
              <Search size={16} />
              <input
                type="text"
                className="sup-search-input"
                placeholder="Tìm tên khách, email, tin nhắn..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="sup-filter-tabs">
              {[
                { key: 'all', label: 'Tất cả' },
                { key: 'waiting_staff', label: 'Chờ NV' },
                { key: 'staff_active', label: 'Đang chat' },
                { key: 'resolved', label: 'Đã xong' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`sup-filter-tab ${statusFilter === tab.key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sup-thread-list">
            {threads.length === 0 ? (
              <div style={{ padding: '28px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                Chưa có cuộc hội thoại nào trong mục này.
              </div>
            ) : (
              threads.map((t) => (
                <div
                  key={t.id}
                  className={`sup-thread-item ${selectedId === t.id ? 'selected' : ''}`}
                  onClick={() => handleSelectThread(t.id)}
                >
                  <div className="sup-thread-avatar">
                    {(t.customerName || 'K').charAt(0).toUpperCase()}
                  </div>
                  <div className="sup-thread-body">
                    <div className="sup-thread-row1">
                      <span className="sup-thread-name">{t.customerName}</span>
                      <span className="sup-thread-time">{formatTimeShort(t.lastMessageAt)}</span>
                    </div>
                    <div className="sup-thread-preview">
                      {t.lastMessageText || 'Yêu cầu tư vấn mới'}
                    </div>
                    <div className="sup-thread-badges">
                      <span className={`sup-mode-pill ${t.mode}`}>
                        {MODE_LABELS[t.mode] || t.mode}
                      </span>
                      {t.unreadByStaff > 0 && (
                        <span className="sup-unread-badge">{t.unreadByStaff} mới</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Active Conversation */}
        <div className="sup-chat-main">
          {!activeConv ? (
            <div className="sup-empty-state">
              <MessageSquare size={44} strokeWidth={1.5} style={{ marginBottom: '12px', color: '#94a3b8' }} />
              <h3 style={{ margin: '0 0 6px', color: '#1e293b', fontSize: '1.05rem' }}>
                Chọn một khách hàng ở cột bên trái để bắt đầu tư vấn
              </h3>
              <p style={{ margin: 0, fontSize: '0.86rem', maxWidth: 420 }}>
                Khi người mua bấm <strong>"Gặp nhân viên"</strong> trên khung chat trang chủ, yêu cầu kèm lịch sử trao đổi với AI sẽ xuất hiện tại đây theo thời gian thực.
              </p>
            </div>
          ) : (
            <>
              {/* Customer CRM Header */}
              <div className="sup-chat-header">
                <div className="sup-cust-meta">
                  <h3>
                    {activeConv.customerName}
                    <span className={`sup-mode-pill ${activeConv.mode}`}>
                      {MODE_LABELS[activeConv.mode] || activeConv.mode}
                    </span>
                  </h3>
                  <div className="sup-cust-sub">
                    {activeConv.customerEmail && <span>{activeConv.customerEmail}</span>}
                    {activeConv.customerPhone && <span>• SĐT: {activeConv.customerPhone}</span>}
                    {activeConv.customerMeta && (
                      <span className="sup-crm-chip">
                        <Crown size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        {activeConv.customerMeta.rankLabel} (Tích lũy:{' '}
                        {new Intl.NumberFormat('vi-VN').format(activeConv.customerMeta.totalSpent || 0)}đ)
                      </span>
                    )}
                    {activeConv.assignedStaffName && (
                      <span>• Phụ trách: <strong>{activeConv.assignedStaffName}</strong></span>
                    )}
                  </div>
                </div>

                {activeConv.mode !== 'resolved' && (
                  <button type="button" className="sup-resolve-btn" onClick={handleResolve}>
                    <CheckCircle2 size={16} />
                    Hoàn tất hỗ trợ
                  </button>
                )}
              </div>

              {/* Message Stream */}
              <div className="sup-messages-stream">
                {(activeConv.messages || []).map((m) => {
                  if (m.senderRole === 'system') {
                    return (
                      <div key={m.id} className="sup-msg-system">
                        {m.content}
                      </div>
                    );
                  }
                  return (
                    <div key={m.id} className={`sup-msg-item ${m.senderRole}`}>
                      <div className="sup-msg-sender">
                        {m.senderRole === 'ai' && (
                          <>
                            <Sparkles size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                            Trợ lý AI (trước khi chuyển)
                          </>
                        )}
                        {m.senderRole === 'customer' && (m.senderName || activeConv.customerName)}
                        {m.senderRole === 'staff' && `${m.senderName || 'Nhân viên'} • ${formatTimeShort(m.createdAt)}`}
                      </div>
                      <div className="sup-msg-bubble">{m.content}</div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Canned Replies */}
              <div className="sup-quick-replies">
                {QUICK_REPLIES.map((qr, i) => (
                  <button
                    key={i}
                    type="button"
                    className="sup-quick-chip"
                    onClick={() => setReplyText(qr)}
                  >
                    + {qr.length > 48 ? `${qr.slice(0, 48)}...` : qr}
                  </button>
                ))}
              </div>

              {/* Reply Input */}
              <div className="sup-reply-bar">
                <input
                  type="text"
                  className="sup-reply-input"
                  placeholder={`Nhập tin nhắn tư vấn cho ${activeConv.customerName}...`}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply();
                    }
                  }}
                  disabled={sending}
                />
                <button
                  type="button"
                  className="sup-send-btn"
                  onClick={() => handleSendReply()}
                  disabled={sending || !replyText.trim()}
                >
                  <Send size={16} />
                  Gửi
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
