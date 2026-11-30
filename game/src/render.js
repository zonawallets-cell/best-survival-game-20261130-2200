// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Canvas shapes and
// gradients paint the whole vale — grass, pond, trees, rocks, berry bushes, the
// wanderer, the gloomhounds, campfire glow and shelter — then a lighting pass
// darkens the world at night and punches holes of warm light around every fire,
// and the HUD paints health, hunger, the day clock and the inventory in the same
// wood-and-parchment art as the world.
import {
  CRAFT, DAY_LENGTH, DUSK_START, FIELD, FIRE, FONT, NIGHT_START, PALETTE,
  TORCH, VITALS, WIN_DAY,
} from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const BAR = { width: 220, height: 18 };
const SLOT = 52;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightContext = light.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    light.width = width;
    light.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function roundRect(x, y, width, height, radius, fill, stroke) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  // ---- the vale itself -------------------------------------------------

  function drawGround(state) {
    const ground = context.createLinearGradient(0, 0, 0, FIELD.height);
    ground.addColorStop(0, PALETTE.grassLight);
    ground.addColorStop(0.5, PALETTE.grass);
    ground.addColorStop(1, PALETTE.grassDark);
    context.fillStyle = ground;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Grass tufts, placed by a fixed hash of their index so they never move.
    context.strokeStyle = 'rgba(38, 84, 32, 0.55)';
    context.lineWidth = 2;
    for (let index = 0; index < 90; index += 1) {
      const x = (index * 173 + 41) % FIELD.width;
      const y = 60 + ((index * 269 + 83) % (FIELD.height - 90));
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 3, y - 7);
      context.moveTo(x + 3, y);
      context.lineTo(x + 5, y - 8);
      context.stroke();
    }
    // The pond, north-west.
    const pond = state.pond;
    context.fillStyle = PALETTE.pondDeep;
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(pond.x - 8, pond.y - 6, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(pond.x - 10, pond.y - 4, 46, 12, -0.2, 0.3, 2.2);
    context.stroke();
  }

  function drawNodes(state) {
    // Draw far-to-near so nearer things overlap farther ones.
    const nodes = [...state.nodes].sort((a, b) => a.y - b.y);
    for (const node of nodes) {
      if (node.kind === KIND_TREE) drawTree(node);
      else if (node.kind === KIND_ROCK) drawRock(node);
      else drawBush(node);
    }
  }

  function drawTree(node) {
    const sway = Math.sin(node.sway + node.amount * 0.6) * 2;
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(node.x - 4, node.y - 6, 8, 22);
    if (node.amount <= 0) {
      // A stump, waiting for tomorrow's regrowth.
      context.fillStyle = '#7d5a38';
      context.beginPath();
      context.ellipse(node.x, node.y + 14, 10, 5, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    circle(node.x + sway, node.y - 26, 24, PALETTE.treeLeaf);
    circle(node.x - 14 + sway, node.y - 14, 17, PALETTE.treeLeafLight);
    circle(node.x + 14 + sway, node.y - 14, 17, PALETTE.treeLeaf);
    circle(node.x + sway, node.y - 36, 15, PALETTE.treeLeafLight);
  }

  function drawRock(node) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(node.x - 20, node.y + 8);
    context.lineTo(node.x - 12, node.y - 14);
    context.lineTo(node.x + 8, node.y - 18);
    context.lineTo(node.x + 20, node.y + 8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(node.x - 14, node.y + 6);
    context.lineTo(node.x - 8, node.y - 10);
    context.lineTo(node.x + 6, node.y - 13);
    context.lineTo(node.x + 14, node.y + 6);
    context.closePath();
    context.fill();
    if (node.amount <= 0) {
      context.fillStyle = 'rgba(0, 0, 0, 0.25)';
      context.fillRect(node.x - 18, node.y - 4, 36, 12);
    }
  }

  function drawBush(node) {
    circle(node.x, node.y - 6, 20, PALETTE.bush);
    circle(node.x - 13, node.y + 2, 13, '#356b31');
    circle(node.x + 13, node.y + 2, 13, '#356b31');
    if (node.amount > 0) {
      circle(node.x - 8, node.y - 12, 4, PALETTE.berry);
      circle(node.x + 7, node.y - 8, 4, PALETTE.berry);
      circle(node.x + 1, node.y - 16, 4, PALETTE.berry);
      if (node.amount >= 3) circle(node.x - 1, node.y - 2, 4, PALETTE.berry);
    }
  }

  function drawShelter(shelter) {
    context.fillStyle = PALETTE.shelterDark;
    context.beginPath();
    context.moveTo(shelter.x - 34, shelter.y + 16);
    context.lineTo(shelter.x, shelter.y - 30);
    context.lineTo(shelter.x + 34, shelter.y + 16);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shelter;
    context.beginPath();
    context.moveTo(shelter.x - 26, shelter.y + 16);
    context.lineTo(shelter.x, shelter.y - 22);
    context.lineTo(shelter.x + 26, shelter.y + 16);
    context.closePath();
    context.fill();
    context.fillStyle = '#241a10';
    context.beginPath();
    context.moveTo(shelter.x - 10, shelter.y + 16);
    context.lineTo(shelter.x, shelter.y - 6);
    context.lineTo(shelter.x + 10, shelter.y + 16);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.treeTrunk;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(shelter.x - 34, shelter.y + 16);
    context.lineTo(shelter.x + 34, shelter.y + 16);
    context.stroke();
  }

  function drawFire(fire, time) {
    const flicker = 1 + Math.sin(fire.flicker) * 0.12;
    // Stone ring.
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      circle(fire.x + Math.cos(angle) * 20, fire.y + Math.sin(angle) * 12, 5, PALETTE.rockDark);
    }
    // Logs.
    context.strokeStyle = PALETTE.treeTrunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(fire.x - 12, fire.y + 6);
    context.lineTo(fire.x + 12, fire.y - 4);
    context.moveTo(fire.x + 12, fire.y + 6);
    context.lineTo(fire.x - 12, fire.y - 4);
    context.stroke();
    if (fire.fuel <= 0) return;
    // Flame: three licks, taller when the fire is well fed.
    const height = 26 * flicker * (0.5 + fire.fuel / 200);
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(fire.x - 12, fire.y);
    context.quadraticCurveTo(fire.x - 8, fire.y - height, fire.x, fire.y - height * 1.25);
    context.quadraticCurveTo(fire.x + 8, fire.y - height, fire.x + 12, fire.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(fire.x - 8, fire.y);
    context.quadraticCurveTo(fire.x - 5, fire.y - height * 0.7, fire.x, fire.y - height * 0.9);
    context.quadraticCurveTo(fire.x + 5, fire.y - height * 0.7, fire.x + 8, fire.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    circle(fire.x, fire.y - 4, 5 * flicker, PALETTE.fireCore);
  }

  function drawPlayer(state, time) {
    const player = state.player;
    const blink = player.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
    if (blink) return;
    const bob = player.moving ? Math.sin(time * 14) * 2 : 0;
    const s = 1.35; // Drawn larger than the collision radius, so the wanderer reads at a glance.
    // Cloak.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(player.x, player.y - 20 * s + bob);
    context.quadraticCurveTo(player.x + 15 * s, player.y - 4, player.x + 12 * s, player.y + 14 * s);
    context.lineTo(player.x - 12 * s, player.y + 14 * s);
    context.quadraticCurveTo(player.x - 15 * s, player.y - 4, player.x, player.y - 20 * s + bob);
    context.fill();
    // Hood and face.
    circle(player.x, player.y - 16 * s + bob, 10 * s, PALETTE.playerHood);
    circle(player.x + player.faceX * 3, player.y - 15 * s + bob, 6.5 * s, PALETTE.playerSkin);
    // Belt and satchel.
    context.fillStyle = '#5a3a1a';
    context.fillRect(player.x - 11 * s, player.y + 2, 22 * s, 4);
    context.fillStyle = '#8a5a1d';
    context.fillRect(player.x + 6 * s, player.y + 4, 8 * s, 9 * s);
    // Torch flame, held high when lit.
    if (state.torch.timeLeft > 0) {
      const tx = player.x + player.faceX * 18;
      const ty = player.y - 8 + bob;
      context.strokeStyle = PALETTE.treeTrunk;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(player.x + player.faceX * 8, player.y + 2);
      context.lineTo(tx, ty);
      context.stroke();
      circle(tx, ty - 4, 5 + Math.sin(time * 11) * 1.5, PALETTE.fireMid);
      circle(tx, ty - 4, 2.5, PALETTE.fireCore);
    }
  }

  function drawWolf(wolf, time) {
    const wag = Math.sin(wolf.phase) * 3;
    context.fillStyle = PALETTE.wolf;
    // Body and tail.
    context.beginPath();
    context.ellipse(wolf.x, wolf.y, 20, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.wolf;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(wolf.x - 18, wolf.y - 2);
    context.quadraticCurveTo(wolf.x - 28, wolf.y - 8 + wag, wolf.x - 26, wolf.y - 14 + wag);
    context.stroke();
    // Head, ears and snout.
    circle(wolf.x + 16, wolf.y - 6, 10, PALETTE.wolf);
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(wolf.x + 10, wolf.y - 13);
    context.lineTo(wolf.x + 13, wolf.y - 21);
    context.lineTo(wolf.x + 17, wolf.y - 13);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.ellipse(wolf.x + 24, wolf.y - 4, 7, 4.5, 0, 0, Math.PI * 2);
    context.fill();
    // Eyes glow red in the dark.
    circle(wolf.x + 18, wolf.y - 8, 2.2, PALETTE.wolfEye);
    circle(wolf.x + 13, wolf.y - 8, 2.2, PALETTE.wolfEye);
    // Legs, mid-stride.
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    const stride = Math.sin(time * 10 + wolf.phase) * 4;
    context.beginPath();
    context.moveTo(wolf.x - 10, wolf.y + 6);
    context.lineTo(wolf.x - 10 + stride, wolf.y + 14);
    context.moveTo(wolf.x + 10, wolf.y + 6);
    context.lineTo(wolf.x + 10 - stride, wolf.y + 14);
    context.stroke();
  }

  function drawFloats(state) {
    for (const float of state.floats) {
      if (!float.active) continue;
      context.globalAlpha = Math.min(1, float.life);
      text(float.text, float.x, float.y, 16, float.color, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawGatherRing(state) {
    const target = state.gatherTarget;
    if (!target || state.gatherProgress <= 0) return;
    const progress = state.gatherProgress / 0.55;
    context.strokeStyle = 'rgba(244, 236, 216, 0.9)';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(target.x, target.y - 4, 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    context.stroke();
  }

  // ---- weather, light and sky ------------------------------------------

  function drawRain(state, time) {
    if (state.weather !== 'rain') return;
    context.strokeStyle = 'rgba(180, 200, 230, 0.4)';
    context.lineWidth = 1.5;
    for (let index = 0; index < 60; index += 1) {
      const seed = state.rainSeed + index * 37;
      const x = (seed * 1.7 + time * 260) % (FIELD.width + 40) - 20;
      const y = (seed * 2.3 + time * 620) % (FIELD.height + 40) - 20;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 4, y + 14);
      context.stroke();
    }
  }

  function drawFireflies(state, time) {
    if (state.time < NIGHT_START) return;
    for (let index = 0; index < 14; index += 1) {
      const x = (index * 211 + 90) % FIELD.width;
      const y = 120 + ((index * 157 + 40) % 480);
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + index));
      context.globalAlpha = glow * 0.8;
      circle(x + Math.sin(time * 0.5 + index * 2) * 12, y + Math.cos(time * 0.4 + index) * 8, 2.5, '#d8ff9a');
    }
    context.globalAlpha = 1;
  }

  function drawLighting(state, daylight) {
    // Night darkness, punched through with warm light around every flame.
    const darkness = Math.max(0, (0.85 - daylight) * 0.82);
    if (darkness <= 0.01 && state.weather !== 'rain') return;
    const ctx = lightContext;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = state.weather === 'rain' ? 'rgba(10, 14, 34, 0.42)' : `rgba(8, 10, 38, ${darkness})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius) {
      const gradient = ctx.createRadialGradient(x, y, 6, x, y, radius);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
      gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.85)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const fire of state.fires) {
      if (fire.fuel > 0) hole(fire.x, fire.y, FIRE.radius);
    }
    if (state.torch.timeLeft > 0) hole(state.player.x, state.player.y, TORCH.radius);
    hole(state.player.x, state.player.y, 60);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(light, 0, 0);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  function drawSky(state, daylight) {
    // Sun and moon ride across the top of the world with the day.
    const progress = state.time / DAY_LENGTH;
    const arcX = 90 + progress * (FIELD.width - 180);
    const arcY = 66 - Math.sin(progress * Math.PI) * 34;
    if (state.time < DUSK_START) {
      circle(arcX, arcY, 20, '#ffd23e');
      circle(arcX, arcY, 26, 'rgba(255, 210, 62, 0.25)');
    } else if (state.time < NIGHT_START) {
      circle(arcX, arcY, 18, '#ff9a4d');
    } else {
      circle(arcX, arcY, 16, '#e8e4d0');
      circle(arcX - 6, arcY - 3, 13, 'rgba(8, 10, 38, 0.55)');
    }
    if (state.time >= NIGHT_START) {
      context.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (let index = 0; index < 26; index += 1) {
        const x = (index * 197 + 60) % FIELD.width;
        const y = 30 + ((index * 89 + 20) % 150);
        context.fillRect(x, y, 2, 2);
      }
    }
  }

  // ---- the HUD -----------------------------------------------------------

  function bar(x, y, width, height, fraction, fill, label, icon) {
    roundRect(x, y, width, height, 9, 'rgba(0, 0, 0, 0.55)', PALETTE.panelBorder);
    if (fraction > 0) {
      context.fillStyle = fill;
      context.beginPath();
      context.roundRect(x + 2, y + 2, Math.max(8, (width - 4) * fraction), height - 4, 7);
      context.fill();
    }
    text(`${icon} ${label}`, x + 10, y + height - 5, 13, PALETTE.text, 'left', true);
    text(`${Math.ceil(fraction * 100)}`, x + width - 8, y + height - 5, 13, PALETTE.text, 'right', true);
  }

  function phaseLabel(state) {
    if (state.time < DUSK_START) return '☀ DAY';
    if (state.time < NIGHT_START) return '🌇 DUSK';
    return '☾ NIGHT';
  }

  function drawHud(state, screen, best) {
    // Top-left: day, phase and the day clock.
    roundRect(14, 12, 250, 64, 12, PALETTE.panel, PALETTE.panelBorder);
    text(`DAY ${state.day}  ·  ${phaseLabel(state)}`, 28, 38, 18, PALETTE.text, 'left', true);
    const clockWidth = 222;
    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.fillRect(28, 48, clockWidth, 8);
    context.fillStyle = state.time >= NIGHT_START ? '#8a86c8' : '#ffd23e';
    context.fillRect(28, 48, clockWidth * (state.time / DAY_LENGTH), 8);
    text(state.time >= NIGHT_START ? 'wolves hunt till dawn' : 'night falls soon — gather!', 28, 70, 12, PALETTE.muted, 'left');
    // Vital bars under the clock.
    bar(14, 86, BAR.width, BAR.height, state.health / VITALS.maxHealth, PALETTE.health, 'HEALTH', '♥');
    bar(14, 110, BAR.width, BAR.height, state.hunger / VITALS.maxHunger, PALETTE.hunger, 'HUNGER', '🍖');
    // Top-right: score and best.
    roundRect(FIELD.width - 214, 12, 200, 88, 12, PALETTE.panel, PALETTE.panelBorder);
    text(`SCORE ${state.score}`, FIELD.width - 28, 38, 18, PALETTE.text, 'right', true);
    text(`BEST ${best}`, FIELD.width - 28, 62, 13, PALETTE.muted, 'right');
    text(`SURVIVED ${state.day - 1} NIGHT${state.day - 1 === 1 ? '' : 'S'}`, FIELD.width - 28, 84, 12, PALETTE.muted, 'right');

    // Bottom-left: the inventory — wood, stone, berries, torch.
    const slots = [
      { icon: '🪵', count: state.inventory.wood, key: '', label: 'wood' },
      { icon: '🪨', count: state.inventory.stone, key: '', label: 'stone' },
      { icon: '🫐', count: state.inventory.berry, key: 'Q eat', label: 'berry' },
      { icon: '🔥', count: state.torch.timeLeft > 0 ? Math.ceil(state.torch.timeLeft) : 0, key: '3 torch', label: 'torch s' },
    ];
    const totalWidth = slots.length * (SLOT + 8);
    let slotX = 14;
    const slotY = FIELD.height - SLOT - 34;
    roundRect(14 - 6, slotY - 26, totalWidth + 4, SLOT + 34, 12, PALETTE.panel, PALETTE.panelBorder);
    text('INVENTORY  ·  Q eat  ·  3 torch', 14, slotY - 8, 12, PALETTE.muted, 'left', true);
    for (const slot of slots) {
      roundRect(slotX, slotY, SLOT, SLOT, 10, 'rgba(255, 255, 255, 0.08)', 'rgba(201, 168, 106, 0.6)');
      text(slot.icon, slotX + SLOT / 2, slotY + 25, 21, PALETTE.text, 'center');
      text(String(slot.count), slotX + SLOT / 2, slotY + 44, 15, PALETTE.text, 'center', true);
      slotX += SLOT + 8;
    }

    // Bottom-right: what to build, with its cost — only the affordable ones glow.
    const builds = [
      { key: '1', recipe: CRAFT.campfire, afford: true },
      { key: '2', recipe: CRAFT.shelter, afford: true },
      { key: '3', recipe: CRAFT.torch, afford: true },
    ];
    let buildY = FIELD.height - 14 - builds.length * 24;
    text('BUILD', FIELD.width - 14, buildY - 6, 12, PALETTE.muted, 'right', true);
    for (const build of builds) {
      const recipe = build.recipe;
      const afford = state.inventory.wood >= recipe.wood && state.inventory.stone >= recipe.stone;
      const line = `[${build.key}] ${recipe.label} — ${recipe.wood}🪵${recipe.stone > 0 ? ` ${recipe.stone}🪨` : ''}`;
      text(line, FIELD.width - 14, buildY + 16, 14, afford ? '#ffd23e' : PALETTE.muted, 'right', afford);
      buildY += 24;
    }

    // Context hint above the inventory: what the nearest thing offers.
    if (screen === SCREEN_PLAY) {
      const target = state.gatherTarget;
      if (target) {
        const name = target.kind === KIND_TREE ? 'tree — hold E for wood' : target.kind === KIND_ROCK ? 'rock — hold E for stone' : 'bush — hold E for berries';
        text(`➤ ${name}`, FIELD.width / 2, FIELD.height - 18, 14, PALETTE.text, 'center', true);
      } else if (state.fires.some((fire) => Math.hypot(state.player.x - fire.x, state.player.y - fire.y) < 70) && state.inventory.wood > 0) {
        text('➤ near the fire? press F to feed it wood', FIELD.width / 2, FIELD.height - 18, 14, PALETTE.text, 'center');
      } else {
        text('➤ WASD / arrows to walk · click to walk · E to gather', FIELD.width / 2, FIELD.height - 18, 14, PALETTE.muted, 'center');
      }
    }

    // Warnings, centre-top, when the body is in trouble.
    if (state.hunger <= 25 && state.hunger > 0) {
      text('⚠ HUNGRY — eat berries (Q)', FIELD.width / 2, 96, 16, '#ffb347', 'center', true);
    } else if (state.hunger <= 0) {
      text('⚠ STARVING — your health is draining!', FIELD.width / 2, 96, 16, PALETTE.health, 'center', true);
    }
    if (state.health <= 30 && screen === SCREEN_PLAY) {
      text('⚠ LOW HEALTH — get to your fire or shelter', FIELD.width / 2, 118, 16, PALETTE.health, 'center', true);
    }
  }

  // ---- screens -----------------------------------------------------------

  function panel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    roundRect(x, y, width, height, 16, 'rgba(14, 18, 12, 0.92)', PALETTE.panelBorder);
    text(title, FIELD.width / 2, y + 56, 40, accent || PALETTE.text, 'center', true);
    lines.forEach((line, index) => {
      text(line.text, FIELD.width / 2, y + 100 + index * 30, line.size || 17, line.color || PALETTE.text, 'center', line.bold);
    });
    text(prompt, FIELD.width / 2, y + height - 26, 16, '#ffd23e', 'center', true);
  }

  function drawScreen(state, screen, best) {
    if (screen === SCREEN_TITLE) {
      panel('EMBERFALL VALE', [
        { text: 'A lone wanderer. Five nights. One small fire against the dark.', size: 17, color: PALETTE.muted },
        { text: 'Gather wood, stone and berries by day. Build a campfire before dusk.', size: 16 },
        { text: 'At night the gloomhounds hunt — firelight and shelter keep them out.', size: 16 },
        { text: 'WASD / arrows move · E gather · 1 campfire · 2 shelter · 3 torch · Q eat · F feed fire', size: 14, color: PALETTE.muted },
      ], 'Press SPACE or click to begin', '#ffd23e');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', [
        { text: `Day ${state.day} — the vale waits for you.`, size: 17 },
      ], 'Press P or SPACE to carry on');
    } else if (screen === SCREEN_OVER) {
      panel('THE VALE CLAIMS YOU', [
        { text: `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} and scored ${state.score}.`, size: 18 },
        { text: `Best: ${best}  ·  Gathered ${state.gathered} · Built ${state.crafted}`, size: 15, color: PALETTE.muted },
        { text: 'The gloomhounds feast. The fire burns on without you.', size: 15, color: PALETTE.muted },
      ], 'Press SPACE to try again', '#ff6a5a');
    } else if (screen === SCREEN_WIN) {
      panel('DAWN OF THE SIXTH DAY', [
        { text: 'Five nights behind you. The vale is yours — for now.', size: 18 },
        { text: `Final score ${state.score}  ·  Best ${best}`, size: 16 },
        { text: `Gathered ${state.gathered} · Built ${state.crafted} · Wolves turned away ${state.wolvesRepelled}`, size: 15, color: PALETTE.muted },
      ], 'Press SPACE to play again', '#ffd23e');
    }
  }

  // ---- the frame ---------------------------------------------------------

  function draw(state, screen, best, time, daylight) {
    const light = daylight === undefined ? 1 : daylight;
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Backdrop beyond the field.
    context.fillStyle = '#20241c';
    context.fillRect(-view.x / view.scale, -view.y / view.scale, FIELD.width + (2 * view.x) / view.scale, FIELD.height + (2 * view.y) / view.scale);
    drawGround(state);
    drawSky(state, light);
    drawNodes(state);
    if (state.shelter) drawShelter(state.shelter);
    for (const fire of state.fires) drawFire(fire, time);
    drawPlayer(state, time);
    for (const wolf of state.wolves) {
      if (wolf.active) drawWolf(wolf, time);
    }
    drawFloats(state);
    drawGatherRing(state);
    drawFireflies(state, time);
    drawRain(state, time);
    drawLighting(state, light);
    drawHud(state, screen, best);
    if (screen !== SCREEN_PLAY) drawScreen(state, screen, best);
    // Low-health vignette.
    if (screen === SCREEN_PLAY && state.health <= 30) {
      context.fillStyle = `rgba(180, 20, 10, ${0.1 + 0.08 * Math.sin(time * 4)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  return {
    draw,
    resize,
    /** Convert a click's normalised canvas position to field coordinates. */
    toField(normalisedX, normalisedY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = FIELD.width / rect.width;
      const scaleY = FIELD.height / rect.height;
      return {
        x: normalisedX * rect.width * scaleX,
        y: normalisedY * rect.height * scaleY,
      };
    },
  };
}
