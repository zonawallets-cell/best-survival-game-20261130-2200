// Emberfall Vale — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between five screens:
// title, play, paused, game over and win.
//
// ?seed=N fixes the vale's layout. ?shot=day|dusk|night|dawn|over (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_CRAFT, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT,
  EVENT_OVER, EVENT_WIN, EVENT_WOLF,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_CRAFT_TORCH,
  ACTION_EAT, ACTION_PAUSE, ACTION_REFUEL, createInput,
} from './input.js';
import { sfx, unlockAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// Test and screenshot hooks: the live state, for the harness and the console.
window.__emberfall = { world, state: world.state };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  renderer.resize();
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000, world.daylight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  const input = createInput(canvas, (normalisedX, normalisedY) => {
    unlockAudio();
    const field = renderer.toField(normalisedX, normalisedY);
    // A click on a node walks to it and gathers; anywhere else just walks.
    const node = world.nearestNode(field.x, field.y, 60);
    world.state.moveTarget = field;
    if (node) world.state.gatherTarget = node;
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive five nights.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) sfx.win();
    announce(won
      ? `You survived the vale. Score ${world.state.score}. Best ${best}.`
      : `The vale claims you. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const controls = currentControls(actions);
    if (controls.craft || controls.eat || controls.refuel) {
      // One-shot actions apply on the next step, below.
      pendingActions = controls;
    }
  }

  let pendingActions = null;

  function currentControls(actions) {
    return {
      craft: actions & ACTION_CRAFT_FIRE ? 'campfire'
        : actions & ACTION_CRAFT_SHELTER ? 'shelter'
          : actions & ACTION_CRAFT_TORCH ? 'torch' : null,
      eat: Boolean(actions & ACTION_EAT),
      refuel: Boolean(actions & ACTION_REFUEL),
    };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, gather: false, craft: null, eat: false, refuel: false }, true);
      return;
    }
    const steer = input.steer();
    const oneShot = pendingActions || { craft: null, eat: false, refuel: false };
    pendingActions = null;
    const events = world.step(STEP, {
      x: steer.x, y: steer.y, gather: input.gathering(),
      craft: oneShot.craft, eat: oneShot.eat, refuel: oneShot.refuel,
    }, false);
    if (events & EVENT_GATHER) sfx.gather();
    if (events & EVENT_CRAFT) sfx.craft();
    if (events & EVENT_EAT) sfx.eat();
    if (events & EVENT_WOLF) sfx.wolf();
    if (events & EVENT_DAWN) {
      sfx.dawn();
      announce(`Dawn of day ${world.state.day}.`);
    }
    if (events & EVENT_HIT) {
      sfx.hit();
      announce(`A gloomhound bites! Health ${Math.ceil(world.state.health)}.`);
    }
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000, world.daylight());
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  announce('Emberfall Vale. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
