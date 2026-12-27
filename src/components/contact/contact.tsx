import type { ReactNode } from 'react';
import { Chat } from './chat';

/** The end of the page, like a chat: he asks, and the visitor answers with a letter. */
export function Contact(): ReactNode {
  return (
    <section id="contact" className="contact-end">
      <Chat />
    </section>
  );
}
