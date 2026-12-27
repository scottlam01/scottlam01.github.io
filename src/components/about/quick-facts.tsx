'use client';

import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { QuickFact } from '../../content/site';
import { ExternalLink } from '../ui/external-link';

// The row reaches past the text on both sides, so that the text lines up with the heading
const ROW_CLASS =
  'fact-row relative isolate -mx-2 rounded-[12px] border border-transparent transition ' +
  'duration-200 md:-mx-4 data-[open=true]:border-gold/45';
const BUTTON_CLASS =
  'grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 rounded-[12px] px-2 ' +
  'py-4 text-left md:px-4';

export interface QuickFactsProps {
  facts: QuickFact[];
}

/** The quick facts. Each one opens and tells more under the mouse, or after a tap. */
export function QuickFacts({ facts }: QuickFactsProps): ReactNode {
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const isMousePress = useRef(false);

  // The gold light in the row follows the mouse. globals.css reads these two.
  const moveLight = (event: PointerEvent<HTMLElement>) => {
    const row = event.currentTarget;
    const { left, top } = row.getBoundingClientRect();
    row.style.setProperty('--light-x', `${event.clientX - left}px`);
    row.style.setProperty('--light-y', `${event.clientY - top}px`);
  };

  const handleEnter = (event: PointerEvent, label: string) => {
    if (event.pointerType === 'mouse') {
      setOpenLabel(label);
    }
  };

  const handleLeave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') {
      setOpenLabel(null);
    }
  };

  // Taps and the keyboard open and close the row. The mouse has already opened it.
  const handleClick = (event: MouseEvent, label: string) => {
    const isKeyboard = event.detail === 0;
    if (isKeyboard || !isMousePress.current) {
      setOpenLabel(openLabel === label ? null : label);
    }
  };

  return (
    <ul onPointerLeave={handleLeave} className="mt-3">
      {facts.map(({ label, value, detail, link }) => {
        const isOpen = openLabel === label;
        const detailId = `fact-${label.toLowerCase().replaceAll(' ', '-')}`;
        return (
          <li
            key={label}
            data-open={isOpen}
            onPointerEnter={(event) => {
              handleEnter(event, label);
            }}
            onPointerMove={moveLight}
            className={ROW_CLASS}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={detailId}
              onPointerDown={(event) => {
                isMousePress.current = event.pointerType === 'mouse';
              }}
              onClick={(event) => {
                handleClick(event, label);
              }}
              className={BUTTON_CLASS}
            >
              <span>
                <span className="block text-sm text-ink-soft lg:text-base">{label}</span>
                <span className="mt-1 block text-lg">{value}</span>
              </span>
              <ChevronDown
                size={20}
                strokeWidth={2}
                aria-hidden="true"
                className={`text-gold transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {/* Opens by growing from no height to its own height */}
            <div id={detailId} className="fact-detail" inert={!isOpen}>
              <div className="overflow-hidden">
                <div className="px-2 pb-4 leading-[1.55] md:px-4">
                  <p>{detail}</p>
                  {link && <ExternalLink href={link.url}>{link.name}</ExternalLink>}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
