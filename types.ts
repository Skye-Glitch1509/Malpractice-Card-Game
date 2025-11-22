
export enum CardType {
  DIAGNOSIS = 'DIAGNOSIS',
  TREATMENT = 'TREATMENT',
}

export interface CardData {
  id: string;
  text: string;
  type: CardType;
}

export interface ScoringFactor {
  label: string;
  type: 'THEME' | 'WORD' | 'IRONY' | 'SHOCK' | 'FLOW' | 'ENTROPY';
  score: number;
}

export interface ShowdownResult {
  winner: 'PLAYER' | 'BOT' | 'TIE'; // BOT is reused as "OPPONENT" in MP
  comment: string;
  playerScore: number;
  botScore: number;
  winningCardId: string;
  reasoning?: string;
  winnerFactors?: ScoringFactor[];
}

export enum GameState {
  LOBBY = 'LOBBY',
  PLAYING = 'PLAYING',
  JUDGING = 'JUDGING',
  REVEAL = 'REVEAL',
  RESULT = 'RESULT',
}

export interface TutorialStep {
  title: string;
  description: string;
  icon: 'skull' | 'cards' | 'bot';
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

// --- Multiplayer Types ---

export enum GameMode {
  SINGLE = 'SINGLE',
  LOCAL = 'LOCAL',
  ONLINE = 'ONLINE',
}

export enum OnlineRole {
  HOST = 'HOST',
  CLIENT = 'CLIENT',
}

export type NetworkMessage = 
  | { type: 'SYNC_START'; payload: { hand: CardData[]; diagnosis: CardData; opponentName: string } }
  | { type: 'SYNC_ROUND'; payload: { newCards: CardData[]; diagnosis: CardData } }
  | { type: 'OPPONENT_MOVED'; payload: {} }
  | { type: 'PLAY_CARD'; payload: { cardId: string } }
  | { type: 'SYNC_RESULT'; payload: { result: ShowdownResult } }
  | { type: 'RESTART'; payload: {} };
