import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { chatApi } from '../services/api';
import { connectSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

// Real-time chat with accepted exchange partners (Socket.IO + REST history).
export default function Chat() {
  const { user } = useAuth();
  const { onlineIds, refreshCounts } = useSocket();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [partners, setPartners] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(params.get('with') || '');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typingFrom, setTypingFrom] = useState('');
  const [loading, setLoading] = useState(true);
  const [mobileView, setMobileView] = useState(params.get('with') ? 'conversation' : 'list');
  const bottomRef = useRef(null);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const loadLists = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([chatApi.partners(), chatApi.conversations()]);
      setPartners(p.partners); setConversations(c.conversations);
      if (!activeRef.current && p.partners.length) setActiveId(String(p.partners[0].partner._id));
    } catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { loadLists(); }, [loadLists]);

  const openPartner = useCallback(async (partnerId) => {
    if (!partnerId) return;
    setActiveId(String(partnerId));
    setMobileView('conversation');
    setParams({ with:partnerId });
    try {
      const d = await chatApi.messagesWith(partnerId);
      setMessages(d.messages);
      refreshCounts(); loadLists();
    } catch (err) { toast(err.message, 'error'); setMessages([]); }
  }, [refreshCounts, loadLists, setParams, toast]);

  useEffect(() => { if (activeId) openPartner(activeId); }, []); // initial partner from URL/first load
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages]);

  useEffect(() => {
    const socket = connectSocket();
    if (!socket) return undefined;
    const onMessage = (m) => {
      const other = String(m.sender) === String(user._id) ? String(m.recipient) : String(m.sender);
      if (other === String(activeRef.current)) {
        setMessages((prev) => prev.some((x) => x._id === m._id) ? prev : [...prev, m]);
        if (String(m.recipient) === String(user._id)) {
          socket.emit('message:read', { conversationId:m.conversation });
          setTimeout(refreshCounts, 300);
        }
      }
      loadLists();
    };
    const onTyping = ({ from, isTyping }) => {
      if (String(from) === String(activeRef.current)) setTypingFrom(isTyping ? String(from) : '');
    };
    socket.on('message:new', onMessage);
    socket.on('typing', onTyping);
    return () => { socket.off('message:new', onMessage); socket.off('typing', onTyping); };
  }, [user, loadLists, refreshCounts]);

  const activePartner = partners.find((p) => String(p.partner._id) === String(activeId))?.partner;
  const unreadFor = (partnerId) =>
    conversations.find((c) => String(c.partner?._id) === String(partnerId))?.unreadCount || 0;

  const send = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !activeId) return;
    setText('');
    const socket = connectSocket();
    if (socket?.connected) {
      socket.emit('typing', { to:activeId, isTyping:false });
      socket.emit('message:send', { recipientId:activeId, text:clean }, (ack) => {
        if (!ack?.success) toast(ack?.message || 'Could not send message', 'error');
      });
    } else {
      chatApi.send(activeId, clean)
        .then((d) => setMessages((prev) => [...prev, d.message]))
        .catch((err) => toast(err.message, 'error'));
    }
  };

  if (loading) return <main className="page"><Skeleton rows={4} label="Loading chats…" /></main>;
  return (
    <main className="page">
      <h1>Chat</h1>
      <p className="muted">Chat unlocks with students after an exchange request is accepted.</p>
      {partners.length === 0 ? (
        <div className="card"><EmptyState icon="💬" title="No chat partners yet"
          message="Propose a swap and, once it is accepted, you can chat here in real time."
          actionLabel="Discover students" actionTo="/browse" /></div>
      ) : (
        <div className={`chat-layout card show-${mobileView}`}>
          <aside className="chat-list" aria-label="Conversations">
            {partners.map(({ partner, exchangeStatus }) => {
              const online = partner.isOnline || onlineIds.has(String(partner._id));
              const unread = unreadFor(partner._id);
              return (
                <button key={partner._id}
                  className={`chat-list-item ${String(partner._id) === String(activeId) ? 'active' : ''}`}
                  onClick={() => openPartner(partner._id)}>
                  <Avatar user={partner} size={44} showOnline online={online} />
                  <span className="chat-list-main">
                    <strong>{partner.name}</strong>
                    <small>{online ? 'Online now' : exchangeStatus}</small>
                  </span>
                  {unread > 0 && <span className="count-badge inline">{unread}</span>}
                </button>
              );
            })}
          </aside>
          <section className="chat-window">
            <header className="chat-head">
              <button className="btn btn-ghost btn-small chat-back" onClick={() => setMobileView('list')}>← Chats</button>
              {activePartner && <>
                <Avatar user={activePartner} size={40} showOnline
                  online={activePartner.isOnline || onlineIds.has(String(activePartner._id))} />
                <div>
                  <strong>{activePartner.name}</strong>
                  <p className="muted small">
                    {(activePartner.isOnline || onlineIds.has(String(activePartner._id))) ? 'Online now' : 'Offline'}
                    {typingFrom ? ' · typing…' : ''}
                  </p>
                </div>
              </>}
            </header>
            <div className="chat-messages" aria-live="polite">
              {messages.length === 0 && <EmptyState icon="👋" title="No messages yet" message="Say hello and plan your first session." />}
              {messages.map((m) => (
                <div key={m._id} className={`bubble ${String(m.sender) === String(user._id) ? 'mine' : 'theirs'}`}>
                  <p>{m.text}</p>
                  <small>{new Date(m.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                    {String(m.sender) === String(user._id) ? (m.readAt ? ' · Read' : ' · Sent') : ''}</small>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <form className="chat-form" onSubmit={send}>
              <input value={text} placeholder="Type a message…" aria-label="Message"
                onChange={(e) => {
                  setText(e.target.value);
                  connectSocket()?.emit('typing', { to:activeId, isTyping:e.target.value.length > 0 });
                }} />
              <button className="btn btn-primary" disabled={!text.trim()}>Send</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
