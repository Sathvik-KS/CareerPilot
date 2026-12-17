import { useState, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Send,
  Square,
  Sun,
  Moon,
  PanelLeft,
  FileText,
  ArrowDown,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Download,
  ArrowUpRight,
  Eraser,
} from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useScrollToBottom } from '../hooks/useScrollToBottom';
import { fetchHealth, streamChat } from '../services/api';
import {
  DEFAULT_SETTINGS,
  FALLBACK_MODELS,
  MODE_CONFIG,
  type ChatMode,
  type ChatSettings,
  type Conversation,
  type HealthStatus,
  type Message,
} from '../types';
import { ContextInputs } from './ContextInputs';
import { Message as MessageBubble } from './Message';
import { ModeIcon } from './ModeIcon';
import { Sidebar } from './Sidebar';
import { TypingIndicator } from './TypingIndicator';

function createConversation(mode: ChatMode = 'resume-review'): Conversation {
  return {
    id: crypto.randomUUID(),
    title: 'New Session',
    mode,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function summarizeTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return cleaned.length > 40 ? cleaned.slice(0, 40) + '...' : cleaned || 'New Session';
}

export function Chat() {
  const [dark, setDark] = useLocalStorage<boolean>('cp_theme_dark', true);
  const [settings, setSettings] = useLocalStorage<ChatSettings>(
    'cp_settings',
    DEFAULT_SETTINGS
  );
  const [resume, setResume] = useLocalStorage<string>('cp_resume', '');
  const [jobDescription, setJobDescription] = useLocalStorage<string>('cp_jd', '');
  const [conversations, setConversations] = useLocalStorage<Conversation[]>(
    'cp_conversations',
    () => [createConversation('resume-review')]
  );
  const [activeId, setActiveId] = useLocalStorage<string>(
    'cp_active_id',
    ''
  );

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [contextOpen, setContextOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? conversations[0];

  const { containerRef, isAtBottom, handleScroll, scrollToBottom } =
    useScrollToBottom([
      activeConversation?.messages,
      isGenerating,
      streamingMsgId,
    ]);

  // Apply dark/light theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('light', !dark);
  }, [dark]);

  // Ensure activeId always points to an existing conversation
  useEffect(() => {
    if (!conversations.some((c) => c.id === activeId) && conversations[0]) {
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId, setActiveId]);

  const checkHealth = useCallback((signal?: AbortSignal) => {
    fetchHealth(signal)
      .then((data) => {
        setHealth(data);
        setHealthError(false);
        if (
          data.available_models?.length &&
          !data.available_models.some((m) => m.id === settings.model)
        ) {
          setSettings((prev) => ({
            ...prev,
            model: data.default_model || data.available_models[0].id,
          }));
        }
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setHealthError(true);
        }
      });
  }, [settings.model, setSettings]);

  // Poll backend health on mount
  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  // Close context drawer on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && contextOpen) {
        setContextOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contextOpen]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [input]);

  const updateConversation = useCallback(
    (id: string, updater: (conv: Conversation) => Conversation) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? updater(c) : c))
      );
    },
    [setConversations]
  );

  const handleNewChat = (modeOverride?: ChatMode) => {
    if (isGenerating) {
      stopGenerating();
    }
    const targetMode = modeOverride ?? activeConversation?.mode ?? 'resume-review';
    const next = createConversation(targetMode);
    setConversations((prev) => [next, ...prev]);
    setActiveId(next.id);
    setInput('');
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      if (filtered.length === 0) {
        const fresh = createConversation(activeConversation?.mode ?? 'resume-review');
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) {
        setActiveId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleChangeMode = (mode: ChatMode) => {
    if (!activeConversation) return;
    updateConversation(activeConversation.id, (c) => ({
      ...c,
      mode,
      updatedAt: new Date().toISOString(),
    }));
  };

  const stopGenerating = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStreamingMsgId(null);
  };

  const sendPrompt = async (promptText: string, baseHistory?: Message[]) => {
    const text = promptText.trim();
    if (!text || isGenerating || !activeConversation) return;

    const convId = activeConversation.id;
    const mode = activeConversation.mode;
    const priorMessages = baseHistory ?? activeConversation.messages;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      mode,
    };

    const assistantMsgId = crypto.randomUUID();
    const assistantPlaceholder: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      mode,
    };

    updateConversation(convId, (c) => ({
      ...c,
      title: priorMessages.length === 0 ? summarizeTitle(text) : c.title,
      messages: [...priorMessages, userMsg, assistantPlaceholder],
      updatedAt: new Date().toISOString(),
    }));

    setInput('');
    setIsGenerating(true);
    setStreamingMsgId(assistantMsgId);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChat({
        message: text,
        model: settings.model,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens,
        mode,
        resume,
        jobDescription,
        history: priorMessages,
        signal: controller.signal,
        onChunk: (chunk) => {
          updateConversation(convId, (c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m
            ),
          }));
        },
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        updateConversation(convId, (c) => ({
          ...c,
          messages: c.messages.filter(
            (m) => m.id !== assistantMsgId || m.content.trim().length > 0
          ),
        }));
      } else {
        const errMsg = err instanceof Error ? err.message : String(err);
        const isNetworkError =
          err instanceof TypeError ||
          /failed to fetch|networkerror|load failed/i.test(errMsg);
        updateConversation(convId, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  isError: true,
                  content: isNetworkError
                    ? `**Unable to reach CareerPilot backend**\n\n${errMsg}\n\nStart the backend server from the project root with:\n\`\`\`bash\nbackend\\.venv\\Scripts\\python.exe -m uvicorn backend.main:app --reload --port 8000\n\`\`\``
                    : `**Request failed**\n\n${errMsg}`,
                }
              : m
          ),
        }));
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
      setStreamingMsgId(null);
    }
  };

  const handleRegenerate = () => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;

    const actualIdx = msgs.length - 1 - lastUserIdx;
    const lastUserMsg = msgs[actualIdx];
    const historyBefore = msgs.slice(0, actualIdx);
    void sendPrompt(lastUserMsg.content, historyBefore);
  };

  const handleClearMessages = () => {
    if (!activeConversation || isGenerating) return;
    updateConversation(activeConversation.id, (c) => ({
      ...c,
      title: 'New Session',
      messages: [],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleExportMarkdown = () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const lines = [
      `# ${activeConversation.title}`,
      `Mode: ${MODE_CONFIG[activeConversation.mode].label}`,
      '',
      ...activeConversation.messages
        .filter((m) => !m.isError && m.content.trim().length > 0)
        .map((m) => `## ${m.role === 'user' ? 'You' : 'CareerPilot'}\n\n${m.content}\n`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeConversation.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'session'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const modeMeta = MODE_CONFIG[activeConversation?.mode ?? 'resume-review'];
  const models = health?.available_models?.length
    ? health.available_models
    : FALLBACK_MODELS;
  const hasResume = resume.trim().length > 0;
  const hasJd = jobDescription.trim().length > 0;
  const contextCount = (hasResume ? 1 : 0) + (hasJd ? 1 : 0);

  const visibleMessages = (activeConversation?.messages ?? []).filter(
    (m) => m.role === 'user' || m.content.length > 0 || m.id !== streamingMsgId
  );
  const showTypingBubble =
    isGenerating &&
    streamingMsgId !== null &&
    (activeConversation?.messages.find((m) => m.id === streamingMsgId)?.content
      .length ?? 0) === 0;

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        conversations={conversations}
        activeId={activeConversation?.id ?? ''}
        activeMode={activeConversation?.mode ?? 'resume-review'}
        onSelectConversation={(id) => {
          if (isGenerating) stopGenerating();
          setActiveId(id);
        }}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onChangeMode={handleChangeMode}
        settings={settings}
        onUpdateSettings={setSettings}
        models={models}
        health={health}
        healthError={healthError}
        onRetryHealth={() => checkHealth()}
      />

      {/* Main Column */}
      <div className="main-column">
        {/* Top Bar */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="icon-btn"
              aria-label="Toggle sidebar"
              title="Toggle sidebar"
            >
              <PanelLeft size={18} />
            </button>

            <span className="mode-badge">
              <ModeIcon mode={activeConversation?.mode ?? 'resume-review'} size={13} />
              <span>{modeMeta.label}</span>
            </span>

            <span className="topbar-title">{activeConversation?.title}</span>
          </div>

          <div className="topbar-right">
            {visibleMessages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleClearMessages}
                  disabled={isGenerating}
                  className="icon-btn icon-btn-bordered"
                  aria-label="Clear chat messages"
                  title="Clear messages"
                >
                  <Eraser size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="icon-btn icon-btn-bordered"
                  aria-label="Export session as Markdown"
                  title="Export session as Markdown"
                >
                  <Download size={15} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setContextOpen((prev) => !prev)}
              className={`context-toggle-btn ${contextOpen ? 'active' : ''} ${contextCount > 0 ? 'has-data' : ''}`}
            >
              <FileText size={14} />
              <span>Resume &amp; Job Context</span>
              {contextCount > 0 && (
                <span className="context-count-pill">{contextCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="icon-btn icon-btn-bordered"
              aria-label="Toggle theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Collapsible Context Studio */}
        <AnimatePresence initial={false}>
          {contextOpen && (
            <ContextInputs
              resume={resume}
              jobDescription={jobDescription}
              onResumeChange={setResume}
              onJdChange={setJobDescription}
              onClose={() => setContextOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Scrollable Messages Viewport */}
        <div className="messages-viewport-wrap">
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="messages-viewport custom-scrollbar"
          >
            <div className="messages-container">
              {visibleMessages.length === 0 ? (
                <div className="empty-hero">
                  <div className="hero-pill">
                    <Sparkles size={12} style={{ color: 'var(--accent)' }} />
                    <span>CareerPilot &middot; AI Career Coach</span>
                  </div>

                  <div className="empty-hero-icon">
                    <ModeIcon mode={activeConversation?.mode ?? 'resume-review'} size={26} />
                  </div>

                  <h1 className="empty-hero-title">{modeMeta.label}</h1>
                  <p className="empty-hero-desc">{modeMeta.description}</p>

                  {!hasResume && !hasJd ? (
                    <button
                      type="button"
                      onClick={() => setContextOpen(true)}
                      className="attach-cta-btn"
                    >
                      <FileText size={14} style={{ color: 'var(--accent)' }} />
                      <span>Attach your Resume &amp; Job Description for tailored advice</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setContextOpen(true)}
                      className="attach-cta-btn attached"
                    >
                      <CheckCircle2 size={14} style={{ color: '#10b981' }} />
                      <span>
                        {hasResume && hasJd
                          ? 'Resume & Job Description ready — click to edit'
                          : hasResume
                            ? 'Resume attached — click to add Job Description'
                            : 'Job Description attached — click to add Resume'}
                      </span>
                    </button>
                  )}

                  <div className="starter-grid">
                    {modeMeta.starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendPrompt(prompt)}
                        className="starter-card"
                      >
                        <Sparkles
                          size={14}
                          style={{ color: 'var(--accent)', flexShrink: 0, marginTop: '2px' }}
                        />
                        <span className="starter-card-text">{prompt}</span>
                        <ArrowUpRight size={14} className="starter-card-arrow" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="messages-stack">
                  <AnimatePresence initial={false}>
                    {visibleMessages.map((msg, idx) => {
                      const isLastAssistant =
                        msg.role === 'assistant' && idx === visibleMessages.length - 1;
                      return (
                        <MessageBubble
                          key={msg.id}
                          message={msg}
                          isStreaming={isGenerating && msg.id === streamingMsgId}
                          canRegenerate={isLastAssistant && !isGenerating}
                          onRegenerate={handleRegenerate}
                        />
                      );
                    })}
                    {showTypingBubble && <TypingIndicator key="typing" />}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {!isAtBottom && visibleMessages.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              className="scroll-bottom-btn"
            >
              <ArrowDown size={13} />
              <span>Scroll to bottom</span>
            </button>
          )}
        </div>

        {/* Composer */}
        <footer className="composer-footer">
          <div className="composer-inner">
            <div className="composer-status-strip">
              <div className="composer-chips">
                {hasResume && (
                  <span className="status-chip">
                    <CheckCircle2 size={11} style={{ color: '#10b981' }} />
                    Resume attached
                  </span>
                )}
                {hasJd && (
                  <span className="status-chip">
                    <CheckCircle2 size={11} style={{ color: '#10b981' }} />
                    Job Description attached
                  </span>
                )}
                {health && !health.api_key_configured && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: '#f59e0b',
                    }}
                  >
                    <AlertCircle size={11} />
                    GEMINI_API_KEY missing in backend/.env
                  </span>
                )}
              </div>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{settings.model}</span>
            </div>

            <div className="composer-box">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt(input);
                  }
                }}
                placeholder={modeMeta.placeholder}
                disabled={isGenerating}
                className="composer-textarea custom-scrollbar"
              />

              {isGenerating ? (
                <button
                  type="button"
                  onClick={stopGenerating}
                  className="stop-btn"
                  aria-label="Stop generating"
                >
                  <Square size={12} fill="currentColor" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendPrompt(input)}
                  disabled={!input.trim()}
                  className="send-btn"
                  aria-label="Send message"
                >
                  <Send size={16} />
                </button>
              )}
            </div>

            <div className="composer-hint">
              Enter to send &middot; Shift+Enter for new line
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
