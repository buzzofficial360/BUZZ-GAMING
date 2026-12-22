import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface PlayerCarAppearance {
  modelKey: string;
  paintHex: number;
  rimHex: number;
  kit: string;
  spoiler: string;
  frontBumper?: string;
  rearBumper?: string;
  mirrorStyle?: string;
  wheelScale?: number;
  tireWidthScale?: number;
}

interface RoomPlayer {
  id: string;
  name: string;
  car: PlayerCarAppearance;
  ready: boolean;
  connected: boolean;
  lastSeen: number;
  state: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    steer: number;
    lap: number;
    u: number;
    rank: number;
    nos: boolean;
    finished: boolean;
    finishTime: number | null;
  };
  ws: WebSocket;
}

interface GameRoom {
  code: string;
  hostId: string;
  trackLevel: number;
  status: 'lobby' | 'racing';
  startAt: number | null;
  createdAt: number;
  players: Map<string, RoomPlayer>;
}

const rooms = new Map<string, GameRoom>();

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
    if (!rooms.has(code)) return code;
  }
  return `BZ${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function sanitizeName(raw: unknown): string {
  const s = String(raw ?? 'Pilote').trim().slice(0, 18);
  return s.length ? s : 'Pilote';
}

function sanitizeCar(raw: any): PlayerCarAppearance {
  return {
    modelKey: typeof raw?.modelKey === 'string' ? raw.modelKey.slice(0, 40) : 'corsa_monza',
    paintHex: Number.isFinite(raw?.paintHex) ? Number(raw.paintHex) >>> 0 : 0x1b8ce8,
    rimHex: Number.isFinite(raw?.rimHex) ? Number(raw.rimHex) >>> 0 : 0xb9c2cb,
    kit: ['stock', 'track', 'wide'].includes(raw?.kit) ? raw.kit : 'stock',
    spoiler: ['none', 'sport', 'gt'].includes(raw?.spoiler) ? raw.spoiler : 'none',
    frontBumper: ['stock', 'sport', 'gt', 'drift'].includes(raw?.frontBumper) ? raw.frontBumper : 'stock',
    rearBumper: ['stock', 'sport', 'gt', 'drift'].includes(raw?.rearBumper) ? raw.rearBumper : 'stock',
    mirrorStyle: ['stock', 'carbon', 'f1', 'rally'].includes(raw?.mirrorStyle) ? raw.mirrorStyle : 'carbon',
    wheelScale: Number.isFinite(raw?.wheelScale) ? Math.max(0.84, Math.min(1.24, Number(raw.wheelScale))) : 1,
    tireWidthScale: Number.isFinite(raw?.tireWidthScale) ? Math.max(0.78, Math.min(1.42, Number(raw.tireWidthScale))) : 1,
  };
}

function publicPlayer(p: RoomPlayer) {
  return {
    id: p.id,
    name: p.name,
    car: p.car,
    ready: p.ready,
    connected: p.connected,
    state: p.state,
  };
}

function broadcast(room: GameRoom, payload: object, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (excludeId && p.id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function broadcastRoomState(room: GameRoom) {
  broadcast(room, {
    type: 'room_state',
    code: room.code,
    hostId: room.hostId,
    trackLevel: room.trackLevel,
    status: room.status,
    startAt: room.startAt,
    players: Array.from(room.players.values()).map(publicPlayer),
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/mp/room/:code', (req, res) => {
    const code = String(req.params.code ?? '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      trackLevel: room.trackLevel,
      status: room.status,
      playerCount: room.players.size,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoom: GameRoom | null = null;
    let currentPlayerId: string | null = null;

    const leaveCurrentRoom = () => {
      if (!currentRoom || !currentPlayerId) return;
      const room = currentRoom;
      room.players.delete(currentPlayerId);
      currentRoom = null;
      currentPlayerId = null;
      if (room.players.size === 0) {
        rooms.delete(room.code);
        return;
      }
      if (!room.players.has(room.hostId)) {
        const nextHost = room.players.keys().next().value;
        if (nextHost) room.hostId = nextHost;
      }
      broadcastRoomState(room);
    };

    ws.on('message', (rawBuf) => {
      let msg: any;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'pong', now: Date.now() }));
        return;
      }

      if (msg.type === 'create') {
        leaveCurrentRoom();
        const code = randomRoomCode();
        const playerId = crypto.randomBytes(6).toString('hex');
        const trackLevel = Math.max(1, Math.min(500, Math.floor(Number(msg.trackLevel ?? 1))));
        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeName(msg.playerName),
          car: sanitizeCar(msg.car),
          ready: true,
          connected: true,
          lastSeen: Date.now(),
          state: { x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, lap: 1, u: 0, rank: 1, nos: false, finished: false, finishTime: null },
          ws,
        };
        const room: GameRoom = {
          code,
          hostId: playerId,
          trackLevel,
          status: 'lobby',
          startAt: null,
          createdAt: Date.now(),
          players: new Map([[playerId, player]]),
        };
        rooms.set(code, room);
        currentRoom = room;
        currentPlayerId = playerId;
        ws.send(
          JSON.stringify({
            type: 'joined',
            code,
            playerId,
            hostId: room.hostId,
            trackLevel: room.trackLevel,
            status: room.status,
            players: Array.from(room.players.values()).map(publicPlayer),
          }),
        );
        return;
      }

      if (msg.type === 'join') {
        const code = String(msg.code ?? '').toUpperCase().trim().slice(0, 8);
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: `Salon "${code}" introuvable.` }));
          return;
        }
        if (room.players.size >= 8) {
          ws.send(JSON.stringify({ type: 'error', message: 'Ce salon est complet (8 pilotes max).' }));
          return;
        }
        leaveCurrentRoom();
        const playerId = crypto.randomBytes(6).toString('hex');
        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeName(msg.playerName),
          car: sanitizeCar(msg.car),
          ready: true,
          connected: true,
          lastSeen: Date.now(),
          state: { x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, lap: 1, u: 0, rank: 1, nos: false, finished: false, finishTime: null },
          ws,
        };
        room.players.set(playerId, player);
        currentRoom = room;
        currentPlayerId = playerId;
        ws.send(
          JSON.stringify({
            type: 'joined',
            code,
            playerId,
            hostId: room.hostId,
            trackLevel: room.trackLevel,
            status: room.status,
            players: Array.from(room.players.values()).map(publicPlayer),
          }),
        );
        broadcastRoomState(room);
        return;
      }

      if (!currentRoom || !currentPlayerId) return;
      const room = currentRoom;
      const player = room.players.get(currentPlayerId);
      if (!player) return;
      player.lastSeen = Date.now();

      if (msg.type === 'update_profile') {
        if (typeof msg.playerName === 'string') player.name = sanitizeName(msg.playerName);
        if (msg.car) player.car = sanitizeCar(msg.car);
        if (typeof msg.ready === 'boolean') player.ready = msg.ready;
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'set_track' && room.hostId === currentPlayerId) {
        room.trackLevel = Math.max(1, Math.min(500, Math.floor(Number(msg.trackLevel ?? room.trackLevel))));
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'start' && room.hostId === currentPlayerId) {
        room.status = 'racing';
        room.startAt = Date.now() + 3400;
        for (const p of room.players.values()) {
          p.state.finished = false;
          p.state.finishTime = null;
          p.state.lap = 1;
          p.state.u = 0;
        }
        broadcast(room, {
          type: 'race_start',
          code: room.code,
          trackLevel: room.trackLevel,
          startAt: room.startAt,
          players: Array.from(room.players.values()).map(publicPlayer),
        });
        return;
      }

      if (msg.type === 'return_lobby' && room.hostId === currentPlayerId) {
        room.status = 'lobby';
        room.startAt = null;
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'state') {
        player.state = {
          x: Number.isFinite(msg.x) ? Number(msg.x) : player.state.x,
          y: Number.isFinite(msg.y) ? Number(msg.y) : player.state.y,
          z: Number.isFinite(msg.z) ? Number(msg.z) : player.state.z,
          heading: Number.isFinite(msg.heading) ? Number(msg.heading) : player.state.heading,
          speed: Number.isFinite(msg.speed) ? Number(msg.speed) : 0,
          steer: Number.isFinite(msg.steer) ? Number(msg.steer) : 0,
          lap: Number.isFinite(msg.lap) ? Math.max(1, Number(msg.lap)) : player.state.lap,
          u: Number.isFinite(msg.u) ? Number(msg.u) : player.state.u,
          rank: Number.isFinite(msg.rank) ? Math.max(1, Number(msg.rank)) : player.state.rank,
          nos: Boolean(msg.nos),
          finished: Boolean(msg.finished),
          finishTime: Number.isFinite(msg.finishTime) ? Number(msg.finishTime) : null,
        };
        broadcast(
          room,
          {
            type: 'peer',
            id: player.id,
            ...player.state,
          },
          player.id,
        );
        return;
      }

      if (msg.type === 'leave') {
        leaveCurrentRoom();
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
    });
    ws.on('error', () => {
      leaveCurrentRoom();
    });
  });

  // Clean up idle rooms (> 2 hours)
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (room.players.size === 0 || now - room.createdAt > 1000 * 60 * 120) {
        rooms.delete(code);
      }
    }
  }, 60_000);

  if (!IS_PROD) {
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
      const idx = path.join(distDir, 'index.html');
      if (fs.existsSync(idx)) res.sendFile(idx);
      else res.status(404).send('Build missing');
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BUZZ360 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
