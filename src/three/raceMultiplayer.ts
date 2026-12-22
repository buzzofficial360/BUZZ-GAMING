export interface MpCarAppearance {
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

export interface MpPlayerState {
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
}

export interface MpPlayer {
  id: string;
  name: string;
  car: MpCarAppearance;
  ready: boolean;
  connected: boolean;
  state: MpPlayerState;
}

export interface MpRoomSnapshot {
  code: string;
  playerId: string | null;
  hostId: string | null;
  trackLevel: number;
  status: 'lobby' | 'racing';
  startAt: number | null;
  players: MpPlayer[];
}

export interface MpPeerDelta extends MpPlayerState {
  id: string;
}

type Handlers = {
  onRoom?: (snap: MpRoomSnapshot) => void;
  onStart?: (payload: { code: string; trackLevel: number; startAt: number; players: MpPlayer[] }) => void;
  onPeer?: (delta: MpPeerDelta) => void;
  onStatus?: (connected: boolean) => void;
  onError?: (msg: string) => void;
};

export function buildInviteUrl(code: string, trackLevel: number): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.set('room', code.toUpperCase());
  url.searchParams.set('track', String(trackLevel));
  return url.toString();
}

export function buildFacebookShareUrl(inviteUrl: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}`;
}

export function buildWhatsAppShareUrl(inviteUrl: string, code: string): string {
  const txt = `Rejoins-moi pour une course BUZZ360 Racing (PC / Smartphone) ! Salon : ${code} — ${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(txt)}`;
}

export function createMpClient(handlers: Handlers) {
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let playerId: string | null = null;
  let pendingQueue: object[] = [];
  let heartbeat: number | null = null;
  let lastAction: { type: 'create' | 'join'; payload: object } | null = null;

  const wsUrl = () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  };

  const sendRaw = (obj: object) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    } else {
      pendingQueue.push(obj);
    }
  };

  const connect = () => {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    closedByUser = false;
    try {
      ws = new WebSocket(wsUrl());
    } catch {
      handlers.onError?.('Connexion WebSocket indisponible.');
      return;
    }

    const socket = ws;
    socket.onopen = () => {
      handlers.onStatus?.(true);
      if (heartbeat) window.clearInterval(heartbeat);
      heartbeat = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping' }));
      }, 20_000);
      while (pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(pendingQueue.shift()));
      }
      if (lastAction && !playerId) {
        sendRaw(lastAction.payload);
      }
    };

    ws.onmessage = (ev) => {
      let msg: any;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'joined') {
        playerId = msg.playerId;
        handlers.onRoom?.({
          code: msg.code,
          playerId,
          hostId: msg.hostId,
          trackLevel: msg.trackLevel,
          status: msg.status,
          startAt: msg.startAt ?? null,
          players: msg.players ?? [],
        });
      } else if (msg.type === 'room_state') {
        handlers.onRoom?.({
          code: msg.code,
          playerId,
          hostId: msg.hostId,
          trackLevel: msg.trackLevel,
          status: msg.status,
          startAt: msg.startAt ?? null,
          players: msg.players ?? [],
        });
      } else if (msg.type === 'race_start') {
        handlers.onStart?.({
          code: msg.code,
          trackLevel: msg.trackLevel,
          startAt: msg.startAt,
          players: msg.players ?? [],
        });
      } else if (msg.type === 'peer') {
        handlers.onPeer?.(msg as MpPeerDelta);
      } else if (msg.type === 'error') {
        handlers.onError?.(String(msg.message ?? 'Erreur réseau'));
      }
    };

    ws.onclose = () => {
      handlers.onStatus?.(false);
      if (heartbeat) {
        window.clearInterval(heartbeat);
        heartbeat = null;
      }
      ws = null;
      if (!closedByUser && lastAction) {
        window.setTimeout(connect, 2500);
      }
    };

    ws.onerror = () => {
      handlers.onStatus?.(false);
    };
  };

  return {
    createRoom(playerName: string, car: MpCarAppearance, trackLevel: number) {
      const payload = { type: 'create', playerName, car, trackLevel };
      lastAction = { type: 'create', payload };
      playerId = null;
      connect();
      sendRaw(payload);
    },
    joinRoom(code: string, playerName: string, car: MpCarAppearance) {
      const payload = { type: 'join', code: code.toUpperCase().trim(), playerName, car };
      lastAction = { type: 'join', payload };
      playerId = null;
      connect();
      sendRaw(payload);
    },
    updateProfile(playerName: string, car: MpCarAppearance, ready = true) {
      sendRaw({ type: 'update_profile', playerName, car, ready });
    },
    setTrack(trackLevel: number) {
      sendRaw({ type: 'set_track', trackLevel });
    },
    startRace() {
      sendRaw({ type: 'start' });
    },
    returnLobby() {
      sendRaw({ type: 'return_lobby' });
    },
    sendState(state: MpPlayerState) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'state', ...state }));
      }
    },
    leave() {
      closedByUser = true;
      lastAction = null;
      playerId = null;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'leave' }));
        ws.close();
      }
      ws = null;
      if (heartbeat) {
        window.clearInterval(heartbeat);
        heartbeat = null;
      }
    },
    dispose() {
      this.leave();
    },
  };
}
