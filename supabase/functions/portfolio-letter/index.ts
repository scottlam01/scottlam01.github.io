// Takes a letter from the portfolio, saves it and sends an alert to Discord.
// It runs on Supabase, not on the site. DISCORD_WEBHOOK_URL is a secret there.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGINS = ['https://scottlam01.github.io', 'http://localhost:3000'];

// The most letters in one day, from one visitor and from everybody together
const MOST_FROM_ONE = 10;
const MOST_IN_ALL = 100;

// The longest texts it takes. The form has the same limits.
const LONGEST_LINE = 120;
const LONGEST_MESSAGE = 3000;
const LONGEST_SKILLS = 1000;

// A request can't be bigger than this many bytes. The longest letter needs about half of it.
const BIGGEST_REQUEST = 32 * 1024;

// Discord gets this many milliseconds to answer, and takes texts of these lengths
const DISCORD_WAIT = 5000;
const LONGEST_TITLE = 256;
const LONGEST_DESCRIPTION = 4096;
const LONGEST_FIELD = 1024;

// The gold line beside the alert
const GOLD = 0xe5b544;

const databaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const database = createClient(Deno.env.get('SUPABASE_URL') ?? '', databaseKey);

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') ?? '';
  const headers = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'content-type',
    Vary: 'Origin',
  };
  const answer = (status: number) => new Response(null, { status, headers });

  if (request.method === 'OPTIONS') {
    return answer(204);
  }
  if (request.method !== 'POST' || !ORIGINS.includes(origin)) {
    return answer(403);
  }

  const body = await readBody(request);
  if (typeof body !== 'object' || body === null) {
    return answer(400);
  }
  const fields = body as Record<string, unknown>;
  // A bot ticked the box that people can't see. Let it think that it worked.
  if (fields.isBot === true) {
    return answer(204);
  }
  const name = readText(fields.name, LONGEST_LINE);
  const contact = readText(fields.contact, LONGEST_LINE);
  const message = readText(fields.message, LONGEST_MESSAGE);
  const skills = Array.isArray(fields.skills)
    ? fields.skills.filter((skill) => typeof skill === 'string').join(', ')
    : '';
  if (!name || !contact || !message || skills.length > LONGEST_SKILLS) {
    return answer(400);
  }

  const senderHash = await hashSender(request);
  if (!senderHash) {
    return answer(403);
  }

  // The database counts the letters of the last day and saves this one in a single step, so many
  // letters at the same moment can't get past the limits. It is saved before the alert, so that no
  // letter is lost when Discord is down.
  const { data: result, error } = await database.rpc('save_portfolio_letter', {
    letter_name: name,
    letter_contact: contact,
    letter_message: message,
    letter_skills: skills,
    letter_sender: senderHash,
    most_from_one: MOST_FROM_ONE,
    most_in_all: MOST_IN_ALL,
  });
  if (error) {
    console.error('Could not save the letter.', error);
    return answer(500);
  }
  if (result === 'too-many') {
    return answer(429);
  }
  if (result === 'full') {
    return answer(503);
  }
  await sendAlert(name, contact, message, skills);
  return answer(204);
});

// Reads the letter, but stops when it is too big. Returns null for anything that is no JSON.
async function readBody(request: Request): Promise<unknown> {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  try {
    for await (const part of request.body ?? []) {
      size += part.length;
      if (size > BIGGEST_REQUEST) {
        return null;
      }
      text += decoder.decode(part, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  }
}

function readText(value: unknown, longest: number): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text !== '' && text.length <= longest ? text : null;
}

// Turns the visitor's address into a code. Nobody can turn it back without the secret key.
async function hashSender(request: Request): Promise<string | null> {
  // Cloudflare in front of Supabase sets this one itself, so visitors can't make it up
  const address = request.headers.get('cf-connecting-ip');
  if (!address) {
    return null;
  }
  const text = new TextEncoder().encode(`${databaseKey}${getNetwork(address)}`);
  const hash = await crypto.subtle.digest('SHA-256', text);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// One home gets endless new IPv6 addresses, but their first four groups stay the same
function getNetwork(address: string): string {
  if (!address.includes(':') || address.includes('.')) {
    return address;
  }
  // Two colons stand for groups of zeros that were left out
  const [start, end] = address.split('::').map((part) => (part ? part.split(':') : []));
  const zeros = end ? 8 - start.length - end.length : 0;
  const groups = [...start, ...Array.from({ length: zeros }, () => '0'), ...(end ?? [])];
  return groups.slice(0, 4).join(':');
}

// Shows brackets as they are. Discord would turn them into links that hide their address.
function makePlain(text: string, longest: number): string {
  return text.replace(/[\\[\]]/g, '\\$&').slice(0, longest);
}

async function sendAlert(name: string, contact: string, message: string, skills: string) {
  const fields = [{ name: 'Reach them at', value: makePlain(contact, LONGEST_FIELD) }];
  if (skills) {
    fields.push({ name: 'Skills', value: makePlain(skills, LONGEST_FIELD) });
  }
  try {
    const response = await fetch(Deno.env.get('DISCORD_WEBHOOK_URL') ?? '', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(DISCORD_WAIT),
      body: JSON.stringify({
        content: 'New letter from your portfolio',
        embeds: [
          {
            title: makePlain(name, LONGEST_TITLE),
            description: makePlain(message, LONGEST_DESCRIPTION),
            color: GOLD,
            fields,
          },
        ],
        // Nobody can ping people through the form
        allowed_mentions: { parse: [] },
      }),
    });
    if (!response.ok) {
      console.error('Discord did not take the alert.', response.status);
    }
  } catch (error) {
    // The whole error can have the secret address in it
    console.error('Could not reach Discord.', error instanceof Error ? error.name : 'unknown');
  }
}
