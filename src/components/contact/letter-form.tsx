'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, SubmitEvent } from 'react';
import { X } from 'lucide-react';
import type { SendResult } from '../../contact/send-letter';
import { sendLetter } from '../../contact/send-letter';
import { writeLetter } from '../../contact/write-letter';
import type { SkillFlight } from '../../flight/create-skill-flight';
import { createSkillFlight } from '../../flight/create-skill-flight';
import { scrollPage } from '../../scroll/smooth-scroll';
import { usePickedSkills } from './picked-skills';
import { SIZE_TIME, useBubbleSize } from './use-bubble-size';

const LABEL_CLASS = 'mb-1.5 block text-sm text-ink-bright';
const INPUT_CLASS =
  'block w-full rounded-[10px] border border-ink-faint bg-black/45 px-3.5 py-2.5 leading-normal ' +
  'transition-colors hover:border-ink-soft aria-invalid:border-danger';
// It grows with the text, and the last line stays free for the button
const MESSAGE_CLASS = 'field-sizing-content min-h-48 resize-y pb-14';
const MESSAGE_BUTTON_CLASS =
  'absolute bottom-1 left-1 inline-flex min-h-11 cursor-pointer items-center rounded-[8px] ' +
  'px-2.5 text-gold transition-colors hover:text-gold-200';
const PICKED_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border ' +
  'border-gold bg-gold-900 px-3 text-gold-200 transition-colors hover:bg-gold-700';

// The longest texts that the form takes
const LONGEST_LINE = 120;
const LONGEST_MESSAGE = 3000;

// What the visitor reads when a letter didn't go out. What they wrote stays in the form.
const PROBLEMS: Record<Exclude<SendResult, 'sent'>, string> = {
  'too-soon': 'You just sent a message. Please wait a few seconds before the next one.',
  'too-many': 'That was the last message for today. You can still reach me on LinkedIn.',
  full: 'The form can’t take more messages today. Please write to me on LinkedIn.',
  failed: 'Your message didn’t go out. Try again, or write to me on LinkedIn.',
};

// Every field that must be filled in, and what to say when it is empty
const EMPTY_ERRORS = {
  name: 'Please add your name.',
  contact: 'Please add a way for me to reach you.',
  message: 'Please write a few words.',
};

// What the line under the sent message says
const DELIVERY = { sending: 'Sending…', sent: 'Sent', refused: 'Not sent' };

// The bubble shakes when the letter didn't go out. The words stay this many milliseconds before
// the form opens again.
const SHAKE = [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }));
const SHAKE_TIME = 340;
const REFUSED_TIME = 750;

// The form stays this many CSS pixels above the window's lower edge
const ROOM_BELOW = 32;

type FieldName = keyof typeof EMPTY_ERRORS;
type Status = SendResult | 'writing' | 'sending' | 'refused';

/** Who sent the letter. */
export interface Sender {
  name: string;
  /** Where to answer. */
  contact: string;
}

export interface LetterFormProps {
  /** Whether Scott has answered the letter. */
  isAnswered: boolean;
  onSent: (sender: Sender) => void;
  /** The visitor wants to write another letter. */
  onAgain: () => void;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * The visitor's bubble with a letter to Scott. The letter writes itself from the picked skills,
 * and every word can be changed. While it is on its way, the form is a sent message like in a chat.
 */
export function LetterForm({ isAnswered, onSent, onAgain }: LetterFormProps): ReactNode {
  const { picked, toggle, clear } = usePickedSkills();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  // Null until the visitor changes the message. After that, picking skills leaves it alone.
  const [ownMessage, setOwnMessage] = useState<string | null>(null);
  const [emptyFields, setEmptyFields] = useState<FieldName[]>([]);
  const [status, setStatus] = useState<Status>('writing');
  // The words in the sent bubble. Picking other skills must not change them.
  const [sentMessage, setSentMessage] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const skillLayerRef = useRef<HTMLDivElement>(null);
  const skillFlightRef = useRef<SkillFlight | null>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const isStartingAgainRef = useRef(false);
  const isOpen = status !== 'sending' && status !== 'refused' && status !== 'sent';
  const message = ownMessage ?? writeLetter(picked);
  const problem = isOpen && status !== 'writing' ? PROBLEMS[status] : null;

  const { roomRef, bubbleRef, changeSize } = useBubbleSize(isOpen);

  // The form is out of sight while the letter is on its way, so the focus goes on to the sent
  // words. It comes back to the button after a problem, and to the first field for another message.
  useEffect(() => {
    if (status === 'sending') {
      sentRef.current?.focus({ preventScroll: true });
    } else if (status === 'refused') {
      bubbleRef.current?.animate(SHAKE, { duration: SHAKE_TIME, easing: 'ease-out' });
    } else if (status !== 'sent' && status !== 'writing') {
      // Don't pull visitors back who went on to another part of the page
      const room = roomRef.current?.getBoundingClientRect();
      if (!room || room.top > window.innerHeight || room.bottom < 0) {
        return;
      }
      const button = formRef.current?.querySelector<HTMLElement>('[type="submit"]');
      button?.focus({ preventScroll: true });
      // Once the form has its full size again, show the button and the reason beside it
      const timer = window.setTimeout(() => {
        const bottom = formRef.current?.getBoundingClientRect().bottom ?? 0;
        const hidden = bottom + ROOM_BELOW - window.innerHeight;
        if (hidden > 0) {
          scrollPage(window.scrollY + hidden, 'smooth');
        }
      }, SIZE_TIME);
      return () => {
        clearTimeout(timer);
      };
    } else if (isStartingAgainRef.current) {
      isStartingAgainRef.current = false;
      formRef.current?.querySelector<HTMLElement>('[name="name"]')?.focus();
    }
  }, [status, roomRef, bubbleRef]);

  // The picked skills fly here from their buttons
  useEffect(() => {
    if (!skillLayerRef.current) {
      return;
    }
    const flight = createSkillFlight(skillLayerRef.current);
    skillFlightRef.current = flight;
    return () => {
      skillFlightRef.current = null;
      flight.destroy();
    };
  }, []);
  useLayoutEffect(() => {
    skillFlightRef.current?.update();
  }, [picked]);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOpen) {
      return;
    }
    const values = { name: name.trim(), contact: contact.trim(), message: message.trim() };
    const fields: FieldName[] = ['name', 'contact', 'message'];
    const empty = fields.filter((field) => values[field] === '');
    setEmptyFields(empty);
    if (empty.length > 0) {
      setStatus('writing');
      formRef.current?.querySelector<HTMLElement>(`[name="${empty[0]}"]`)?.focus();
      return;
    }
    const isBot = new FormData(event.currentTarget).has('botcheck');
    // The form turns into a sent message right away, so nobody waits in front of a button
    changeSize();
    setSentMessage(values.message);
    setStatus('sending');
    const [result] = await Promise.all([
      sendLetter({ ...values, skills: picked, isBot }),
      wait(SIZE_TIME),
    ]);
    if (result === 'sent') {
      setStatus(result);
      // From here on, picked skills are for the next letter
      clear();
      onSent({ name: values.name, contact: values.contact });
      return;
    }
    setStatus('refused');
    await wait(REFUSED_TIME);
    changeSize();
    setStatus(result);
  };

  const handleAgain = () => {
    isStartingAgainRef.current = true;
    changeSize();
    setOwnMessage(null);
    onAgain();
    setStatus('writing');
  };

  // The button is about to disappear, so move the focus to the skill beside it, or to the form
  const handleRemove = (skill: string, button: HTMLButtonElement) => {
    const item = button.parentElement;
    const neighbor = item?.nextElementSibling ?? item?.previousElementSibling;
    const target = neighbor?.querySelector('button') ?? formRef.current;
    target?.focus({ preventScroll: true });
    toggle(skill);
  };

  // An error goes away as soon as the visitor types in that field
  const forgetError = (field: FieldName) => {
    setEmptyFields((fields) => fields.filter((one) => one !== field));
  };

  // Empties the message with one tap, and brings the written one back
  const changeMessage = (text: string | null) => {
    setOwnMessage(text);
    forgetError('message');
    messageRef.current?.focus();
  };

  // What a field and its error need, so that screen readers read them together
  const getErrorProps = (field: FieldName) => ({
    'aria-invalid': emptyFields.includes(field),
    'aria-describedby': emptyFields.includes(field) ? `letter-${field}-error` : undefined,
  });
  const showError = (field: FieldName) =>
    emptyFields.includes(field) && (
      <p id={`letter-${field}-error`} className="mt-1.5 text-sm text-danger">
        {EMPTY_ERRORS[field]}
      </p>
    );

  const form = (
    <form
      ref={formRef}
      hidden={!isOpen}
      aria-label="Your message to Scott"
      noValidate
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      tabIndex={-1}
      className="letter-words grid gap-5 outline-none"
    >
      <div ref={skillLayerRef} inert className="skill-flight" />
      {picked.length > 0 && (
        <div>
          <p className={LABEL_CLASS}>Skills you picked</p>
          <ul className="flex flex-wrap gap-2">
            {picked.map((skill) => (
              <li key={skill} data-landing-skill={skill} className="landing-skill">
                <button
                  type="button"
                  aria-label={`Remove ${skill}`}
                  onClick={(event) => {
                    handleRemove(skill, event.currentTarget);
                  }}
                  className={PICKED_CLASS}
                >
                  {skill}
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="letter-name" className={LABEL_CLASS}>
            Your name
          </label>
          <input
            id="letter-name"
            name="name"
            autoComplete="name"
            maxLength={LONGEST_LINE}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              forgetError('name');
            }}
            className={INPUT_CLASS}
            {...getErrorProps('name')}
          />
          {showError('name')}
        </div>
        <div>
          <label htmlFor="letter-contact" className={LABEL_CLASS}>
            Email or phone
          </label>
          <input
            id="letter-contact"
            name="contact"
            autoComplete="email"
            maxLength={LONGEST_LINE}
            value={contact}
            onChange={(event) => {
              setContact(event.target.value);
              forgetError('contact');
            }}
            className={INPUT_CLASS}
            {...getErrorProps('contact')}
          />
          {showError('contact')}
        </div>
      </div>

      <div>
        <label htmlFor="letter-message" className={LABEL_CLASS}>
          Message
        </label>
        <div className="relative">
          <textarea
            ref={messageRef}
            id="letter-message"
            name="message"
            rows={5}
            maxLength={LONGEST_MESSAGE}
            value={message}
            onChange={(event) => {
              setOwnMessage(event.target.value);
              forgetError('message');
            }}
            className={`${INPUT_CLASS} ${MESSAGE_CLASS}`}
            {...getErrorProps('message')}
          />
          {ownMessage === null && (
            <button
              type="button"
              onClick={() => {
                changeMessage('');
              }}
              className={MESSAGE_BUTTON_CLASS}
            >
              Clear and write my own
            </button>
          )}
          {ownMessage === '' && (
            <button
              type="button"
              onClick={() => {
                changeMessage(null);
              }}
              className={MESSAGE_BUTTON_CLASS}
            >
              Bring the message back
            </button>
          )}
        </div>
        {showError('message')}
      </div>

      {/* People never see this box, so only a bot ticks it */}
      <input type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" className="hidden" />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="submit"
          aria-describedby={problem ? 'letter-problem' : undefined}
          className="gold-button"
        >
          {status === 'failed' ? 'Try again' : 'Send message'}
        </button>
        <p
          id="letter-problem"
          role="status"
          className="max-w-[40ch] text-sm leading-normal text-danger"
        >
          {problem}
        </p>
      </div>
    </form>
  );

  return (
    <div ref={roomRef} className="letter-room">
      <div
        ref={bubbleRef}
        className={`bubble bubble-turned ${isOpen ? '' : 'ml-auto w-fit max-w-[88%] min-w-44'}`}
      >
        <p className="bubble-tag">You</p>
        {form}
        {!isOpen && (
          <div ref={sentRef} tabIndex={-1} className="sent-words">
            {sentMessage}
          </div>
        )}
      </div>
      {!isOpen && (
        <div className="flex min-h-11 items-center justify-end gap-5 pr-2 text-sm">
          {isAnswered && (
            <button
              type="button"
              onClick={handleAgain}
              className="text-link min-h-11 cursor-pointer"
            >
              Write another message
            </button>
          )}
          <p role="status" className={status === 'refused' ? 'text-danger' : 'text-ink-bright'}>
            {DELIVERY[status]}
          </p>
        </div>
      )}
    </div>
  );
}
