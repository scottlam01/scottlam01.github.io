// The function on Supabase that saves a letter and tells Scott about it. Its code is in
// supabase/functions/portfolio-letter.
const LETTER_URL = 'https://latfqlksupjhevdppjab.supabase.co/functions/v1/portfolio-letter';

// One browser can send this many letters in a day, with this many milliseconds between two
const MOST_LETTERS = 10;
const DAY = 24 * 60 * 60 * 1000;
const WAIT = 10 * 1000;

// Where the browser remembers when it sent its last letters
const TIMES_KEY = 'letter-times';

// Give up after this many milliseconds without an answer
const LONGEST_WAIT = 15 * 1000;

/** What a visitor fills in. */
export interface Letter {
  name: string;
  /** An email address, a phone number or a link, whatever the visitor likes best. */
  contact: string;
  message: string;
  skills: string[];
  /** Only true when a bot ticked the box that people can't see. */
  isBot: boolean;
}

/** How sending went. */
export type SendResult = 'sent' | 'too-soon' | 'too-many' | 'full' | 'failed';

/** Sends a letter to Scott. It never throws, so the form can always say how it went. */
export async function sendLetter(letter: Letter): Promise<SendResult> {
  const times = readTimes();
  if (times.length >= MOST_LETTERS) {
    return 'too-many';
  }
  if (times.length > 0 && Date.now() - times[times.length - 1] < WAIT) {
    return 'too-soon';
  }

  try {
    const response = await fetch(LETTER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(LONGEST_WAIT),
      body: JSON.stringify(letter),
    });
    // The function counts the letters too, because a browser can forget
    if (response.status === 429) {
      return 'too-many';
    }
    if (response.status === 503) {
      return 'full';
    }
    if (!response.ok) {
      return 'failed';
    }
  } catch {
    return 'failed';
  }
  saveTimes([...times, Date.now()]);
  return 'sent';
}

/** When this browser sent its letters of the last day, oldest first. */
function readTimes(): number[] {
  try {
    const times: unknown = JSON.parse(localStorage.getItem(TIMES_KEY) ?? '[]');
    if (!Array.isArray(times)) {
      return [];
    }
    return times.filter((time) => typeof time === 'number' && Date.now() - time < DAY);
  } catch {
    // Some browsers block the storage. The function on Supabase still has its own limits.
    return [];
  }
}

function saveTimes(times: number[]) {
  try {
    localStorage.setItem(TIMES_KEY, JSON.stringify(times));
  } catch {
    // Without storage there is nothing to remember
  }
}
