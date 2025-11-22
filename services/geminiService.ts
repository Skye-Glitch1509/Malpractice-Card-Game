
import { CardData, ShowdownResult, CardType, ScoringFactor } from '../types';

// --- Local "Machine Learning" / Heuristic Engine ---

// 1. Knowledge Base: Simple word associations (Thematic Vectors)
const THEMES: Record<string, string[]> = {
  death: ['death', 'dead', 'die', 'kill', 'murder', 'suicide', 'funeral', 'morgue', 'autopsy', 'flatline', 'euthanasia', 'angel', 'heaven'],
  sex: ['sex', 'viagra', 'boner', 'condom', 'pregnant', 'birth', 'fetus', 'sperm', 'nurse', 'bed', 'touch', 'love', 'porn'],
  gross: ['vomit', 'poop', 'urine', 'blood', 'pus', 'smell', 'sticky', 'moist', 'smegma', 'fist', 'seizure', 'leak'],
  medical: ['doctor', 'nurse', 'surgery', 'hospital', 'medication', 'drug', 'scalpel', 'iv', 'pulse', 'x-ray', 'insurance', 'malpractice', 'bill'],
  admin: ['bill', 'insurance', 'debt', 'lawyer', 'hipaa', 'money', 'cost', 'wait', 'form', 'admin', 'committee'],
  pain: ['scream', 'hurt', 'agony', 'pain', 'tear', 'cry', 'suffer', 'torture']
};

// Words that inherently make a card "stronger" in CAH style games
const SHOCK_WORDS = new Set([
  'death', 'kill', 'sex', 'cancer', 'racist', 'nazi', 'poop', 'fetus', 'lobotomy', 
  'fentanyl', 'cocaine', 'bleach', 'terrorist', 'aids', '9/11'
]);

// Stop words to ignore during tokenization
const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'is', 'in', 'at', 'of', 'for', 'to', 'with', 'my', 'your', 'it', 'that', 'on', 'by', 'be']);

// Helper: Clean and tokenize text
const tokenize = (text: string): string[] => {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
};

// Helper: Detect themes in a list of tokens
const detectThemes = (tokens: string[]): Set<string> => {
  const detected = new Set<string>();
  tokens.forEach(token => {
    for (const [theme, keywords] of Object.entries(THEMES)) {
      if (keywords.some(k => token.includes(k))) detected.add(theme);
    }
  });
  return detected;
};

/**
 * Core Scoring Algorithm
 * Simulates an "AI Judge" by calculating semantic distance and humor potential.
 */
const calculateScore = (diagnosisText: string, treatmentText: string): { score: number, factors: ScoringFactor[] } => {
  let score = 0;
  const factors: ScoringFactor[] = [];
  
  const diagTokens = tokenize(diagnosisText);
  const treatTokens = tokenize(treatmentText);
  
  const diagThemes = detectThemes(diagTokens);
  const treatThemes = detectThemes(treatTokens);

  // 1. Context Matching (Token Overlap)
  // e.g. Diagnosis "insurance" + Treatment "debt"
  diagTokens.forEach(dt => {
    if (treatTokens.some(tt => tt.includes(dt) || dt.includes(tt))) {
      score += 5; // Direct word match is usually funny or ironic
      factors.push({ label: `Word Match: "${dt}"`, type: 'WORD', score: 5 });
    }
  });

  // 2. Thematic Synergy
  // e.g. Gross diagnosis + Gross treatment
  diagThemes.forEach(theme => {
    if (treatThemes.has(theme)) {
      score += 3;
      factors.push({ label: `Theme: ${theme.toUpperCase()}`, type: 'THEME', score: 3 });
    }
  });

  // 3. Cross-Theme Irony (Hardcoded "Funny" interactions)
  // e.g. Pain + Admin (Bureaucracy causing pain) is funny
  if (diagThemes.has('pain') && treatThemes.has('admin')) {
    score += 4;
    factors.push({ label: 'Irony: Pain vs Admin', type: 'IRONY', score: 4 });
  }
  if (diagThemes.has('medical') && treatThemes.has('sex')) {
    score += 4;
    factors.push({ label: 'Trope: Medical + Sex', type: 'IRONY', score: 4 });
  }
  if (diagThemes.has('death') && treatThemes.has('admin')) {
    score += 5;
    factors.push({ label: 'Satire: Death + Admin', type: 'IRONY', score: 5 });
  }

  // 4. Shock Value (Base Humor)
  let hasShock = false;
  treatTokens.forEach(token => {
    if (SHOCK_WORDS.has(token)) {
      score += 2;
      hasShock = true;
    }
  });
  if (hasShock) {
    factors.push({ label: 'Shock Value', type: 'SHOCK', score: 2 });
  }

  // 5. Rhythm / Length Contrast
  const diagLen = diagnosisText.split(' ').length;
  const treatLen = treatmentText.split(' ').length;
  
  // Short setup -> Long punchline is often funny
  if (diagLen < 6 && treatLen > 8) {
    score += 2;
    factors.push({ label: 'Long Punchline', type: 'FLOW', score: 2 });
  }
  // Long setup -> Short punchline (anti-climax)
  if (diagLen > 12 && treatLen < 4) {
    score += 2;
    factors.push({ label: 'Anti-Climax', type: 'FLOW', score: 2 });
  }

  // 6. Random Noise (Subjectivity)
  // Ensures the bot isn't 100% deterministic
  const noise = Math.random() * 3;
  score += noise;
  // We don't push noise to factors unless we want to show "Chaos Factor"
  // factors.push({ label: 'Chaos Factor', type: 'ENTROPY', score: noise });

  return { score, factors };
};

// --- Service Methods ---

export const botSelectBasicStrategy = (diagnosis: string, botHand: CardData[]): CardData => {
  return botSelectBestCardSync(diagnosis, botHand);
};

const botSelectBestCardSync = (diagnosis: string, botHand: CardData[]): CardData => {
  const scoredHand = botHand.map(card => ({
    card,
    result: calculateScore(diagnosis, card.text)
  }));

  // Sort descending
  scoredHand.sort((a, b) => b.result.score - a.result.score);

  // Return the best one
  return scoredHand[0].card;
};

export const botSelectBestCard = async (
  diagnosis: string,
  botHand: CardData[],
  intelligence: number = 100 
): Promise<CardData> => {
  
  // Simulating "Thinking" delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  // If intelligence is low, act randomly
  const roll = Math.random() * 100;
  
  if (roll > intelligence) {
    // Dumb move
    return botHand[Math.floor(Math.random() * botHand.length)];
  }

  // Smart move
  return botSelectBestCardSync(diagnosis, botHand);
};

const JUDGE_COMMENTS = {
  player_crush: [
    "That was darker than my coffee. Point to the human.",
    "I think I need to report you to HR. You win.",
    "Disgusting. I love it.",
    "Finally, some actual malpractice.",
    "Dr. Bot malfunctioned. You win."
  ],
  player_narrow: [
    "Close call, but the human was slightly more twisted.",
    "I flipped a coin. You won.",
    "Dr. Bot was too clinical. You had... flair.",
    "Barely funny, but better than the machine."
  ],
  bot_crush: [
    "Dr. Bot is teaching a masterclass in cynicism.",
    "You should be embarrassed. The calculator is funnier than you.",
    "Dr. Bot wins. Please leave my office.",
    "Pure efficiency. Bot takes the point."
  ],
  bot_narrow: [
    "The algorithm edged you out.",
    "Robots: 1, Humans: 0. Try harder.",
    "Dr. Bot's logic was undeniable.",
    "Meh. Bot wins by a hair."
  ],
  tie: [
    "You both disappoint me. No points.",
    "Terrible. Just terrible.",
    "I'm drunk. It's a tie."
  ]
};

export const judgeShowdown = async (
  diagnosis: string,
  playerCard: CardData,
  botCard: CardData
): Promise<ShowdownResult> => {
  
  // Simulate "Reading" time
  await new Promise(resolve => setTimeout(resolve, 1500));

  const playerResult = calculateScore(diagnosis, playerCard.text);
  const botResult = calculateScore(diagnosis, botCard.text);

  const playerScore = playerResult.score;
  const botScore = botResult.score;

  let winner: 'PLAYER' | 'BOT' | 'TIE' = 'TIE';
  let comment = "";

  const diff = playerScore - botScore;

  // Determine Winner and Select Comment
  if (Math.abs(diff) < 1.5) {
    // Tie / Narrow
    if (diff > 0) {
      winner = 'PLAYER';
      comment = getRandom(JUDGE_COMMENTS.player_narrow);
    } else if (diff < 0) {
      winner = 'BOT';
      comment = getRandom(JUDGE_COMMENTS.bot_narrow);
    } else {
      winner = 'TIE';
      comment = getRandom(JUDGE_COMMENTS.tie);
    }
  } else {
    // Blowout
    if (diff > 0) {
      winner = 'PLAYER';
      comment = getRandom(JUDGE_COMMENTS.player_crush);
    } else {
      winner = 'BOT';
      comment = getRandom(JUDGE_COMMENTS.bot_crush);
    }
  }

  // Generate Reasoning Factors for the winner
  let winnerFactors: ScoringFactor[] = [];
  let reasoning = "";

  if (winner === 'PLAYER') {
    winnerFactors = playerResult.factors;
    reasoning = `HUMAN SENTIENCE DETECTED. Factors: ${winnerFactors.map(f => f.label).join(', ')}`;
  } else if (winner === 'BOT') {
    winnerFactors = botResult.factors;
    reasoning = `ALGORITHM OPTIMIZED. Factors: ${winnerFactors.map(f => f.label).join(', ')}`;
  } else {
    reasoning = "ANALYSIS INCONCLUSIVE. Both subjects failed to impress.";
  }
  
  // Fallback if factors empty but not a tie
  if (winner !== 'TIE' && winnerFactors.length === 0) {
      winnerFactors.push({ label: 'Chaos Factor', type: 'ENTROPY', score: 1 });
      reasoning = "ANALYSIS: Sheer dumb luck.";
  }

  return {
    winner,
    comment,
    playerScore: Math.min(10, Math.floor(playerScore)), 
    botScore: Math.min(10, Math.floor(botScore)),
    winningCardId: winner === 'PLAYER' ? playerCard.id : (winner === 'BOT' ? botCard.id : ''),
    reasoning,
    winnerFactors: winnerFactors.sort((a, b) => b.score - a.score) // Best reasons first
  };
};

function getRandom(arr: string[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}
