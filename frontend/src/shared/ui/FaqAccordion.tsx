// Lucian UX/UI Prompt #044 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#044
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';

export interface FaqAccordionItem {
  id?: string;
  question: string;
  answer: string;
  linkLabel?: string;
  linkTo?: string;
}

export interface FaqAccordionProps {
  items: readonly FaqAccordionItem[];
  defaultOpenIndex?: number | null;
  className?: string;
}

export function FaqAccordion({
  items,
  defaultOpenIndex = 0,
  className,
}: FaqAccordionProps) {
  const uid = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(() => {
    if (defaultOpenIndex === null || defaultOpenIndex < 0 || defaultOpenIndex >= items.length) {
      return null;
    }
    return defaultOpenIndex;
  });
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleToggle = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = items.length;
    if (count === 0) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % count;
    } else if (e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }

    if (nextIdx === null) return;
    e.preventDefault();
    buttonRefs.current[nextIdx]?.focus();
  };

  return (
    <div className={cn('u044', className)}>
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const itemKey = item.id ?? String(idx);
        const questionId = `${uid}-q${idx}`;
        const panelId = `${uid}-a${idx}`;
        const paddedIndex = String(idx + 1).padStart(2, '0');

        return (
          <div key={itemKey} className={cn('u044-it', isOpen && 'open')}>
            <button
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              id={questionId}
              className="u044-q"
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => handleToggle(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="u044-n">{paddedIndex}</span>
              <span className="u044-t">{item.question}</span>
              <span className="u044-pm" aria-hidden="true" />
            </button>
            <div
              id={panelId}
              className="u044-body"
              role="region"
              aria-labelledby={questionId}
            >
              <div>
                <div className="u044-a">
                  <p>{item.answer}</p>
                  {item.linkLabel && item.linkTo ? (
                    <Link to={item.linkTo} tabIndex={isOpen ? 0 : -1}>
                      {item.linkLabel} <i aria-hidden="true">→</i>
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
