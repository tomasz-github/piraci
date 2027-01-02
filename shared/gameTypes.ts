export type MapTheme = 'tropical' | 'medieval' | 'greek';

export type ShipEmblem = 'anchor' | 'star' | 'crown' | 'wave' | 'sun' | 'compass';

export type DailyModifierId = 'turbo_wind' | 'golden_order' | 'calm_bonus' | 'fast_route';

export type GamePhase = 'lobby' | 'countdown' | 'racing' | 'finished';

export type IslandShapeKind =
  | 'round'
  | 'oval'
  | 'bean'
  | 'crescent'
  | 'ridge'
  | 'starfish'
  | 'lagoon'
  | 'fjord';

export interface IslandDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  shapeSeed: number;
  variant: 'palm' | 'rock' | 'village' | 'castle' | 'temple' | 'ruin' | 'lighthouse';
  shapeKind?: IslandShapeKind;
  shapeAngle?: number;
}

export interface BreakwaterDef {
  id: string;
  x: number;
  z: number;
  angle: number; // Direction breakwater extends along local +Z
  length: number;
  width: number;
  beaconColor?: 'red' | 'green';
}

export interface IsthmusDef {
  id: string;
  islandA: string;
  islandB: string;
  width: number;
}

export interface PortDef {
  id: string;
  name: string;
  x: number;
  z: number;
  pierAngle: number; // Direction pier extends from island into sea (radians)
  captureRadius: number;
  islandId: string;
}

export interface BoostDef {
  id: string;
  x: number;
  z: number;
  angle: number; // Direction of boost breeze
  radius: number;
}

export interface WhirlpoolDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  strength: number;
}

export interface RaftDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  speed: number;
  radius: number;
  phase: number;
}

export interface LevelDef {
  id: number; // 1..10
  slug: string;
  name: string;
  subtitle: string;
  theme: MapTheme;
  difficulty: 'Łatwa' | 'Średnia' | 'Trudna' | 'Mistrzowska';
  parTimeSec: number; // Gold star threshold
  twoStarTimeSec: number;
  worldHalfW: number;
  worldHalfH: number;
  spawnPoints: Array<{ x: number; z: number; angle: number }>;
  islands: IslandDef[];
  ports: PortDef[];
  boosts: BoostDef[];
  whirlpools: WhirlpoolDef[];
  rafts: RaftDef[];
  breakwaters?: BreakwaterDef[];
  isthmuses?: IsthmusDef[];
}

export interface DailyChallengeInfo {
  dateKey: string; // YYYY-MM-DD
  levelId: number;
  title: string;
  description: string;
  modifier: DailyModifierId;
  bonusPoints: number;
  targetTimeSec: number;
}

export interface PlayerPalette {
  id: string;
  color: string;
  accent: string;
  name: string;
  emblem: ShipEmblem;
}

export const PLAYER_PALETTES: PlayerPalette[] = [
  { id: 'coral', color: '#E11D48', accent: '#FFE4E6', name: 'Korsarz Fala', emblem: 'anchor' },
  { id: 'gold', color: '#D97706', accent: '#FEF3C7', name: 'Kapitan Złoto', emblem: 'crown' },
  { id: 'emerald', color: '#059669', accent: '#D1FAE5', name: 'Żeglarz Szmaragd', emblem: 'compass' },
  { id: 'cobalt', color: '#2563EB', accent: '#DBEAFE', name: 'Wilczek Morza', emblem: 'wave' },
  { id: 'violet', color: '#7C3AED', accent: '#EDE9FE', name: 'Pirat Perła', emblem: 'star' },
  { id: 'orange', color: '#EA580C', accent: '#FFEDD5', name: 'Śmiałek Słońce', emblem: 'sun' },
];

export interface ShipState {
  id: string;
  name: string;
  color: string;
  accent: string;
  emblem: ShipEmblem;
  slotIndex: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number; // Heading radians (0 = +Z, or using sin/cos standard: forward = (sin(a), cos(a)))
  speed: number;
  steerInput: number; // -1..1
  throttleInput: number; // -0.5..1
  rollAngle: number; // Visual lean
  boostTimer: number;
  bumpTimer: number;
  visitedPortIds: string[];
  nextTargetPortId: string | null;
  score: number;
  streak: number;
  lastPortTimeMs: number;
  finishTimeMs: number | null;
  rank: number | null;
  stars: number;
  connected: boolean;
  isKeyboard: boolean;
}

export interface RoomEvent {
  type: 'port_visited' | 'boost' | 'bump' | 'finish' | 'countdown_tick' | 'race_start' | 'race_reset';
  playerId?: string;
  portId?: string;
  portName?: string;
  points?: number;
  x?: number;
  z?: number;
  value?: number;
  streak?: number;
}

export interface RoomSnapshot {
  roomCode: string;
  levelId: number;
  isDailyMode: boolean;
  dailyChallenge: DailyChallengeInfo;
  phase: GamePhase;
  countdownSec: number;
  elapsedMs: number;
  expectedPlayers: number;
  leaderPlayerId: string | null;
  players: ShipState[];
  raftPositions: Array<{ id: string; x: number; z: number; angle: number }>;
  events: RoomEvent[];
  serverTimeMs: number;
}

export interface ScoreRecord {
  id: string;
  levelId: number;
  levelName: string;
  playerName: string;
  color: string;
  timeMs: number;
  portsVisited: number;
  totalPorts: number;
  score: number;
  stars: number;
  isDaily: boolean;
  dateKey: string;
}

export interface ClientToServerMessage {
  type:
    | 'host:join'
    | 'host:select_level'
    | 'host:start_race'
    | 'host:reset_race'
    | 'host:reset_room'
    | 'host:set_expected_players'
    | 'host:add_keyboard_player'
    | 'host:remove_player'
    | 'player:join'
    | 'player:input'
    | 'player:rename'
    | 'player:rejoin'
    | 'player:start_race'
    | 'player:select_level'
    | 'player:set_expected_players'
    | 'ping';
  roomCode?: string;
  levelId?: number;
  isDailyMode?: boolean;
  expectedPlayers?: number;
  playerId?: string;
  sessionToken?: string;
  hostToken?: string;
  name?: string;
  colorIndex?: number;
  steer?: number;
  throttle?: number;
  ts?: number;
}

export interface ServerToClientMessage {
  type: 'snapshot' | 'joined' | 'error' | 'pong' | 'feedback';
  snapshot?: RoomSnapshot;
  playerId?: string;
  sessionToken?: string;
  hostToken?: string;
  roomCode?: string;
  player?: ShipState;
  message?: string;
  ts?: number;
  feedback?: {
    kind: 'port' | 'boost' | 'bump' | 'finish' | 'start';
    points?: number;
    portName?: string;
    rank?: number;
  };
}
