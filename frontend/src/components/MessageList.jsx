import { useState, useCallback, useRef, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { messageOps, cacheOps } from '../db/indexedDB';
import { useOfflineQueue } from '../hooks/useOfflineQueue';
import { useToast } from './Toast';
import { Icons } from './Icons';

export function MessageList() {
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const { queueMessage } = useOfflineQueue();
  const toast = useToast();

  // Get messages from local DB
  const localMessages = useLiveQuery(() => messageOps.getAll(), []);
  const cachedMessages = useLiveQuery(() => cacheOps.getCachedMessages(), []);

  // Combine and deduplicate messages
  const allMessages = [...(localMessages || []), ...(cachedMessages || [])]
    .reduce((acc, msg) => {
      const key = msg.offlineId || msg.id;
      if (!acc.has(key)) {
        acc.set(key, msg);
      }
      return acc;
    }, new Map());

  const messages = Array.from(allMessages.values())
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendMessage = useCallback(async () => {
    if (!newMessage.trim()) return;

    setSending(true);
    try {
      await queueMessage({
        content: newMessage.trim(),
        messageType: 'text'
      });
      setNewMessage('');
      toast.success('Message sent');
      inputRef.current?.focus();
    } catch (error) {
      console.error('Send message error:', error);
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  }, [newMessage, queueMessage, toast]);

  const handleKeyPress = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // Group messages by date
  const groupedMessages = messages.reduce((groups, msg) => {
    const date = formatDate(msg.createdAt);
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(msg);
    return groups;
  }, {});

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'var(--color-bg-secondary)',
      borderRadius: 'var(--radius-xl)',
      overflow: 'hidden'
    }}>
      {/* Messages Container */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: 'var(--space-4)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)'
      }}>
        {messages.length === 0 ? (
          <div className="empty-state" style={{ flex: 1 }}>
            <Icons.Message style={{
              width: '64px',
              height: '64px',
              color: 'var(--color-border-dark)',
              marginBottom: 'var(--space-4)'
            }} />
            <h3 style={{
              margin: 0,
              marginBottom: 'var(--space-2)',
              fontSize: 'var(--text-lg)',
              fontWeight: 600,
              color: 'var(--color-text-secondary)'
            }}>
              No messages yet
            </h3>
            <p style={{
              margin: 0,
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-muted)'
            }}>
              Send a message to communicate with responders
            </p>
          </div>
        ) : (
          Object.entries(groupedMessages).map(([date, msgs]) => (
            <div key={date}>
              {/* Date Separator */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 'var(--space-3)'
              }}>
                <span style={{
                  padding: 'var(--space-1) var(--space-3)',
                  background: 'var(--color-surface)',
                  borderRadius: 'var(--radius-full)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-muted)',
                  fontWeight: 500
                }}>
                  {date}
                </span>
              </div>

              {/* Messages */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {msgs.map((msg, index) => {
                  const isSystem = msg.sender_id === 'system' || msg.senderId === 'system';
                  const isOutgoing = !isSystem;

                  return (
                    <div
                      key={msg.offlineId || msg.id || index}
                      className="animate-slideUp"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isOutgoing ? 'flex-end' : 'flex-start',
                        maxWidth: '85%',
                        alignSelf: isOutgoing ? 'flex-end' : 'flex-start'
                      }}
                    >
                      <div style={{
                        padding: 'var(--space-3) var(--space-4)',
                        background: isOutgoing ? 'var(--color-info)' : 'var(--color-surface)',
                        color: isOutgoing ? 'white' : 'var(--color-text)',
                        borderRadius: 'var(--radius-xl)',
                        borderBottomRightRadius: isOutgoing ? 'var(--radius-sm)' : 'var(--radius-xl)',
                        borderBottomLeftRadius: isOutgoing ? 'var(--radius-xl)' : 'var(--radius-sm)',
                        boxShadow: 'var(--shadow-sm)'
                      }}>
                        {/* Message Type Badge */}
                        {msg.messageType === 'sos' && (
                          <span className="badge badge-danger" style={{ marginBottom: 'var(--space-2)' }}>
                            SOS Alert
                          </span>
                        )}

                        {/* Message Content */}
                        <p style={{
                          margin: 0,
                          fontSize: 'var(--text-sm)',
                          lineHeight: 1.5,
                          wordBreak: 'break-word'
                        }}>
                          {msg.content}
                        </p>
                      </div>

                      {/* Message Meta */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--space-2)',
                        marginTop: 'var(--space-1)',
                        paddingLeft: 'var(--space-2)',
                        paddingRight: 'var(--space-2)'
                      }}>
                        <span style={{
                          fontSize: 'var(--text-xs)',
                          color: 'var(--color-text-muted)'
                        }}>
                          {formatTime(msg.createdAt)}
                        </span>

                        {isOutgoing && (
                          <span style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '2px'
                          }}>
                            {msg.syncStatus === 'synced' ? (
                              <Icons.Check style={{
                                width: '14px',
                                height: '14px',
                                color: 'var(--color-success)'
                              }} />
                            ) : (
                              <Icons.Clock style={{
                                width: '12px',
                                height: '12px',
                                color: 'var(--color-warning)'
                              }} />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div style={{
        display: 'flex',
        gap: 'var(--space-2)',
        padding: 'var(--space-3)',
        background: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border)'
      }}>
        <input
          ref={inputRef}
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type a message..."
          disabled={sending}
          style={{
            flex: 1,
            padding: 'var(--space-3) var(--space-4)',
            borderRadius: 'var(--radius-full)',
            fontSize: 'var(--text-sm)'
          }}
        />
        <button
          onClick={handleSendMessage}
          disabled={!newMessage.trim() || sending}
          className="btn btn-primary"
          style={{
            width: '44px',
            height: '44px',
            padding: 0,
            borderRadius: '50%'
          }}
        >
          {sending ? (
            <div className="spinner" style={{
              width: '18px',
              height: '18px',
              borderColor: 'rgba(255,255,255,0.3)',
              borderTopColor: 'white'
            }} />
          ) : (
            <Icons.Send style={{ width: '18px', height: '18px' }} />
          )}
        </button>
      </div>
    </div>
  );
}

export default MessageList;
