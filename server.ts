import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  PLAYER_PALETTES,
  type ClientToServerMessage,
  type DailyChallengeInfo,
  type GamePhase,
  type LevelDef,
  type RoomEvent,
  type RoomSnapshot,
  type ServerToClientMessage,
  type ShipState,
} from './shared/gameTypes.ts';
import { getDailyChallenge, getLevelById } from './shared/levels.ts';
import {
  SHIP_PAIR_MIN_DIST,
  SHIP_RADIUS,
  calculateFinishRewards,
  calculatePortPoints,
  clamp,
  computeRaftPositions,
  findNearestUnvisitedPort,
  getIsthmusEndpoints,
  isInsidePort,
  normalizeAngle,
  resolveBreakwaterCollision,
  resolveIslandCollision,
  resolveIsthmusCollision,
  resolveSeaBoundary,
  resolveShipPairCollision,
  sanitizeCode,
  sanitizeColorIndex,
  sanitizeName,
  sanitizePlayerId,
} from './shared/physics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TICK_HZ = 30;
const DT = 1 / TICK_HZ;
const MAX_PLAYERS = 6;
const MAX_ROOMS = 200;
const MAX_MSGS_PER_SEC = 60;
const ROOM_TTL_MS = 1000 * 60 * 60 * 2; // 2 hours idle cleanup

function generateToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

function tokensMatch(expected: string, provided: unknown): boolean {
  if (typeof provided !== 'string' || !expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface PlayerInternal extends ShipState {
  sessionToken: string;
  actualSteer: number;
  lastInputAt: number;
  disconnectedAt: number | null;
}

interface RoomState {
  roomCode: string;
  hostToken: string | null;
  levelId: number;
  isDailyMode: boolean;
  dailyChallenge: DailyChallengeInfo;
  phase: GamePhase;
  countdownRemaining: number;
  lastCountdownTick: number;
  elapsedMs: number;
  worldTimeSec: number;
  expectedPlayers: number;
  leaderPlayerId: string | null;
  players: Map<string, PlayerInternal>;
  hosts: Set<WebSocket>;
  playerSockets: Map<string, WebSocket>;
  pendingEvents: RoomEvent[];
  finishedOrder: string[];
  lastActivityAt: number;
  broadcastCounter: number;
}

const rooms = new Map<string, RoomState>();

function clampExpectedPlayers(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(MAX_PLAYERS, n));
}

function getReadyPlayerCount(room: RoomState): number {
  let count = 0;
  for (const p of room.players.values()) {
    if (p.connected || p.isKeyboard) count++;
  }
  return count;
}

function ensureLeader(room: RoomState): void {
  if (room.leaderPlayerId) {
    const current = room.players.get(room.leaderPlayerId);
    if (current && (current.connected || current.isKeyboard)) {
      return;
    }
  }
  const next = Array.from(room.players.values())
    .filter((p) => p.connected || p.isKeyboard)
    .sort((a, b) => a.slotIndex - b.slotIndex)[0];
  room.leaderPlayerId = next ? next.id : null;
}

function getOrCreateRoom(rawCode?: string): RoomState | null {
  const code = sanitizeCode(rawCode);
  let room = rooms.get(code);
  if (!room) {
    if (rooms.size >= MAX_ROOMS) {
      let oldestIdleCode: string | null = null;
      let oldestAt = Infinity;
      for (const [k, r] of rooms.entries()) {
        if (r.hosts.size === 0 && r.playerSockets.size === 0 && r.lastActivityAt < oldestAt) {
          oldestAt = r.lastActivityAt;
          oldestIdleCode = k;
        }
      }
      if (oldestIdleCode) {
        rooms.delete(oldestIdleCode);
      } else {
        return null;
      }
    }
    room = {
      roomCode: code,
      hostToken: null,
      levelId: 1,
      isDailyMode: false,
      dailyChallenge: getDailyChallenge(),
      phase: 'lobby',
      countdownRemaining: 0,
      lastCountdownTick: 0,
      elapsedMs: 0,
      worldTimeSec: 0,
      expectedPlayers: 1,
      leaderPlayerId: null,
      players: new Map(),
      hosts: new Set(),
      playerSockets: new Map(),
      pendingEvents: [],
      finishedOrder: [],
      lastActivityAt: Date.now(),
      broadcastCounter: 0,
    };
    rooms.set(code, room);
  }
  room.lastActivityAt = Date.now();
  return room;
}

function positionPlayerAtSpawn(player: PlayerInternal, level: LevelDef, slotIndex: number, goldenOrder = false) {
  const sp = level.spawnPoints[slotIndex % level.spawnPoints.length];
  player.x = sp.x;
  player.z = sp.z;
  player.vx = 0;
  player.vz = 0;
  player.angle = sp.angle;
  player.speed = 0;
  player.steerInput = 0;
  player.actualSteer = 0;
  player.throttleInput = 0;
  player.rollAngle = 0;
  player.boostTimer = 0;
  player.bumpTimer = 0;
  player.visitedPortIds = [];
  player.score = 0;
  player.streak = 0;
  player.lastPortTimeMs = 0;
  player.finishTimeMs = null;
  player.rank = null;
  player.stars = 0;
  player.nextTargetPortId = findNearestUnvisitedPort(level, [], sp.x, sp.z, goldenOrder);
}

function resetRoomForRace(room: RoomState, startCountdown: boolean) {
  const level = getLevelById(room.levelId);
  room.dailyChallenge = getDailyChallenge();
  room.elapsedMs = 0;
  room.finishedOrder = [];
  room.pendingEvents = [];

  const goldenOrder = room.isDailyMode && room.dailyChallenge.modifier === 'golden_order';
  let idx = 0;
  for (const player of room.players.values()) {
    player.slotIndex = idx;
    positionPlayerAtSpawn(player, level, idx, goldenOrder);
    idx++;
  }

  if (startCountdown) {
    room.phase = 'countdown';
    room.countdownRemaining = 3.0;
    room.lastCountdownTick = 4;
  } else {
    room.phase = 'lobby';
    room.countdownRemaining = 0;
    room.lastCountdownTick = 0;
    room.pendingEvents.push({ type: 'race_reset' });
  }
}

function sendJson(ws: WebSocket | undefined, payload: ServerToClientMessage) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore closed socket writes
  }
}

function buildSnapshot(room: RoomState, includeEvents: boolean): RoomSnapshot {
  const level = getLevelById(room.levelId);
  const players: ShipState[] = Array.from(room.players.values())
    .sort((a, b) => a.slotIndex - b.slotIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      accent: p.accent,
      emblem: p.emblem,
      slotIndex: p.slotIndex,
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      vx: Number(p.vx.toFixed(2)),
      vz: Number(p.vz.toFixed(2)),
      angle: Number(p.angle.toFixed(3)),
      speed: Number(p.speed.toFixed(2)),
      steerInput: p.steerInput,
      throttleInput: p.throttleInput,
      rollAngle: Number(p.rollAngle.toFixed(3)),
      boostTimer: Number(p.boostTimer.toFixed(2)),
      bumpTimer: Number(p.bumpTimer.toFixed(2)),
      visitedPortIds: p.visitedPortIds,
      nextTargetPortId: p.nextTargetPortId,
      score: p.score,
      streak: p.streak,
      lastPortTimeMs: p.lastPortTimeMs,
      finishTimeMs: p.finishTimeMs,
      rank: p.rank,
      stars: p.stars,
      connected: p.connected,
      isKeyboard: p.isKeyboard,
    }));

  ensureLeader(room);
  const snap: RoomSnapshot = {
    roomCode: room.roomCode,
    levelId: room.levelId,
    isDailyMode: room.isDailyMode,
    dailyChallenge: room.dailyChallenge,
    phase: room.phase,
    countdownSec: Math.max(0, Math.ceil(room.countdownRemaining)),
    elapsedMs: Math.round(room.elapsedMs),
    expectedPlayers: room.expectedPlayers,
    leaderPlayerId: room.leaderPlayerId,
    players,
    raftPositions: computeRaftPositions(level, room.worldTimeSec),
    events: includeEvents ? room.pendingEvents.splice(0, room.pendingEvents.length) : [],
    serverTimeMs: Date.now(),
  };
  return snap;
}

function broadcastRoom(room: RoomState) {
  const snap = buildSnapshot(room, true);
  const hostMsg: ServerToClientMessage = { type: 'snapshot', snapshot: snap };
  for (const ws of room.hosts) {
    sendJson(ws, hostMsg);
  }
  // Lighter snapshot to phone controllers (still includes scores/phase/countdown/players)
  const phoneMsg: ServerToClientMessage = { type: 'snapshot', snapshot: { ...snap, events: [] } };
  for (const ws of room.playerSockets.values()) {
    sendJson(ws, phoneMsg);
  }
}

function stepRoom(room: RoomState) {
  room.worldTimeSec += DT;
  const level = getLevelById(room.levelId);
  const raftPositions = computeRaftPositions(level, room.worldTimeSec);
  const isTurbo = room.isDailyMode && room.dailyChallenge.modifier === 'turbo_wind';
  const isGoldenOrder = room.isDailyMode && room.dailyChallenge.modifier === 'golden_order';
  const isCalmBonus = room.isDailyMode && room.dailyChallenge.modifier === 'calm_bonus';

  // Clean up disconnected players faster in lobby (10s) vs racing (45s for Wi-Fi drops)
  const now = Date.now();
  const disconnectTimeoutMs = room.phase === 'lobby' ? 10000 : 45000;
  for (const [pid, p] of room.players.entries()) {
    if (!p.connected && !p.isKeyboard && p.disconnectedAt && now - p.disconnectedAt > disconnectTimeoutMs) {
      room.players.delete(pid);
      room.playerSockets.delete(pid);
    }
  }

  if (room.phase === 'countdown') {
    room.countdownRemaining -= DT;
    const ceiled = Math.max(0, Math.ceil(room.countdownRemaining));
    if (ceiled < room.lastCountdownTick && ceiled > 0) {
      room.lastCountdownTick = ceiled;
      room.pendingEvents.push({ type: 'countdown_tick', value: ceiled });
    }
    if (room.countdownRemaining <= 0) {
      room.phase = 'racing';
      room.countdownRemaining = 0;
      room.pendingEvents.push({ type: 'race_start' });
      for (const ws of room.playerSockets.values()) {
        sendJson(ws, { type: 'feedback', feedback: { kind: 'start' } });
      }
    }
    broadcastRoom(room);
    return;
  }

  if (room.phase !== 'racing') {
    // Gentle periodic lobby updates (5 Hz)
    room.broadcastCounter++;
    if (room.broadcastCounter % 6 === 0) {
      broadcastRoom(room);
    }
    return;
  }

  room.elapsedMs += DT * 1000;

  const baseMaxSpeed = isTurbo ? 10.6 : 8.4;
  const turnRate = 1.45;
  const accelRate = 24.0;

  const playerList = Array.from(room.players.values());

  for (const player of playerList) {
    // Decay stale inputs only if connection stalled
    if (!player.isKeyboard && now - player.lastInputAt > 1500) {
      player.steerInput *= 0.9;
      player.throttleInput *= 0.85;
    }

    if (player.boostTimer > 0) player.boostTimer = Math.max(0, player.boostTimer - DT);
    if (player.bumpTimer > 0) player.bumpTimer = Math.max(0, player.bumpTimer - DT);

    // After finishing, gently let ship cruise in slow victory circle within map bounds
    if (player.finishTimeMs !== null) {
      player.angle = normalizeAngle(player.angle + 0.45 * DT);
      const cruise = 3.2;
      player.vx += (Math.sin(player.angle) * cruise - player.vx) * 2.5 * DT;
      player.vz += (Math.cos(player.angle) * cruise - player.vz) * 2.5 * DT;
      player.x += player.vx * DT;
      player.z += player.vz * DT;
      resolveSeaBoundary(player, level);
      for (const isl of level.islands) {
        resolveIslandCollision(player, isl);
      }
      if (level.isthmuses) {
        for (const ist of level.isthmuses) {
          const ep = getIsthmusEndpoints(level, ist);
          if (ep) resolveIsthmusCollision(player, ep.ax, ep.az, ep.bx, ep.bz, ep.halfWidth);
        }
      }
      if (level.breakwaters) {
        for (const bw of level.breakwaters) {
          resolveBreakwaterCollision(player, bw);
        }
      }
      player.speed = Math.hypot(player.vx, player.vz);
      player.rollAngle += (0.12 - player.rollAngle) * 3.5 * DT;
      continue;
    }

    const rawSteer = clamp(player.steerInput, -1, 1);
    const throttle = clamp(player.throttleInput, -0.5, 1);

    // Crisp rudder response with minimal lag so leveling the phone stops turning right away
    const returningToCenter =
      Math.abs(rawSteer) < Math.abs(player.actualSteer) || Math.abs(rawSteer) < 0.02;
    const rudderRate = player.isKeyboard
      ? returningToCenter
        ? 22.0
        : 16.0
      : returningToCenter
        ? 24.0
        : 18.0;
    player.actualSteer += (rawSteer - player.actualSteer) * Math.min(1, rudderRate * DT);
    if (Math.abs(rawSteer) < 0.02 && Math.abs(player.actualSteer) < 0.03) {
      player.actualSteer = 0;
    }
    const steer = player.actualSteer;

    // Smooth steering: predictable turning radius without spinning out
    const steerStrength = 0.78 + Math.min(0.22, Math.abs(player.speed) / 10);
    player.angle = normalizeAngle(player.angle - steer * turnRate * steerStrength * DT);

    // Subtle visual roll into turn
    const targetRoll = -steer * 0.14 * (0.45 + 0.55 * Math.min(1, player.speed / baseMaxSpeed));
    player.rollAngle += (targetRoll - player.rollAngle) * 7.5 * DT;

    const maxSpd = baseMaxSpeed * (player.boostTimer > 0 ? 1.4 : 1.0);
    const desiredSpeed = throttle * maxSpd;
    const fx = Math.sin(player.angle);
    const fz = Math.cos(player.angle);

    // High keel grip: ship tracks its bow cleanly instead of skating sideways with heavy inertia
    const targetVx = fx * desiredSpeed;
    const targetVz = fz * desiredSpeed;
    const blend = Math.min(1, (accelRate * DT) / Math.max(4, maxSpd));
    player.vx += (targetVx - player.vx) * blend;
    player.vz += (targetVz - player.vz) * blend;

    // Clean water drag when coasting
    const drag = throttle === 0 ? 0.9 : 0.985;
    player.vx *= drag;
    player.vz *= drag;

    // Apply whirlpool currents playfully (skip if calm_bonus modifier)
    if (!isCalmBonus) {
      for (const wp of level.whirlpools) {
        const dx = wp.x - player.x;
        const dz = wp.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist < wp.radius && dist > 0.1) {
          const factor = (1 - dist / wp.radius) * wp.strength;
          const tangX = -dz / dist;
          const tangZ = dx / dist;
          player.vx += (tangX * 3.8 + (dx / dist) * 0.85) * factor * DT * 2.6;
          player.vz += (tangZ * 3.8 + (dz / dist) * 0.85) * factor * DT * 2.6;
          player.angle = normalizeAngle(player.angle + 0.45 * factor * DT);
        }
      }
    }

    // Move ship
    player.x += player.vx * DT;
    player.z += player.vz * DT;

    // Soft sea boundary bounce
    resolveSeaBoundary(player, level);

    // Soft bouncy island collisions (impossible to get stuck!)
    for (const isl of level.islands) {
      const res = resolveIslandCollision(player, isl);
      if (res.collided && res.impactSpeed > 2.2 && player.bumpTimer <= 0) {
        player.bumpTimer = 0.4;
        room.pendingEvents.push({
          type: 'bump',
          playerId: player.id,
          x: player.x,
          z: player.z,
        });
        sendJson(room.playerSockets.get(player.id), {
          type: 'feedback',
          feedback: { kind: 'bump' },
        });
      }
    }

    // Narrow land bridge (isthmus) collisions connecting island pairs
    if (level.isthmuses) {
      for (const ist of level.isthmuses) {
        const ep = getIsthmusEndpoints(level, ist);
        if (!ep) continue;
        const res = resolveIsthmusCollision(player, ep.ax, ep.az, ep.bx, ep.bz, ep.halfWidth);
        if (res.collided && res.impactSpeed > 2.2 && player.bumpTimer <= 0) {
          player.bumpTimer = 0.4;
          room.pendingEvents.push({
            type: 'bump',
            playerId: player.id,
            x: player.x,
            z: player.z,
          });
          sendJson(room.playerSockets.get(player.id), {
            type: 'feedback',
            feedback: { kind: 'bump' },
          });
        }
      }
    }

    // Harbor breakwater stone jetty collisions
    if (level.breakwaters) {
      for (const bw of level.breakwaters) {
        const res = resolveBreakwaterCollision(player, bw);
        if (res.collided && res.impactSpeed > 1.8 && player.bumpTimer <= 0) {
          player.bumpTimer = 0.42;
          room.pendingEvents.push({
            type: 'bump',
            playerId: player.id,
            x: player.x,
            z: player.z,
          });
          sendJson(room.playerSockets.get(player.id), {
            type: 'feedback',
            feedback: { kind: 'bump' },
          });
        }
      }
    }

    // Moving merchant raft collisions
    for (const raft of raftPositions) {
      const def = level.rafts.find((r) => r.id === raft.id);
      const rRad = (def?.radius ?? 2.2) + SHIP_RADIUS;
      const dx = player.x - raft.x;
      const dz = player.z - raft.z;
      const dist = Math.hypot(dx, dz);
      if (dist < rRad) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        player.x = raft.x + nx * rRad;
        player.z = raft.z + nz * rRad;
        player.vx += nx * 4.5;
        player.vz += nz * 4.5;
        if (player.bumpTimer <= 0) {
          player.bumpTimer = 0.45;
          sendJson(room.playerSockets.get(player.id), {
            type: 'feedback',
            feedback: { kind: 'bump' },
          });
        }
      }
    }

    // Boost buoys
    for (const boost of level.boosts) {
      const dx = player.x - boost.x;
      const dz = player.z - boost.z;
      if (Math.hypot(dx, dz) < boost.radius + 0.9 && player.boostTimer < 1.2) {
        player.boostTimer = 2.2;
        const bx = Math.sin(player.angle);
        const bz = Math.cos(player.angle);
        player.vx = bx * baseMaxSpeed * 1.3;
        player.vz = bz * baseMaxSpeed * 1.3;
        room.pendingEvents.push({
          type: 'boost',
          playerId: player.id,
          x: boost.x,
          z: boost.z,
        });
        sendJson(room.playerSockets.get(player.id), {
          type: 'feedback',
          feedback: { kind: 'boost' },
        });
      }
    }

    player.speed = Math.hypot(player.vx, player.vz);

    // Port visit detection (generous for kids!)
    for (const port of level.ports) {
      if (player.visitedPortIds.includes(port.id)) continue;
      if (isInsidePort(player, port)) {
        const expectedNext = isGoldenOrder
          ? level.ports.find((p) => !player.visitedPortIds.includes(p.id))?.id
          : null;

        player.visitedPortIds.push(port.id);
        const { gained, streak } = calculatePortPoints({
          elapsedMs: room.elapsedMs,
          lastPortTimeMs: player.lastPortTimeMs,
          prevStreak: player.streak,
          isCalmBonus,
          isGoldenOrder,
          matchedExpectedPort: expectedNext === port.id,
        });
        player.streak = streak;
        player.lastPortTimeMs = room.elapsedMs;
        player.score += gained;

        player.nextTargetPortId = findNearestUnvisitedPort(
          level,
          player.visitedPortIds,
          player.x,
          player.z,
          isGoldenOrder,
        );

        room.pendingEvents.push({
          type: 'port_visited',
          playerId: player.id,
          portId: port.id,
          portName: port.name,
          points: gained,
          streak: player.streak,
          x: port.x,
          z: port.z,
        });

        sendJson(room.playerSockets.get(player.id), {
          type: 'feedback',
          feedback: { kind: 'port', points: gained, portName: port.name },
        });

        // Finished all ports?
        if (player.visitedPortIds.length >= level.ports.length) {
          player.finishTimeMs = Math.round(room.elapsedMs);
          room.finishedOrder.push(player.id);
          player.rank = room.finishedOrder.length;

          const { finishBonus, stars } = calculateFinishRewards({
            rank: player.rank,
            finishTimeMs: player.finishTimeMs,
            level,
            isDailyMode: room.isDailyMode,
            dailyChallenge: room.dailyChallenge,
          });
          player.score += finishBonus;
          player.stars = stars;

          room.pendingEvents.push({
            type: 'finish',
            playerId: player.id,
            points: finishBonus,
            value: player.rank,
            x: player.x,
            z: player.z,
          });
          sendJson(room.playerSockets.get(player.id), {
            type: 'feedback',
            feedback: { kind: 'finish', points: finishBonus, rank: player.rank },
          });
        }
      }
    }
  }

  // Gentle ship-to-ship bounce
  for (let i = 0; i < playerList.length; i++) {
    for (let j = i + 1; j < playerList.length; j++) {
      const a = playerList[i];
      const b = playerList[j];
      if (a.finishTimeMs !== null || b.finishTimeMs !== null) continue;
      resolveShipPairCollision(a, b, SHIP_PAIR_MIN_DIST);
    }
  }

  // End the race immediately when the FIRST player visits all ports!
  if (room.finishedOrder.length >= 1) {
    room.phase = 'finished';
    const remaining = playerList
      .filter((p) => p.finishTimeMs === null)
      .sort((a, b) => {
        if (b.visitedPortIds.length !== a.visitedPortIds.length) {
          return b.visitedPortIds.length - a.visitedPortIds.length;
        }
        if (b.score !== a.score) return b.score - a.score;
        return a.lastPortTimeMs - b.lastPortTimeMs;
      });
    let nextRank = room.finishedOrder.length + 1;
    for (const p of remaining) {
      p.rank = nextRank++;
      p.stars = 0;
      p.steerInput = 0;
      p.actualSteer = 0;
      p.throttleInput = 0;
      sendJson(room.playerSockets.get(p.id), {
        type: 'feedback',
        feedback: { kind: 'finish', points: 0, rank: p.rank },
      });
    }
  }

  broadcastRoom(room);
}

// Run authoritative simulation tick
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.hosts.size === 0 && room.playerSockets.size === 0 && now - room.lastActivityAt > ROOM_TTL_MS) {
      rooms.delete(code);
      continue;
    }
    stepRoom(room);
  }
}, Math.round(1000 / TICK_HZ));

function getLocalLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Health & network info for QR code URL generation
  app.get('/api/server-info', (req, res) => {
    const localIps = getLocalLanIps();
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const forwardedProto = rawProto === 'https' ? 'https' : 'http';
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
    const isLocalhost = /localhost|127\.0\.0\.1/.test(hostHeader);
    const hasPublicAppUrl = Boolean(process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL'));

    const publicBaseUrl = hasPublicAppUrl
      ? process.env.APP_URL!.replace(/\/$/, '')
      : `${forwardedProto}://${hostHeader}`;

    const lanBaseUrl =
      !hasPublicAppUrl && isLocalhost && localIps.length > 0
        ? `http://${localIps[0]}:${PORT}`
        : publicBaseUrl;

    res.json({
      port: PORT,
      localIps,
      lanBaseUrl,
      publicBaseUrl,
      isLocalhost: isLocalhost && !hasPublicAppUrl,
      dailyChallenge: getDailyChallenge(),
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  // Mount Vite middleware in dev, static dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    let joinedRoom: RoomState | null = null;
    let role: 'host' | 'player' | null = null;
    let socketPlayerId: string | null = null;
    let msgWindowStart = Date.now();
    let msgWindowCount = 0;

    ws.on('message', (rawData) => {
      const nowMs = Date.now();
      if (nowMs - msgWindowStart >= 1000) {
        msgWindowStart = nowMs;
        msgWindowCount = 0;
      }
      msgWindowCount++;
      if (msgWindowCount > MAX_MSGS_PER_SEC) {
        return;
      }

      let msg: ClientToServerMessage;
      try {
        const parsed = JSON.parse(String(rawData));
        if (!parsed || typeof parsed !== 'object' || typeof (parsed as { type?: unknown }).type !== 'string') {
          return;
        }
        msg = parsed as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (msg.type === 'host:join') {
        const room = getOrCreateRoom(msg.roomCode);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Serwer osiągnął limit aktywnych pokoi.' });
          return;
        }
        if (room.hosts.size > 0 && room.hostToken && !tokensMatch(room.hostToken, msg.hostToken)) {
          sendJson(ws, {
            type: 'error',
            message: 'Ten pokój ma już aktywnego gospodarza. Zmień kod pokoju.',
          });
          return;
        }
        if (!room.hostToken || !tokensMatch(room.hostToken, msg.hostToken)) {
          room.hostToken = generateToken();
        }
        joinedRoom = room;
        role = 'host';
        room.hosts.add(ws);
        room.lastActivityAt = Date.now();
        sendJson(ws, {
          type: 'joined',
          roomCode: room.roomCode,
          hostToken: room.hostToken,
          snapshot: buildSnapshot(room, false),
        });
        return;
      }

      if (msg.type === 'host:select_level' && joinedRoom && role === 'host') {
        const level = getLevelById(Number(msg.levelId) || 1);
        joinedRoom.levelId = level.id;
        joinedRoom.isDailyMode = Boolean(msg.isDailyMode);
        resetRoomForRace(joinedRoom, false);
        broadcastRoom(joinedRoom);
        return;
      }

      if (msg.type === 'host:start_race' && joinedRoom && role === 'host') {
        // Ensure at least one player (auto-add host keyboard captain if solo lobby is empty)
        if (joinedRoom.players.size === 0 && joinedRoom.expectedPlayers <= 1) {
          const palette = PLAYER_PALETTES[0];
          const pid = 'host-kbd-1';
          const level = getLevelById(joinedRoom.levelId);
          const p: PlayerInternal = {
            id: pid,
            sessionToken: generateToken(),
            name: 'Kapitan Fala',
            color: palette.color,
            accent: palette.accent,
            emblem: palette.emblem,
            slotIndex: 0,
            x: 0,
            z: 0,
            vx: 0,
            vz: 0,
            angle: Math.PI,
            speed: 0,
            steerInput: 0,
            actualSteer: 0,
            throttleInput: 0,
            rollAngle: 0,
            boostTimer: 0,
            bumpTimer: 0,
            visitedPortIds: [],
            nextTargetPortId: null,
            score: 0,
            streak: 0,
            lastPortTimeMs: 0,
            finishTimeMs: null,
            rank: null,
            stars: 0,
            connected: true,
            isKeyboard: true,
            lastInputAt: Date.now(),
            disconnectedAt: null,
          };
          const goldenOrder = joinedRoom.isDailyMode && joinedRoom.dailyChallenge.modifier === 'golden_order';
          positionPlayerAtSpawn(p, level, 0, goldenOrder);
          joinedRoom.players.set(pid, p);
          ensureLeader(joinedRoom);
        } else {
          const ready = getReadyPlayerCount(joinedRoom);
          if (ready < joinedRoom.expectedPlayers) {
            sendJson(ws, {
              type: 'error',
              message: `Czekamy na wszystkich graczy (${ready}/${joinedRoom.expectedPlayers}).`,
            });
            return;
          }
        }
        resetRoomForRace(joinedRoom, true);
        broadcastRoom(joinedRoom);
        return;
      }

      if (msg.type === 'host:reset_race' && joinedRoom && role === 'host') {
        resetRoomForRace(joinedRoom, false);
        broadcastRoom(joinedRoom);
        return;
      }

      if (msg.type === 'host:reset_room' && joinedRoom && role === 'host') {
        const socketsToClose = Array.from(joinedRoom.playerSockets.values());
        joinedRoom.playerSockets.clear();
        joinedRoom.players.clear();
        for (const sock of socketsToClose) {
          sendJson(sock, {
            type: 'error',
            message: 'Pokój został zresetowany przez gospodarza. Dołącz ponownie.',
          });
          try {
            sock.close(4001, 'Room reset');
          } catch {
            // Ignore close error
          }
        }
        joinedRoom.levelId = 1;
        joinedRoom.isDailyMode = false;
        joinedRoom.expectedPlayers = 1;
        joinedRoom.leaderPlayerId = null;
        joinedRoom.lastActivityAt = Date.now();
        resetRoomForRace(joinedRoom, false);
        broadcastRoom(joinedRoom);
        return;
      }

      if (msg.type === 'host:set_expected_players' && joinedRoom && role === 'host') {
        if (joinedRoom.phase === 'lobby' || joinedRoom.phase === 'finished') {
          joinedRoom.expectedPlayers = clampExpectedPlayers(msg.expectedPlayers);
          joinedRoom.lastActivityAt = Date.now();
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'player:start_race' && joinedRoom && role === 'player' && socketPlayerId) {
        if (
          joinedRoom.players.has(socketPlayerId) &&
          (joinedRoom.phase === 'lobby' || joinedRoom.phase === 'finished')
        ) {
          const ready = getReadyPlayerCount(joinedRoom);
          if (ready < joinedRoom.expectedPlayers) {
            sendJson(ws, {
              type: 'error',
              message: `Czekamy na wszystkich graczy (${ready}/${joinedRoom.expectedPlayers}).`,
            });
            return;
          }
          joinedRoom.lastActivityAt = Date.now();
          resetRoomForRace(joinedRoom, true);
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'player:set_expected_players' && joinedRoom && role === 'player' && socketPlayerId) {
        if (
          joinedRoom.players.has(socketPlayerId) &&
          (joinedRoom.phase === 'lobby' || joinedRoom.phase === 'finished')
        ) {
          ensureLeader(joinedRoom);
          if (joinedRoom.leaderPlayerId && joinedRoom.leaderPlayerId !== socketPlayerId) {
            sendJson(ws, {
              type: 'error',
              message: 'Liczbę graczy ustala pierwszy kapitan (lider).',
            });
            return;
          }
          joinedRoom.expectedPlayers = clampExpectedPlayers(msg.expectedPlayers);
          joinedRoom.lastActivityAt = Date.now();
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'player:select_level' && joinedRoom && role === 'player' && socketPlayerId) {
        if (
          joinedRoom.players.has(socketPlayerId) &&
          (joinedRoom.phase === 'lobby' || joinedRoom.phase === 'finished')
        ) {
          ensureLeader(joinedRoom);
          if (joinedRoom.leaderPlayerId && joinedRoom.leaderPlayerId !== socketPlayerId) {
            sendJson(ws, {
              type: 'error',
              message: 'Planszę wybiera pierwszy kapitan (lider).',
            });
            return;
          }
          const level = getLevelById(Number(msg.levelId) || 1);
          joinedRoom.levelId = level.id;
          joinedRoom.isDailyMode = Boolean(msg.isDailyMode);
          joinedRoom.lastActivityAt = Date.now();
          resetRoomForRace(joinedRoom, false);
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'host:add_keyboard_player' && joinedRoom && role === 'host') {
        const pid = 'host-kbd-1';
        if (!joinedRoom.players.has(pid) && joinedRoom.players.size < MAX_PLAYERS) {
          const palette = PLAYER_PALETTES[joinedRoom.players.size % PLAYER_PALETTES.length];
          const level = getLevelById(joinedRoom.levelId);
          const p: PlayerInternal = {
            id: pid,
            sessionToken: generateToken(),
            name: sanitizeName(msg.name, 'Kapitan Klawiatura'),
            color: palette.color,
            accent: palette.accent,
            emblem: palette.emblem,
            slotIndex: joinedRoom.players.size,
            x: 0,
            z: 0,
            vx: 0,
            vz: 0,
            angle: Math.PI,
            speed: 0,
            steerInput: 0,
            actualSteer: 0,
            throttleInput: 0,
            rollAngle: 0,
            boostTimer: 0,
            bumpTimer: 0,
            visitedPortIds: [],
            nextTargetPortId: null,
            score: 0,
            streak: 0,
            lastPortTimeMs: 0,
            finishTimeMs: null,
            rank: null,
            stars: 0,
            connected: true,
            isKeyboard: true,
            lastInputAt: Date.now(),
            disconnectedAt: null,
          };
          const goldenOrder = joinedRoom.isDailyMode && joinedRoom.dailyChallenge.modifier === 'golden_order';
          positionPlayerAtSpawn(p, level, p.slotIndex, goldenOrder);
          joinedRoom.players.set(pid, p);
          ensureLeader(joinedRoom);
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'host:remove_player' && joinedRoom && role === 'host' && msg.playerId) {
        const removed = joinedRoom.players.get(msg.playerId);
        if (removed) {
          joinedRoom.players.delete(msg.playerId);
          const sock = joinedRoom.playerSockets.get(msg.playerId);
          if (sock) {
            joinedRoom.playerSockets.delete(msg.playerId);
            sendJson(sock, { type: 'error', message: 'Kapitan został odłączony od stołu.' });
            try {
              sock.close(4002, 'Player removed');
            } catch {
              // Ignore close error
            }
          }
          let idx = 0;
          for (const p of joinedRoom.players.values()) p.slotIndex = idx++;
          ensureLeader(joinedRoom);
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if ((msg.type === 'player:join' || msg.type === 'player:rejoin') && msg.roomCode) {
        const room = getOrCreateRoom(msg.roomCode);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Serwer osiągnął limit aktywnych pokoi.' });
          return;
        }
        room.lastActivityAt = Date.now();

        const rawRequestedId = sanitizePlayerId(msg.playerId);
        const requestedId = rawRequestedId === 'host-kbd-1' ? '' : rawRequestedId;
        const hadNoActivePlayers = getReadyPlayerCount(room) === 0;
        let player = requestedId ? room.players.get(requestedId) : undefined;

        if (player && !tokensMatch(player.sessionToken, msg.sessionToken)) {
          sendJson(ws, {
            type: 'error',
            message: 'Nie można przejąć istniejącego statku innego kapitana.',
          });
          return;
        }

        if (!player) {
          if (room.players.size >= MAX_PLAYERS) {
            sendJson(ws, { type: 'error', message: 'Pokój jest pełny (maks. 6 statków).' });
            return;
          }
          const pid = requestedId || `p-${Math.random().toString(36).slice(2, 10)}`;
          const usedColors = new Set(Array.from(room.players.values()).map((x) => x.color));
          const preferredIdx = sanitizeColorIndex(msg.colorIndex, PLAYER_PALETTES.length) ?? -1;
          let palette =
            preferredIdx >= 0 && !usedColors.has(PLAYER_PALETTES[preferredIdx].color)
              ? PLAYER_PALETTES[preferredIdx]
              : PLAYER_PALETTES.find((pal) => !usedColors.has(pal.color)) ??
                PLAYER_PALETTES[room.players.size % PLAYER_PALETTES.length];

          const level = getLevelById(room.levelId);
          const goldenOrder = room.isDailyMode && room.dailyChallenge.modifier === 'golden_order';
          player = {
            id: pid,
            sessionToken: generateToken(),
            name: sanitizeName(msg.name, palette.name),
            color: palette.color,
            accent: palette.accent,
            emblem: palette.emblem,
            slotIndex: room.players.size,
            x: 0,
            z: 0,
            vx: 0,
            vz: 0,
            angle: Math.PI,
            speed: 0,
            steerInput: 0,
            actualSteer: 0,
            throttleInput: 0,
            rollAngle: 0,
            boostTimer: 0,
            bumpTimer: 0,
            visitedPortIds: [],
            nextTargetPortId: null,
            score: 0,
            streak: 0,
            lastPortTimeMs: 0,
            finishTimeMs: null,
            rank: null,
            stars: 0,
            connected: true,
            isKeyboard: false,
            lastInputAt: Date.now(),
            disconnectedAt: null,
          };
          positionPlayerAtSpawn(player, level, player.slotIndex, goldenOrder);
          room.players.set(pid, player);
        } else {
          player.connected = true;
          player.disconnectedAt = null;
          player.lastInputAt = Date.now();
          if (msg.name) player.name = sanitizeName(msg.name, player.name);
        }

        if (hadNoActivePlayers || !room.leaderPlayerId) {
          room.leaderPlayerId = player.id;
          if (msg.expectedPlayers !== undefined) {
            room.expectedPlayers = clampExpectedPlayers(msg.expectedPlayers);
          }
        }
        ensureLeader(room);

        joinedRoom = room;
        role = 'player';
        socketPlayerId = player.id;
        room.playerSockets.set(player.id, ws);
        const { sessionToken, ...publicPlayer } = player;
        sendJson(ws, {
          type: 'joined',
          roomCode: room.roomCode,
          playerId: player.id,
          sessionToken,
          player: publicPlayer,
          snapshot: buildSnapshot(room, false),
        });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'player:rename' && joinedRoom && socketPlayerId) {
        const player = joinedRoom.players.get(socketPlayerId);
        if (player) {
          player.name = sanitizeName(msg.name, player.name);
          const safeIdx = sanitizeColorIndex(msg.colorIndex, PLAYER_PALETTES.length);
          if (safeIdx !== null) {
            const pal = PLAYER_PALETTES[safeIdx];
            const colorTaken = Array.from(joinedRoom.players.values()).some(
              (other) => other.id !== player.id && other.color === pal.color,
            );
            if (colorTaken) {
              sendJson(ws, {
                type: 'error',
                message: 'Ten kolor statku jest już zajęty przez innego kapitana.',
              });
            } else {
              player.color = pal.color;
              player.accent = pal.accent;
              player.emblem = pal.emblem;
            }
          }
          broadcastRoom(joinedRoom);
        }
        return;
      }

      if (msg.type === 'player:input' && joinedRoom) {
        // Host can send input for keyboard captain 'host-kbd-1'
        const targetId = role === 'host' ? msg.playerId || 'host-kbd-1' : socketPlayerId;
        if (!targetId) return;
        const player = joinedRoom.players.get(targetId);
        if (!player) return;
        const steer = Number(msg.steer);
        const throttle = Number(msg.throttle);
        if (Number.isFinite(steer)) player.steerInput = Math.max(-1, Math.min(1, steer));
        if (Number.isFinite(throttle)) player.throttleInput = Math.max(-0.5, Math.min(1, throttle));
        player.lastInputAt = Date.now();
        joinedRoom.lastActivityAt = Date.now();
        return;
      }
    });

    ws.on('close', () => {
      if (!joinedRoom) return;
      if (role === 'host') {
        joinedRoom.hosts.delete(ws);
      } else if (role === 'player' && socketPlayerId) {
        const player = joinedRoom.players.get(socketPlayerId);
        if (player && joinedRoom.playerSockets.get(socketPlayerId) === ws) {
          joinedRoom.playerSockets.delete(socketPlayerId);
          player.connected = false;
          player.disconnectedAt = Date.now();
          ensureLeader(joinedRoom);
          broadcastRoom(joinedRoom);
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalLanIps();
    console.log(`Kurs na Port server listening on http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`LAN URL for phones: http://${ips[0]}:${PORT}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
