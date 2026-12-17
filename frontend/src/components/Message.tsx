import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Check, Copy, RotateCw, AlertTriangle, User } from 'lucide-react';
import { MODE_CONFIG, type Message as MessageType } from '../types';
import { MarkdownContent } from './MarkdownContent';

interface MessageProps {
  message: MessageType;
  isStreaming?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
}

export function Message({
  message,
  isStreaming = false,
  canRegenerate = false,
  onRegenerate,
}: MessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="msg-user-row"
      >
        <div className="msg-user-col">
          <div className="msg-user-bubble">{message.content}</div>
          <div className="msg-user-footer">
            <button
              type="button"
              onClick={handleCopy}
              className="msg-action-btn msg-user-copy"
              title="Copy message"
              aria-label="Copy message"
            >
              {copied ? (
                <Check size={12} style={{ color: '#10b981' }} />
              ) : (
                <Copy size={12} />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <span className="msg-time">{time}</span>
          </div>
        </div>
        <div className="msg-avatar msg-avatar-user">
          <User size={15} />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="msg-bot-row"
    >
      <div className={`msg-avatar ${message.isError ? 'msg-avatar-error' : 'msg-avatar-bot'}`}>
        {message.isError ? <AlertTriangle size={16} /> : <Bot size={16} />}
      </div>

      <div className="msg-bot-body">
        <div className="msg-meta">
          <span className="msg-sender">CareerPilot</span>
          {message.mode && (
            <span className="msg-mode-tag">
              {MODE_CONFIG[message.mode]?.shortLabel}
            </span>
          )}
          <span className="msg-time">{time}</span>
        </div>

        <div className={`msg-bot-card ${message.isError ? 'error' : ''}`}>
          <MarkdownContent>{message.content}</MarkdownContent>
          {isStreaming && <span className="streaming-caret" aria-hidden="true" />}
        </div>

        {!isStreaming && message.content.trim().length > 0 && (
          <div className="msg-actions">
            <button
              type="button"
              onClick={handleCopy}
              className="msg-action-btn"
              title="Copy response"
            >
              {copied ? (
                <Check size={13} style={{ color: '#10b981' }} />
              ) : (
                <Copy size={13} />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="msg-action-btn"
                title="Regenerate response"
              >
                <RotateCw size={13} />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
