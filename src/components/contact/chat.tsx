'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { profile } from '../../content/site';
import { scrollPage } from '../../scroll/smooth-scroll';
import { ExternalLink } from '../ui/external-link';
import type { Sender } from './letter-form';
import { LetterForm } from './letter-form';
import { SpokenLine } from './spoken-line';
import { StandingCharacter } from './standing-character';
import { ROOM_ABOVE } from './use-bubble-size';

// He writes for this many milliseconds before his answer shows
const TYPING_TIME = 450;

/** The chat with him. After the visitor's letter is sent, he answers in his bubble. */
export function Chat(): ReactNode {
  // Who gets the answer, once a letter is sent
  const [sender, setSender] = useState<Sender | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  // His bubble keeps its size for the answer, so that he stays where he stands
  const [size, setSize] = useState<CSSProperties>();
  const bubbleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isTyping) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIsTyping(false);
    }, TYPING_TIME);
    return () => {
      clearTimeout(timer);
    };
  }, [isTyping]);

  const handleSent = (who: Sender) => {
    if (bubbleRef.current) {
      const { top, width, height } = bubbleRef.current.getBoundingClientRect();
      setSize({ width, minHeight: height });
      // On small phones he can still be above the window
      if (top < ROOM_ABOVE) {
        scrollPage(window.scrollY + top - ROOM_ABOVE, 'smooth');
      }
    }
    setSender(who);
    setIsTyping(true);
  };

  const handleAgain = () => {
    setSender(null);
    setIsTyping(false);
    setSize(undefined);
  };

  return (
    <div className="mx-auto w-full max-w-[1040px]">
      {/* He stands on the visitor's bubble, past its round corner */}
      <div className="flex items-end pl-3.5 sm:pl-6.5">
        <StandingCharacter />
        {/* So high that the tail is at his mouth */}
        <div ref={bubbleRef} className="bubble mb-[82px] min-w-0" style={size}>
          <p className="bubble-tag">Scott Lam</p>
          {!sender && (
            <>
              <SpokenLine text="Have something worth building? Let’s talk" />
              <div className="flex flex-wrap gap-x-6">
                <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
                <ExternalLink href={profile.github}>GitHub</ExternalLink>
                <a href="/resume" className="text-link inline-flex min-h-11 items-center">
                  Résumé
                </a>
              </div>
            </>
          )}
          {/* Screen readers read the answer when it shows */}
          <div role="status">
            {sender && isTyping && (
              <p className="typing-dots">
                <span className="sr-only">Scott is answering</span>
                <i />
                <i />
                <i />
              </p>
            )}
            {sender && !isTyping && (
              <div className="answer">
                <p className="spoken-line">Thanks, {sender.name}. I got it!</p>
                <p className="mt-2 leading-relaxed text-ink-bright">
                  I’ll get back to you at {sender.contact}.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      <LetterForm
        isAnswered={sender !== null && !isTyping}
        onSent={handleSent}
        onAgain={handleAgain}
      />
    </div>
  );
}
