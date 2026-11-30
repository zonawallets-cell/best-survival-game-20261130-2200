// The game's rules and state, with no drawing and no browser in it: the wanderer,
// the vale's trees, rocks and berry bushes, the day-night cycle, hunger and health,
// campfires, shelter and torches, and the gloomhounds that hunt at night. step()
// advances one fixed step and returns what happened as bit flags, so the caller
// can react (and play sounds) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import {
  CRAFT, DAY_LENGTH, DUSK_START, FIELD, FIRE, NIGHT_START, NODES, PLAYER,
  TORCH, VITALS, WIN_DAY, WOLF,
} from './config.js';
import { randomInt } from './random.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_EAT = 4;
export const EVENT_HIT = 8;
export const EVENT_WOLF = 16;
export const EVENT_DAWN = 32;
export const EVENT_OVER = 64;
export const EVENT_WIN = 128;
export const EVENT_DAY = 256;

const WOLF_POOL = 8;
const FLOAT_POOL = 24;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A campfire's light (or the shelter's walls) keeps a wolf this far out. */
function wolfKeptOut(state, x, y) {
  for (const fire of state.fires) {
    if (fire.fuel > 0 && distance(x, y, fire.x, fire.y) < WOLF.fireKeepOut) return true;
  }
  if (state.shelter && distance(x, y, state.shelter.x, state.shelter.y) < 52) return true;
  if (state.torch.timeLeft > 0 && distance(x, y, state.player.x, state.player.y) < WOLF.torchKeepOut) return true;
  return false;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, radius: PLAYER.radius,
    faceX: 0, faceY: 1, moving: false, invulnerable: 0,
  };
  const nodes = [];
  const wolves = [];
  for (let index = 0; index < WOLF_POOL; index += 1) {
    wolves.push({ active: false, x: 0, y: 0, attackTimer: 0, state: 'chase', phase: random() * Math.PI * 2 });
  }
  const floats = [];
  for (let index = 0; index < FLOAT_POOL; index += 1) {
    floats.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });
  }
  const state = {
    player,
    nodes,
    wolves,
    floats,
    fires: [],
    shelter: null,
    torch: { timeLeft: 0 },
    inventory: { wood: 0, stone: 0, berry: 0 },
    health: VITALS.maxHealth,
    hunger: VITALS.maxHunger,
    day: 1,
    time: 8,
    score: 0,
    gathered: 0,
    crafted: 0,
    wolvesRepelled: 0,
    weather: 'clear',
    gatherTarget: null,
    gatherProgress: 0,
    moveTarget: null,
    elapsed: 0,
    nightSpawned: 0,
    rainSeed: 0,
  };

  function scatterNodes() {
    const placed = [];
    const kinds = [];
    for (let index = 0; index < NODES.trees; index += 1) kinds.push(KIND_TREE);
    for (let index = 0; index < NODES.rocks; index += 1) kinds.push(KIND_ROCK);
    for (let index = 0; index < NODES.bushes; index += 1) kinds.push(KIND_BUSH);
    for (const kind of kinds) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = 70 + random() * (FIELD.width - 140);
        y = 110 + random() * (FIELD.height - 200);
        tries += 1;
      } while (tries < 40 && placed.some((p) => distance(x, y, p.x, p.y) < 74 || distance(x, y, FIELD.width / 2, FIELD.height / 2) < 110));
      placed.push({ x, y });
      nodes.push({
        kind, x, y,
        amount: NODES.nodeYield,
        maxAmount: NODES.nodeYield,
        sway: random() * Math.PI * 2,
      });
    }
    // One still pond in the vale's north-west corner, for the eye to rest on.
    state.pond = { x: 190, y: 150, rx: 110, ry: 52 };
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.faceX = 0;
    player.faceY = 1;
    player.moving = false;
    player.invulnerable = 0;
    nodes.length = 0;
    scatterNodes();
    for (const wolf of wolves) wolf.active = false;
    for (const float of floats) float.active = false;
    state.fires = [];
    state.shelter = null;
    state.torch.timeLeft = 0;
    state.inventory.wood = 0;
    state.inventory.stone = 0;
    state.inventory.berry = 0;
    state.health = VITALS.maxHealth;
    state.hunger = VITALS.maxHunger;
    state.day = 1;
    state.time = 8;
    state.score = 0;
    state.gathered = 0;
    state.crafted = 0;
    state.wolvesRepelled = 0;
    state.weather = random() < 0.3 ? 'rain' : 'clear';
    state.gatherTarget = null;
    state.gatherProgress = 0;
    state.moveTarget = null;
    state.elapsed = 0;
    state.nightSpawned = 0;
    state.rainSeed = random() * 1000;
  }

  function freeFloat() {
    for (const float of floats) if (!float.active) return float;
    return floats[0];
  }

  function addFloat(x, y, text, color) {
    const float = freeFloat();
    float.active = true;
    float.x = x;
    float.y = y;
    float.text = text;
    float.life = 1.4;
    float.color = color;
  }

  /** 1 in full daylight, 0 in deep night; the renderer reads it for the sky. */
  function daylight() {
    const t = state.time;
    if (t < DUSK_START) return 1;
    if (t < NIGHT_START) return 1 - ((t - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.85;
    if (t < DAY_LENGTH - 4) return 0.15;
    return 0.15 + ((t - (DAY_LENGTH - 4)) / 4) * 0.85;
  }

  function isNight() {
    return state.time >= NIGHT_START;
  }

  function nearestNode(x, y, maxRange) {
    let best = null;
    let bestDistance = maxRange;
    for (const node of nodes) {
      if (node.amount <= 0) continue;
      const d = distance(x, y, node.x, node.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = node;
      }
    }
    return best;
  }

  function canAfford(recipe) {
    return state.inventory.wood >= recipe.wood && state.inventory.stone >= recipe.stone;
  }

  function pay(recipe) {
    state.inventory.wood -= recipe.wood;
    state.inventory.stone -= recipe.stone;
  }

  function craft(kind) {
    const recipe = CRAFT[kind];
    if (!recipe || !canAfford(recipe)) return false;
    if (kind === 'campfire') {
      pay(recipe);
      const angle = Math.atan2(player.faceY, player.faceX);
      state.fires.push({
        x: player.x + Math.cos(angle) * 34,
        y: player.y + Math.sin(angle) * 34,
        fuel: FIRE.fuelMax,
        flicker: random() * Math.PI * 2,
      });
    } else if (kind === 'shelter') {
      if (state.shelter) return false;
      pay(recipe);
      state.shelter = { x: player.x, y: player.y - 6 };
    } else if (kind === 'torch') {
      if (state.torch.timeLeft > 0) return false;
      pay(recipe);
      state.torch.timeLeft = TORCH.duration;
    } else return false;
    state.crafted += 1;
    state.score += 15;
    addFloat(player.x, player.y - 26, `${recipe.label} built!`, '#ffd23e');
    return true;
  }

  function eatBerry() {
    if (state.inventory.berry <= 0) return false;
    if (state.hunger >= VITALS.maxHunger && state.health >= VITALS.maxHealth) return false;
    state.inventory.berry -= 1;
    state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.berryHunger);
    state.health = Math.min(VITALS.maxHealth, state.health + VITALS.berryHeal);
    addFloat(player.x, player.y - 26, '+berry', '#ff8a7a');
    return true;
  }

  function refuelFire() {
    if (state.inventory.wood <= 0) return false;
    for (const fire of state.fires) {
      if (fire.fuel > 0 && distance(player.x, player.y, fire.x, fire.y) < 70) {
        state.inventory.wood -= 1;
        fire.fuel = Math.min(FIRE.fuelMax, fire.fuel + FIRE.refuelWood);
        addFloat(fire.x, fire.y - 24, '+fuel', '#ffb347');
        return true;
      }
    }
    return false;
  }

  function spawnWolf() {
    for (const wolf of wolves) {
      if (wolf.active) continue;
      const edge = randomInt(random, 0, 3);
      wolf.x = edge === 0 ? -20 : edge === 1 ? FIELD.width + 20 : random() * FIELD.width;
      wolf.y = edge === 2 ? -20 : edge === 3 ? FIELD.height + 20 : random() * FIELD.height;
      wolf.active = true;
      wolf.attackTimer = 0;
      wolf.state = 'chase';
      wolf.phase = random() * Math.PI * 2;
      return true;
    }
    return false;
  }

  function stepWolves(dt, events) {
    const night = isNight();
    for (const wolf of wolves) {
      if (!wolf.active) continue;
      if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
      wolf.phase += dt * 2;
      if (!night) {
        // Dawn breaks the hunt: the pack melts back into the treeline.
        wolf.state = 'flee';
        const dx = wolf.x - FIELD.width / 2;
        const dy = wolf.y - FIELD.height / 2;
        const length = Math.hypot(dx, dy) || 1;
        wolf.x += (dx / length) * WOLF.speed * 1.4 * dt;
        wolf.y += (dy / length) * WOLF.speed * 1.4 * dt;
        if (wolf.x < -40 || wolf.x > FIELD.width + 40 || wolf.y < -40 || wolf.y > FIELD.height + 40) {
          wolf.active = false;
          state.wolvesRepelled += 1;
          state.score += 10;
        }
        continue;
      }
      const d = distance(wolf.x, wolf.y, player.x, player.y);
      const keptOut = wolfKeptOut(state, wolf.x, wolf.y);
      if (keptOut) {
        // Circle the light, snapping at the edge of it.
        wolf.state = 'circle';
        const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x) + dt * 0.9;
        const radius = state.torch.timeLeft > 0 && d < WOLF.torchKeepOut + 40
          ? WOLF.torchKeepOut + 26
          : WOLF.fireKeepOut + 8;
        const targetX = player.x + Math.cos(angle) * radius;
        const targetY = player.y + Math.sin(angle) * radius;
        wolf.x += (targetX - wolf.x) * Math.min(1, dt * 2.2);
        wolf.y += (targetY - wolf.y) * Math.min(1, dt * 2.2);
      } else {
        wolf.state = 'chase';
        const dx = player.x - wolf.x;
        const dy = player.y - wolf.y;
        const length = Math.hypot(dx, dy) || 1;
        wolf.x += (dx / length) * WOLF.speed * dt;
        wolf.y += (dy / length) * WOLF.speed * dt;
        if (d < WOLF.attackRange && wolf.attackTimer <= 0 && player.invulnerable <= 0) {
          wolf.attackTimer = WOLF.attackCooldown;
          state.health -= WOLF.damage;
          player.invulnerable = PLAYER.invulnerable;
          const knockX = (player.x - wolf.x) / length;
          const knockY = (player.y - wolf.y) / length;
          player.x = Math.min(FIELD.width - 16, Math.max(16, player.x + knockX * 26));
          player.y = Math.min(FIELD.height - 16, Math.max(16, player.y + knockY * 26));
          addFloat(player.x, player.y - 26, `-${WOLF.damage}`, '#ff5340');
          events |= EVENT_HIT;
          if (state.health <= 0) {
            state.health = 0;
            events |= EVENT_OVER;
          }
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `controls` carries the steering {x, y}, whether the gather
   * key is held, and one-shot flags (craft kind, eat, refuel). `harmless` runs
   * the vale as a backdrop: nothing can hurt the player and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = 0;
      state.weather = random() < 0.3 ? 'rain' : 'clear';
      state.rainSeed = random() * 1000;
      for (const node of nodes) node.amount = node.maxAmount;
      events |= EVENT_DAWN;
      if (state.day >= WIN_DAY && !harmless) events |= EVENT_WIN;
    }

    // The night's pack arrives in waves: two at nightfall, then one more.
    if (isNight() && !harmless) {
      const wanted = Math.min(2 + state.day, 6);
      if (state.nightSpawned < wanted && state.elapsed % 1 < dt) {
        if (spawnWolf()) {
          state.nightSpawned += 1;
          events |= EVENT_WOLF;
        }
      }
    }

    // Steering: keys win over a click target; reaching the target clears it.
    let moveX = controls.x;
    let moveY = controls.y;
    if ((moveX === 0 && moveY === 0) && state.moveTarget) {
      const dx = state.moveTarget.x - player.x;
      const dy = state.moveTarget.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) state.moveTarget = null;
      else {
        moveX = dx / d;
        moveY = dy / d;
      }
    }
    if (moveX !== 0 || moveY !== 0) {
      player.faceX = moveX;
      player.faceY = moveY;
      player.moving = true;
      player.x = Math.min(FIELD.width - 16, Math.max(16, player.x + moveX * PLAYER.speed * dt));
      player.y = Math.min(FIELD.height - 16, Math.max(16, player.y + moveY * PLAYER.speed * dt));
      // Soft push-out from trunks and boulders, so the vale feels solid.
      for (const node of nodes) {
        if (node.kind === KIND_BUSH) continue;
        const d = distance(player.x, player.y, node.x, node.y);
        const min = player.radius + 12;
        if (d < min && d > 0.01) {
          player.x += ((player.x - node.x) / d) * (min - d);
          player.y += ((player.y - node.y) / d) * (min - d);
        }
      }
      state.moveTarget = null;
    } else {
      player.moving = false;
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Gathering: hold E (or click a node) beside it and the work fills up.
    let target = state.gatherTarget;
    if (!target || target.amount <= 0) {
      target = nearestNode(player.x, player.y, PLAYER.gatherRange);
      state.gatherTarget = target;
    }
    if (controls.gather && target) {
      state.gatherProgress += dt;
      if (state.gatherProgress >= PLAYER.gatherTime) {
        state.gatherProgress = 0;
        target.amount -= 1;
        const kind = target.kind;
        if (kind === KIND_TREE) state.inventory.wood += 1;
        else if (kind === KIND_ROCK) state.inventory.stone += 1;
        else state.inventory.berry += 1;
        state.gathered += 1;
        if (!harmless) state.score += 2;
        addFloat(
          target.x, target.y - 30,
          kind === KIND_TREE ? '+1 wood' : kind === KIND_ROCK ? '+1 stone' : '+1 berry',
          kind === KIND_TREE ? '#c9a86a' : kind === KIND_ROCK ? '#d8d8de' : '#ff8a7a',
        );
        events |= EVENT_GATHER;
      }
    } else {
      state.gatherProgress = 0;
    }

    if (controls.craft && !harmless && craft(controls.craft)) events |= EVENT_CRAFT;
    if (controls.eat && !harmless && eatBerry()) events |= EVENT_EAT;
    if (controls.refuel && !harmless && refuelFire()) events |= EVENT_CRAFT;

    // Hunger drains faster in the dark; an empty belly eats health.
    const drain = isNight() ? VITALS.hungerDrainNight : VITALS.hungerDrainDay;
    state.hunger = Math.max(0, state.hunger - drain * dt);
    if (state.hunger <= 0 && !harmless) {
      state.health -= VITALS.starveDamage * dt;
      if (state.health <= 0) {
        state.health = 0;
        events |= EVENT_OVER;
      }
    }

    for (const fire of state.fires) {
      if (fire.fuel > 0) {
        fire.fuel = Math.max(0, fire.fuel - FIRE.fuelDrain * dt);
        fire.flicker += dt * 9;
      }
    }
    if (state.torch.timeLeft > 0) state.torch.timeLeft = Math.max(0, state.torch.timeLeft - dt);

    if (!harmless) events = stepWolves(dt, events);

    for (const float of floats) {
      if (!float.active) continue;
      float.life -= dt;
      float.y -= 22 * dt;
      if (float.life <= 0) float.active = false;
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    craft,
    eatBerry,
    refuelFire,
    daylight,
    isNight,
    nearestNode,
    canAfford,
  };
}
