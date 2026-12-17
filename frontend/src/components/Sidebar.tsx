import { useState } from 'react';
import {
  Bot,
  Plus,
  Trash2,
  SlidersHorizontal,
  ChevronDown,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  MODE_CONFIG,
  type ChatMode,
  type ChatSettings,
  type Conversation,
  type HealthStatus,
  type ModelInfo,
} from '../types';
import { ModeIcon } from './ModeIcon';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeId: string;
  activeMode: ChatMode;
  onSelectConversation: (id: string) => void;
  onNewChat: (mode?: ChatMode) => void;
  onDeleteConversation: (id: string) => void;
  onChangeMode: (mode: ChatMode) => void;
  settings: ChatSettings;
  onUpdateSettings: (next: ChatSettings) => void;
  models: ModelInfo[];
  health: HealthStatus | null;
  healthError: boolean;
  onRetryHealth: () => void;
}

export function Sidebar({
  open,
  onCloseMobile,
  conversations,
  activeId,
  activeMode,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onChangeMode,
  settings,
  onUpdateSettings,
  models,
  health,
  healthError,
  onRetryHealth,
}: SidebarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const statusDotColor = healthError
    ? '#ef4444'
    : health?.api_key_configured
      ? '#10b981'
      : '#f59e0b';

  const statusLabel = healthError
    ? 'Backend offline'
    : health?.api_key_configured
      ? 'API Connected'
      : health
        ? 'API key missing'
        : 'Connecting...';

  const sidebarContent = (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-left">
          <div className="brand-logo">
            <Bot size={18} />
          </div>
          <div>
            <div className="brand-title">CareerPilot</div>
            <div className="brand-status">
              <span
                className="status-dot"
                style={{ backgroundColor: statusDotColor }}
              />
              <span>{statusLabel}</span>
              {healthError && (
                <button
                  type="button"
                  onClick={onRetryHealth}
                  className="status-retry-btn"
                  title="Retry connection"
                  aria-label="Retry backend connection"
                >
                  <RefreshCw size={10} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="sidebar-close-btn"
          aria-label="Close sidebar"
        >
          <X size={16} />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="sidebar-new-chat-wrap">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="new-chat-btn"
        >
          <Plus size={16} />
          <span>New Coaching Session</span>
        </button>
      </div>

      {/* Coaching Modes */}
      <div className="sidebar-section">
        <div className="sidebar-section-label">Coaching Mode</div>
        <div className="mode-grid">
          {(Object.keys(MODE_CONFIG) as ChatMode[]).map((modeKey) => {
            const meta = MODE_CONFIG[modeKey];
            const isActive = activeMode === modeKey;
            return (
              <button
                key={modeKey}
                type="button"
                onClick={() => {
                  onChangeMode(modeKey);
                  onCloseMobile();
                }}
                className={`mode-card ${isActive ? 'active' : ''}`}
              >
                <ModeIcon mode={modeKey} size={14} />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation History */}
      <div className="sessions-section">
        <div className="sidebar-section-label">
          Sessions ({conversations.length})
        </div>
        <div className="sessions-list custom-scrollbar">
          {conversations.map((conv) => {
            const isActive = conv.id === activeId;
            return (
              <div
                key={conv.id}
                role="button"
                tabIndex={0}
                className={`session-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectConversation(conv.id);
                    onCloseMobile();
                  }
                }}
              >
                <span
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  <ModeIcon mode={conv.mode} size={13} />
                </span>
                <span className="session-title">{conv.title}</span>
                {conversations.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    className="session-delete-btn"
                    aria-label="Delete session"
                    title="Delete session"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Model & Generation Settings */}
      <div className="sidebar-footer">
        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          className="settings-toggle-btn"
        >
          <span className="settings-toggle-left">
            <SlidersHorizontal size={14} style={{ color: 'var(--accent)' }} />
            <span>Model &amp; Parameters</span>
          </span>
          <ChevronDown
            size={14}
            style={{
              transform: settingsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease',
            }}
          />
        </button>

        {settingsOpen && (
          <div className="settings-body">
            <div>
              <label className="setting-label">Model</label>
              <select
                value={settings.model}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, model: e.target.value })
                }
                className="setting-select"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="setting-row-between">
                <span className="setting-label" style={{ marginBottom: 0 }}>
                  Temperature
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                >
                  {settings.temperature.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={settings.temperature}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    temperature: parseFloat(e.target.value),
                  })
                }
                className="setting-range"
              />
            </div>

            <div>
              <label className="setting-label">Max Output Tokens</label>
              <select
                value={settings.maxTokens}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    maxTokens: Number(e.target.value),
                  })
                }
                className="setting-select"
              >
                <option value={1024}>1,024 (Concise)</option>
                <option value={2048}>2,048 (Standard)</option>
                <option value={4096}>4,096 (Detailed)</option>
                <option value={8192}>8,192 (Maximum)</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </aside>
  );

  if (!open) return null;

  return (
    <>
      <div className="sidebar-desktop">{sidebarContent}</div>
      <div className="sidebar-mobile-overlay">
        <div className="sidebar-backdrop" onClick={onCloseMobile} />
        <div className="sidebar-drawer">{sidebarContent}</div>
      </div>
    </>
  );
}
