// The vote page: friends play the intro in different colors, then email Scott their favorite.

// FormSubmit turns each vote into an email from its own address, so friends don't need to use theirs
const SEND_URL = 'https://formsubmit.co/ajax/EMAIL_ADDRESS';

const FRAMES_PER_SECOND = 12;
const FIRST_FRAME = -5;
const LAST_FRAME = 96;
const SLOW_SPEED = 0.3;
const LONGEST_STEP = 60;

const STYLES = [
  { id: 'both', name: 'Curtain and light' },
  { id: 'curtain', name: 'Curtain only' },
  { id: 'shafts', name: 'Light only' },
];
const COLORS = [
  { id: 'midnight', name: 'Midnight blue', dot: '#2a4a94' },
  { id: 'purple', name: 'Purple', dot: '#5b35b0' },
  { id: 'teal', name: 'Teal', dot: '#14655f' },
  { id: 'wine', name: 'Wine', dot: '#8c2040' },
  { id: 'black', name: 'Warm black', dot: '#33210f' },
];
const LIGHTS = [
  { id: 'gold', name: 'Gold', dot: '#ffc468' },
  { id: 'white', name: 'Soft white', dot: '#f3ebdd' },
  { id: 'ice', name: 'Ice blue', dot: '#82c4ff' },
  { id: 'violet', name: 'Violet', dot: '#b888ff' },
  { id: 'rose', name: 'Rose', dot: '#ff88a0' },
  { id: 'mint', name: 'Mint', dot: '#70e8c8' },
];

const { lab } = window;
const picked = lab.backdrop;
const getElement = (id) => document.getElementById(id);
const getName = (list, id) => list.find((item) => item.id === id).name;

// ---------- Playing the scene ----------

let frame = FIRST_FRAME;
let speed = 1;
let isPlaying = false;
let timeBefore = 0;

function playNextFrame(now) {
  if (isPlaying) {
    // After a pause, such as another tab, go on from here instead of jumping ahead
    const passed = Math.min(LONGEST_STEP, now - timeBefore);
    frame = Math.min(LAST_FRAME, frame + (passed / 1000) * FRAMES_PER_SECOND * speed);
    isPlaying = frame < LAST_FRAME;
    lab.scene.seek(frame);
  }
  timeBefore = now;
  requestAnimationFrame(playNextFrame);
}

function replay() {
  frame = FIRST_FRAME;
  isPlaying = true;
}

// ---------- Choosing the colors ----------

function describePick() {
  const color = getName(COLORS, picked.color);
  const light = getName(LIGHTS, picked.light).toLowerCase();
  if (picked.name === 'curtain') {
    return `${color} curtain, no light`;
  }
  return `${color} ${picked.name === 'both' ? 'curtain' : 'wall'}, ${light} light`;
}

function showPicked() {
  for (const key of ['name', 'color', 'light']) {
    for (const button of document.querySelectorAll(`footer [data-${key}]`)) {
      button.setAttribute('aria-pressed', button.dataset[key] === picked[key]);
    }
  }
  for (const button of getElement('pairs').children) {
    const isPicked = button.dataset.color === picked.color && button.dataset.light === picked.light;
    button.setAttribute('aria-pressed', isPicked);
  }
  getElement('colors-label').textContent = picked.name === 'shafts' ? 'Wall' : 'Curtain';
  getElement('status').textContent = describePick();
}

function pick(change) {
  Object.assign(picked, change);
  showPicked();
  replay();
}

function addButtons(id, key, list) {
  for (const item of list) {
    const button = document.createElement('button');
    button.dataset[key] = item.id;
    button.textContent = item.name;
    button.setAttribute('aria-label', item.name);
    if (item.dot) {
      button.style.setProperty('--dot', item.dot);
    }
    getElement(id).append(button);
  }
}

function addPairs() {
  COLORS.forEach((color, row) => {
    LIGHTS.forEach((light, column) => {
      const button = document.createElement('button');
      button.dataset.color = color.id;
      button.dataset.light = light.id;
      const picture = document.createElement('i');
      picture.style.setProperty('--column', `${(column / (LIGHTS.length - 1)) * 100}%`);
      picture.style.setProperty('--row', `${(row / (COLORS.length - 1)) * 100}%`);
      button.append(picture, `${color.name}, ${light.name.toLowerCase()}`);
      getElement('pairs').append(button);
    });
  });
}

// ---------- Sending the pick ----------

// A link that opens this page with the same colors, so a vote can be replayed from the email
function getReplayLink() {
  const link = new URL(window.location.pathname, window.location.origin);
  link.search = new URLSearchParams({
    style: picked.name,
    curtain: picked.color,
    light: picked.light,
  });
  return link.href;
}

function readLink() {
  const wanted = new URLSearchParams(window.location.search);
  // Ignore anything in the link that isn't one of the choices
  const read = (key, list, fallback) =>
    list.some((item) => item.id === wanted.get(key)) ? wanted.get(key) : fallback;
  return {
    name: read('style', STYLES, 'both'),
    color: read('curtain', COLORS, 'midnight'),
    light: read('light', LIGHTS, 'ice'),
  };
}

async function sendPick(event) {
  event.preventDefault();
  const sendButton = getElement('send');
  const guest = getElement('name').value.trim() || 'Guest';
  const choice = describePick();
  getElement('problem').textContent = '';
  sendButton.disabled = true;
  sendButton.textContent = 'Sending';

  try {
    const response = await fetch(SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `${guest} picked: ${choice}`,
        _template: 'table',
        From: guest,
        Pick: choice,
        Note: getElement('note').value.trim() || 'None',
        Replay: getReplayLink(),
      }),
    });
    const answer = await response.json();
    // The service can answer normally and still refuse, so check what it says too
    if (!response.ok || String(answer.success) !== 'true') {
      throw new Error('The vote was not accepted');
    }
    getElement('send-dialog').close();
    getElement('status').textContent = `Sent: ${choice}. Thank you!`;
  } catch {
    // Keep the window open so nothing they typed is lost
    getElement('problem').textContent = "That didn't send. Please try again in a minute.";
  } finally {
    sendButton.disabled = false;
    sendButton.textContent = 'Send';
  }
}

// ---------- Starting the page ----------

addButtons('styles', 'name', STYLES);
addButtons('colors', 'color', COLORS);
addButtons('lights', 'light', LIGHTS);
addPairs();

document.querySelector('footer').addEventListener('click', (event) => {
  const { name, color, light } = event.target.closest('button')?.dataset ?? {};
  if (name) {
    pick({ name });
  } else if (color) {
    pick({ color });
  } else if (light) {
    // Picking a light color while the light is off turns it on
    pick({ light, name: picked.name === 'curtain' ? 'both' : picked.name });
  }
});

getElement('pairs').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) {
    getElement('pairs-dialog').close();
    pick({ name: 'both', color: button.dataset.color, light: button.dataset.light });
  }
});

getElement('play').addEventListener('click', replay);
getElement('slow').addEventListener('click', (event) => {
  speed = speed === 1 ? SLOW_SPEED : 1;
  event.currentTarget.setAttribute('aria-pressed', speed !== 1);
});
getElement('pairs-open').addEventListener('click', () => getElement('pairs-dialog').showModal());
getElement('pairs-close').addEventListener('click', () => getElement('pairs-dialog').close());
getElement('send-open').addEventListener('click', () => {
  getElement('pick').textContent = describePick();
  getElement('problem').textContent = '';
  getElement('send-dialog').showModal();
});
getElement('send-close').addEventListener('click', () => getElement('send-dialog').close());
getElement('form').addEventListener('submit', sendPick);

// Redraw a finished scene when the screen changes size
window.addEventListener('resize', () => {
  if (!isPlaying) {
    setTimeout(() => lab.scene.seek(frame), 50);
  }
});

try {
  await lab.scene.load();
  lab.state.name = 'stardust';
  lab.prepare();
  pick(readLink());
  requestAnimationFrame(playNextFrame);
} catch {
  getElement('status').textContent = 'The scene could not load. Please reload the page.';
}
