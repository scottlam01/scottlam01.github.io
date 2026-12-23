import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';

const ARROW_SIZE = 16;
const ARROW_STROKE_WIDTH = 1.5;

interface ExternalLinkProps {
  href: string;
  children: ReactNode;
}

/** A gold link to another site, with a small arrow after the words. */
const ExternalLink = ({ href, children }: ExternalLinkProps) => {
  return (
    // At least 44px tall, so it is easy to tap on a phone
    <a href={href} className="text-link inline-flex min-h-11 w-fit items-center gap-1">
      {children}
      {/* The arrow is decoration, so screen readers skip it */}
      <ArrowUpRight size={ARROW_SIZE} strokeWidth={ARROW_STROKE_WIDTH} aria-hidden="true" />
    </a>
  );
};

export default ExternalLink;
