import { motion } from 'framer-motion';
import { Bot } from 'lucide-react';

export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="msg-bot-row"
    >
      <div className="msg-avatar msg-avatar-bot">
        <Bot size={16} />
      </div>

      <div className="typing-bubble">
        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>
          Thinking
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '9999px',
                backgroundColor: 'var(--accent)',
                display: 'inline-block',
              }}
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.15, 0.85] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }}
            />
          ))}
        </span>
      </div>
    </motion.div>
  );
}
