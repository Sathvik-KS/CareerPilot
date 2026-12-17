import type { ChatMode, HealthStatus, Message } from '../types';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:8000';

export async function fetchHealth(signal?: AbortSignal): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE_URL}/health`, { signal });
  if (!res.ok) {
    throw new Error(`Health check failed (HTTP ${res.status})`);
  }
  return res.json() as Promise<HealthStatus>;
}

export interface StreamChatParams {
  message: string;
  model: string;
  temperature: number;
  maxTokens: number;
  mode: ChatMode;
  resume: string;
  jobDescription: string;
  history: Message[];
  signal?: AbortSignal;
  onChunk: (textChunk: string) => void;
}

export async function streamChat({
  message,
  model,
  temperature,
  maxTokens,
  mode,
  resume,
  jobDescription,
  history,
  signal,
  onChunk,
}: StreamChatParams): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      message,
      model,
      temperature,
      max_tokens: maxTokens,
      mode,
      context: {
        resume,
        job_description: jobDescription,
      },
      history: history
        .filter((m) => !m.isError && m.role !== 'system' && m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(errBody.detail || `Request failed (HTTP ${res.status})`);
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (!payloadStr) continue;

      let payload: { text?: string; error?: string; done?: boolean };
      try {
        payload = JSON.parse(payloadStr) as { text?: string; error?: string; done?: boolean };
      } catch {
        continue;
      }

      if (payload.error) {
        throw new Error(payload.error);
      }
      if (payload.text) {
        onChunk(payload.text);
      }
    }
  }
}
