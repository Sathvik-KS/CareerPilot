import { FileText, Target, Mail, Compass } from 'lucide-react';
import type { ChatMode } from '../types';

interface ModeIconProps {
  mode: ChatMode;
  size?: number;
  className?: string;
}

export function ModeIcon({ mode, size = 16, className }: ModeIconProps) {
  switch (mode) {
    case 'resume-review':
      return <FileText size={size} className={className} />;
    case 'interview-prep':
      return <Target size={size} className={className} />;
    case 'cover-letter':
      return <Mail size={size} className={className} />;
    case 'career-advice':
      return <Compass size={size} className={className} />;
  }
}
