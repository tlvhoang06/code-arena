import * as monaco from 'monaco-editor';
import Editor, { loader } from '@monaco-editor/react';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import { useTheme } from '@/core/theme/ThemeProvider';
import { cn } from '@/shared/lib/cn';
import type { SubmissionLanguage } from '@/core/types/api';
import { getLanguageConfig } from './languageTemplates';

export const MAX_SOURCE_BYTES = 65536;
export const WARNING_SOURCE_BYTES = Math.floor(MAX_SOURCE_BYTES * 0.85);

let monacoConfigured = false;

function ensureLocalMonacoConfigured() {
  if (monacoConfigured) {
    return;
  }
  if (typeof self !== 'undefined' && typeof Worker !== 'undefined') {
    const scope = self as unknown as {
      MonacoEnvironment?: { getWorker: () => Worker };
    };
    if (!scope.MonacoEnvironment) {
      scope.MonacoEnvironment = {
        getWorker() {
          return new editorWorker();
        },
      };
    }
  }
  loader.config({ monaco });
  monacoConfigured = true;
}

ensureLocalMonacoConfigured();

const utf8Encoder = new TextEncoder();

/**
 * Returns exact UTF-8 byte length matching backend `< 64 KB` enforcement.
 */
export function getUtf8ByteLength(sourceCode: string): number {
  return utf8Encoder.encode(sourceCode).length;
}

export interface SourceValidationResult {
  valid: boolean;
  bytes: number;
  error?: string;
}

/**
 * Validates non-empty source code and enforces strict `<= 65,536` UTF-8 byte ceiling.
 */
export function validateSourceCode(sourceCode: string): SourceValidationResult {
  const bytes = getUtf8ByteLength(sourceCode);
  if (sourceCode.trim().length === 0) {
    return {
      valid: false,
      bytes,
      error: 'Mã nguồn không được để trống.',
    };
  }
  if (bytes > MAX_SOURCE_BYTES) {
    return {
      valid: false,
      bytes,
      error: `Mã nguồn vượt quá giới hạn 64 KB (65,536 bytes UTF-8). Hiện tại: ${bytes.toLocaleString('en-US')} bytes.`,
    };
  }
  return { valid: true, bytes };
}

export interface MonacoCodeEditorProps {
  language: SubmissionLanguage;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

/**
 * Zero-Network local Monaco Editor wrapper synced with CodeArena theme and UTF-8 byte budget.
 */
export function MonacoCodeEditor({
  language,
  value,
  onChange,
  readOnly = false,
}: MonacoCodeEditorProps) {
  const { theme } = useTheme();
  const langConfig = getLanguageConfig(language);
  const bytes = getUtf8ByteLength(value);
  const overLimit = bytes > MAX_SOURCE_BYTES;
  const nearLimit = !overLimit && bytes > WARNING_SOURCE_BYTES;
  const bytesState = overLimit ? 'over' : nearLimit ? 'warning' : 'normal';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-hidden">
        <Editor
          height="100%"
          language={langConfig.monacoLanguage}
          theme={theme === 'dark' ? 'vs-dark' : 'vs'}
          value={value}
          onChange={(nextValue) => onChange(nextValue ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            tabSize: 4,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            readOnly,
            padding: { top: 10, bottom: 10 },
          }}
        />
      </div>

      <div className="flex items-center justify-between border-t border-border-subtle bg-subtle px-3 py-1 text-xs text-ink-muted">
        <span className="font-mono">{langConfig.label}</span>
        <span
          data-testid="source-byte-counter"
          data-bytes-state={bytesState}
          className={cn(
            'font-mono ca-tabular tabular-nums',
            nearLimit && 'font-medium text-warning',
            overLimit && 'font-semibold text-danger'
          )}
        >
          {bytes.toLocaleString('en-US')} / 65,536 B
        </span>
      </div>
    </div>
  );
}
