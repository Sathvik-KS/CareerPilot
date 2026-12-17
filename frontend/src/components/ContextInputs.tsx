import { useRef } from 'react';
import { motion } from 'framer-motion';
import { FileText, Briefcase, Upload, X } from 'lucide-react';

interface ContextInputsProps {
  resume: string;
  jobDescription: string;
  onResumeChange: (val: string) => void;
  onJdChange: (val: string) => void;
  onClose: () => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function ContextInputs({
  resume,
  jobDescription,
  onResumeChange,
  onJdChange,
  onClose,
}: ContextInputsProps) {
  const resumeFileRef = useRef<HTMLInputElement>(null);
  const jdFileRef = useRef<HTMLInputElement>(null);

  const handleFileLoad = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasAny = Boolean(resume.trim() || jobDescription.trim());

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      style={{ overflow: 'hidden' }}
      className="context-drawer-wrap"
    >
      <div className="context-drawer">
        <div className="context-drawer-bar">
          <span className="context-drawer-hint">
            Context Studio — attached text is included in every coaching prompt
          </span>
          <div className="context-drawer-bar-actions">
            {hasAny && (
              <button
                type="button"
                onClick={() => {
                  onResumeChange('');
                  onJdChange('');
                }}
                className="mini-action-btn"
                title="Clear both Resume and Job Description"
              >
                <span>Clear all</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mini-action-btn"
              aria-label="Close Context Studio"
            >
              <span>Done</span>
              <X size={13} />
            </button>
          </div>
        </div>
        <div className="context-grid">
        {/* Resume Card */}
        <div className={`context-card ${resume.trim() ? 'populated' : ''}`}>
          <div className="context-card-header">
            <div className="context-card-title">
              <FileText size={15} style={{ color: 'var(--accent)' }} />
              <span>Resume</span>
              {resume.trim() && (
                <span className="word-pill">{countWords(resume)} words</span>
              )}
            </div>
            <div className="context-card-actions">
              <input
                ref={resumeFileRef}
                type="file"
                accept=".txt,.md,.tex"
                style={{ display: 'none' }}
                onChange={(e) => handleFileLoad(e, onResumeChange)}
              />
              <button
                type="button"
                onClick={() => resumeFileRef.current?.click()}
                className="mini-action-btn"
                title="Import .txt or .md file"
              >
                <Upload size={12} />
                <span>Import</span>
              </button>
              {resume && (
                <button
                  type="button"
                  onClick={() => onResumeChange('')}
                  className="mini-action-btn"
                  title="Clear resume"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={5}
            value={resume}
            onChange={(e) => onResumeChange(e.target.value)}
            placeholder="Paste your resume text here (automatically included in every prompt)..."
            className="context-textarea custom-scrollbar"
          />
        </div>

        {/* Job Description Card */}
        <div className={`context-card ${jobDescription.trim() ? 'populated' : ''}`}>
          <div className="context-card-header">
            <div className="context-card-title">
              <Briefcase size={15} style={{ color: 'var(--accent)' }} />
              <span>Job Description</span>
              {jobDescription.trim() && (
                <span className="word-pill">{countWords(jobDescription)} words</span>
              )}
            </div>
            <div className="context-card-actions">
              <input
                ref={jdFileRef}
                type="file"
                accept=".txt,.md"
                style={{ display: 'none' }}
                onChange={(e) => handleFileLoad(e, onJdChange)}
              />
              <button
                type="button"
                onClick={() => jdFileRef.current?.click()}
                className="mini-action-btn"
                title="Import .txt or .md file"
              >
                <Upload size={12} />
                <span>Import</span>
              </button>
              {jobDescription && (
                <button
                  type="button"
                  onClick={() => onJdChange('')}
                  className="mini-action-btn"
                  title="Clear job description"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={5}
            value={jobDescription}
            onChange={(e) => onJdChange(e.target.value)}
            placeholder="Paste the target job description here for tailored ATS & interview prep..."
            className="context-textarea custom-scrollbar"
          />
        </div>
      </div>
      </div>
    </motion.div>
  );
}
