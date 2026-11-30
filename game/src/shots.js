// The screenshot scenes behind ?shot=day|dusk|night|dawn. Each one plays the real
// rules forward from a fresh vale for a fixed stretch of game time, steered by a
// simple autopilot — walk to the nearest thing worth gathering, gather it, build a
// campfire before dusk, and stand in its light once the wolves come — so every
// frame is what a short game really looks like, and the same seed always gives
// the same frame. Where a scene needs a structure the autopilot could not afford
// in time, the scene tops the satchel up through the ordinary craft action first.
import { DAY_LENGTH, DUSK_START, FIELD, NIGHT_START, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;

/** Steer toward the nearest node with anything left, and gather beside it. */
function autopilot(state, world) {
  const controls = { x: 0, y: 0, gather: false, craft: null, eat: false, refuel: false };
  const player = state.player;
  if (state.hunger < 35 && state.inventory.berry > 0) controls.eat = true;
  // Night: stand in the firelight (or the shelter) and let the pack circle.
  if (state.time >= NIGHT_START && state.fires.length > 0) {
    const fire = state.fires[0];
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 46) {
      controls.x = dx / d;
      controls.y = dy / d;
    }
    return controls;
  }
  // Dusk, with the makings of a fire: build it now, where we stand.
  if (state.time >= DUSK_START - 6 && state.fires.length === 0 && world.canAfford({ wood: 5, stone: 3 })) {
    controls.craft = 'campfire';
    return controls;
  }
  const node = world.nearestNode(player.x, player.y, 100000);
  if (node === null) return controls;
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 40) {
    controls.x = dx / d;
    controls.y = dy / d;
  } else {
    controls.gather = true;
  }
  return controls;
}

/** Advance the world `seconds` of game time under the autopilot. */
function playFor(world, seconds) {
  const state = world.state;
  let events = 0;
  for (let step = 0; step < seconds / SAMPLE; step += 1) {
    events |= world.step(SAMPLE, autopilot(state, world), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/** Advance until the vale's clock reaches `time` (same day), under the pilot. */
function playUntil(world, time) {
  const state = world.state;
  let guard = 0;
  while (state.time < time && guard < 20000) {
    world.step(SAMPLE, autopilot(state, world), false);
    guard += 1;
  }
}

/** Make sure a campfire stands, topping the satchel up and crafting for real. */
function ensureCampfire(world) {
  const state = world.state;
  if (state.fires.length > 0) return;
  state.inventory.wood = Math.max(state.inventory.wood, 5);
  state.inventory.stone = Math.max(state.inventory.stone, 3);
  world.step(SAMPLE, { x: 0, y: 0, gather: false, craft: 'campfire', eat: false, refuel: false }, false);
}

/** Make sure a shelter stands, the same way. */
function ensureShelter(world) {
  const state = world.state;
  if (state.shelter) return;
  state.inventory.wood = Math.max(state.inventory.wood, 8);
  world.step(SAMPLE, { x: 0, y: 0, gather: false, craft: 'shelter', eat: false, refuel: false }, false);
}

/**
 * Set `world` to the named scene (day, dusk, night or dawn; any other name is
 * day) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'dusk') {
    playUntil(world, DUSK_START + 3);
    ensureCampfire(world);
    // Walk back to the fire, so the frame shows the wanderer beside what they built.
    const fire = state.fires[0];
    let guard = 0;
    while (fire && Math.hypot(state.player.x - fire.x, state.player.y - fire.y) > 52 && guard < 3000) {
      const dx = fire.x - state.player.x;
      const dy = fire.y - state.player.y;
      const d = Math.hypot(dx, dy) || 1;
      world.step(SAMPLE, { x: dx / d, y: dy / d, gather: false, craft: null, eat: false, refuel: false }, false);
      guard += 1;
    }
    // Stand by the fire for the frame: no autopilot, which would wander off to gather.
    for (let index = 0; index < 30; index += 1) {
      world.step(SAMPLE, { x: 0, y: 0, gather: false, craft: null, eat: false, refuel: false }, false);
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'night') {
    playUntil(world, DUSK_START + 2);
    ensureCampfire(world);
    playUntil(world, NIGHT_START + 7);
    playFor(world, 3);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'dawn') {
    playUntil(world, DUSK_START + 2);
    ensureCampfire(world);
    ensureShelter(world);
    // Through the night and into the next morning's first light.
    let guard = 0;
    while (state.day < 2 && guard < 20000) {
      world.step(SAMPLE, autopilot(state, world), false);
      guard += 1;
    }
    playFor(world, 6);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'over') {
    // A hurried player: gather nothing, stand still, and let the night find them.
    let events = 0;
    let guard = 0;
    while (!(events & EVENT_OVER) && guard < 60000) {
      events |= world.step(SAMPLE, { x: 0, y: 0, gather: false, craft: null, eat: false, refuel: false }, false);
      guard += 1;
    }
    return { screen: SCREEN_OVER, best: state.score };
  }
  // Day: a morning's honest gathering, trees and berries and stone.
  playFor(world, 24);
  return { screen: SCREEN_PLAY, best: state.score };
}

// Keep the field import honest: the vale's bounds shape where the pilot walks.
export const SHOT_FIELD = FIELD;
