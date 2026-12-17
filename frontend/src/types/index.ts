export type Role = 'user' | 'assistant' | 'system';

export type ChatMode =
  | 'resume-review'
  | 'interview-prep'
  | 'cover-letter'
  | 'career-advice';

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: string; // ISO string for clean JSON persistence
  mode?: ChatMode;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: ChatMode;
  messages: Message[];
  updatedAt: string;
}

export interface ChatSettings {
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface ModelInfo {
  id: string;
  label: string;
  description: string;
}

export interface HealthStatus {
  status: string;
  api_key_configured: boolean;
  default_model: string;
  available_models: ModelInfo[];
}

export const DEFAULT_SETTINGS: ChatSettings = {
  model: 'gemini-2.5-flash',
  temperature: 0.4,
  maxTokens: 4096,
};

export const FALLBACK_MODELS: ModelInfo[] = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', description: 'Fast, stable, high-availability default' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', description: 'Lightest & fastest' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', description: 'Deepest reasoning' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', description: 'Lightweight 3.5 series' },
];

export interface ModeMeta {
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
  starterPrompts: string[];
}

export const MODE_CONFIG: Record<ChatMode, ModeMeta> = {
  'resume-review': {
    label: 'Resume Review',
    shortLabel: 'Resume',
    description: 'ATS keyword checks, bullet-point rewrites, and impact scoring.',
    placeholder: 'Ask to review your resume, rewrite bullet points, or check ATS fit...',
    starterPrompts: [
      'Give my resume an overall score out of 10 and list the top 3 fixes',
      'Rewrite my experience bullets using strong action verbs and metrics',
      'Check my resume against the job description for missing ATS keywords',
      'What sections or details are weak or missing for a senior role?',
    ],
  },
  'interview-prep': {
    label: 'Interview Prep',
    shortLabel: 'Interview',
    description: 'Role-specific behavioral & technical questions with STAR answers.',
    placeholder: 'Tell me the role or ask for mock interview questions...',
    starterPrompts: [
      'Generate 5 likely behavioral questions and STAR sample answers for this role',
      'Run a mock technical/system interview with me one question at a time',
      'What tough questions might they ask based on gaps in my resume?',
      'Give me 5 smart questions to ask the interviewer at the end',
    ],
  },
  'cover-letter': {
    label: 'Cover Letter',
    shortLabel: 'Cover Letter',
    description: 'Tailored, concise cover letters grounded in your achievements.',
    placeholder: 'Describe the company or ask me to draft a tailored cover letter...',
    starterPrompts: [
      'Write a crisp 3-paragraph cover letter connecting my resume to this job',
      'Give me 3 strong opening hooks that avoid generic clichés',
      'Tailor my existing cover letter to sound more confident and metric-driven',
      'Draft a short cold outreach email to the hiring manager',
    ],
  },
  'career-advice': {
    label: 'Career Advice',
    shortLabel: 'Strategy',
    description: 'Role transitions, skill roadmaps, and offer negotiation.',
    placeholder: 'Ask about career growth, skill gaps, or salary negotiation...',
    starterPrompts: [
      'Build a 90-day skill roadmap to bridge gaps for my target role',
      'How should I negotiate a job offer and counter-offer respectfully?',
      'Evaluate whether I am ready to transition into a leadership/staff track',
      'How can I position a career pivot on LinkedIn and in interviews?',
    ],
  },
};
