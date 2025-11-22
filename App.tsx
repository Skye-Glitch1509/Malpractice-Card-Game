
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Syringe, Brain, HelpCircle, Play, Bot, ArrowUp, ChevronsUp, BarChart3, Terminal, Zap, Link, Repeat, AlignLeft, Users, Smartphone, Globe, Copy, Wifi, User } from 'lucide-react';
import { INITIAL_DIAGNOSES, INITIAL_TREATMENTS } from './constants';
import { CardType, CardData, GameState, ShowdownResult, Difficulty, ScoringFactor, GameMode, OnlineRole } from './types';
import { judgeShowdown, botSelectBestCard } from './services/geminiService';
import { connectionService } from './services/connectionService';
import { Card } from './components/Card';
import { Button } from './components/Button';
import { TutorialModal } from './components/TutorialModal';
import { MultiplayerLobby } from './components/MultiplayerLobby';

export default function App() {
  // --- State ---
  const [gameState, setGameState] = useState<GameState>(GameState.LOBBY);
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.SINGLE);
  const [showTutorial, setShowTutorial] = useState(false);
  const [hasPlayedFirstCard, setHasPlayedFirstCard] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.MEDIUM);
  
  // Decks
  const [diagnosisDeck, setDiagnosisDeck] = useState<CardData[]>([]);
  const [treatmentDeck, setTreatmentDeck] = useState<CardData[]>([]);
  
  // Gameplay
  const [currentDiagnosis, setCurrentDiagnosis] = useState<CardData | null>(null);
  
  // Hands & Selection
  const [hand, setHand] = useState<CardData[]>([]);
  const [opponentHand, setOpponentHand] = useState<CardData[]>([]);
  
  const [selectedTreatmentId, setSelectedTreatmentId] = useState<string | null>(null);
  const [opponentSelectedCard, setOpponentSelectedCard] = useState<CardData | null>(null);
  const [opponentSelectedId, setOpponentSelectedId] = useState<string | null>(null); 

  // Local MP Turn State
  const [localTurn, setLocalTurn] = useState<'P1' | 'INTERMISSION' | 'P2'>('P1');
  const [localP1Selection, setLocalP1Selection] = useState<CardData | null>(null);

  // Online State
  const [showMpLobby, setShowMpLobby] = useState(false);
  const [onlineRole, setOnlineRole] = useState<OnlineRole | null>(null);
  const [peerId, setPeerId] = useState<string>('');
  const [isConnected, setIsConnected] = useState(false);
  const [isWaitingForOpponent, setIsWaitingForOpponent] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  
  // Bot Brain (Single Player Only)
  const [botLearningLevel, setBotLearningLevel] = useState(0); 
  const [levelUpAmount, setLevelUpAmount] = useState<number | null>(null);

  // Results
  const [result, setResult] = useState<ShowdownResult | null>(null);
  const [playerScore, setPlayerScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);

  // --- Initialization ---
  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem('malpractice_tutorial_seen');
    if (!hasSeenTutorial) {
      setShowTutorial(true);
    }
    const hasPlayed = localStorage.getItem('malpractice_has_played');
    if (hasPlayed) {
      setHasPlayedFirstCard(true);
    }
  }, []);

  const handleCloseTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem('malpractice_tutorial_seen', 'true');
  };

  // --- Helpers ---
  const shuffle = (array: CardData[]) => {
    return array.sort(() => Math.random() - 0.5);
  };

  const drawCards = (deck: CardData[], count: number) => {
    const deckCopy = [...deck];
    const drawn = [];
    
    // If deck is empty, refill with initial
    if (deckCopy.length < count) {
      const refill = deck[0]?.type === CardType.DIAGNOSIS ? [...INITIAL_DIAGNOSES] : [...INITIAL_TREATMENTS];
      deckCopy.push(...refill);
    }

    for (let i = 0; i < count; i++) {
      if (deckCopy.length > 0) {
        const index = Math.floor(Math.random() * deckCopy.length);
        drawn.push(deckCopy[index]);
        deckCopy.splice(index, 1);
      }
    }
    return { drawn, remaining: deckCopy };
  };

  // --- Online Connection Handlers ---
  const handleHostGame = async () => {
    setOnlineRole(OnlineRole.HOST);
    setGameMode(GameMode.ONLINE);
    // Don't close lobby yet, wait for ID
    const id = await connectionService.init((id) => setPeerId(id));
    
    connectionService.listenForConnection(
      (conn) => {
        setIsConnected(true);
        setShowMpLobby(false); // Close lobby when connected
        startOnlineGameAsHost();
      },
      (data) => handleNetworkMessage(data),
      () => {
        setIsConnected(false);
        setGameState(GameState.LOBBY);
        alert('Opponent disconnected');
      }
    );
  };

  const handleJoinGame = async (hostId: string) => {
    if (!hostId) return;
    setOnlineRole(OnlineRole.CLIENT);
    setGameMode(GameMode.ONLINE);
    setIsConnecting(true);
    
    await connectionService.init((id) => setPeerId(id));
    
    connectionService.connect(
      hostId,
      () => {
        setIsConnected(true);
        setIsConnecting(false);
        setShowMpLobby(false);
      },
      (data) => handleNetworkMessage(data),
      () => {
        setIsConnected(false);
        setGameState(GameState.LOBBY);
        alert('Connection lost');
      }
    );
  };

  const cancelOnline = () => {
    setShowMpLobby(false);
    setOnlineRole(null);
    setPeerId('');
    setIsConnecting(false);
    connectionService.destroy();
  };

  const handleNetworkMessage = (msg: any) => {
    switch (msg.type) {
      case 'SYNC_START':
        setHand(msg.payload.hand);
        setCurrentDiagnosis(msg.payload.diagnosis);
        setGameState(GameState.PLAYING);
        setPlayerScore(0);
        setOpponentScore(0);
        break;
      case 'SYNC_ROUND':
        setHand(prev => [...prev, ...msg.payload.newCards]);
        setCurrentDiagnosis(msg.payload.diagnosis);
        setGameState(GameState.PLAYING);
        setResult(null);
        setSelectedTreatmentId(null);
        setOpponentSelectedCard(null);
        setIsWaitingForOpponent(false);
        break;
      case 'OPPONENT_MOVED':
        setOpponentSelectedId('HIDDEN'); 
        break;
      case 'PLAY_CARD':
        if (onlineRole === OnlineRole.HOST) {
          const clientCard = opponentHand.find(c => c.id === msg.payload.cardId);
          if (clientCard) {
            setOpponentSelectedCard(clientCard);
            setOpponentSelectedId(clientCard.id);
            setOpponentHand(prev => prev.filter(c => c.id !== clientCard.id));
          }
        }
        break;
      case 'SYNC_RESULT':
        setResult(msg.payload.result);
        setOpponentSelectedCard({ id: msg.payload.result.winningCardId, text: '...', type: CardType.TREATMENT });
        if (msg.payload.result.winner === 'PLAYER') setPlayerScore(s => s + 1);
        if (msg.payload.result.winner === 'BOT') setOpponentScore(s => s + 1); 
        setGameState(GameState.RESULT);
        break;
    }
  };

  // --- Game Logic ---

  const startOnlineGameAsHost = () => {
    const dDeck = shuffle([...INITIAL_DIAGNOSES]);
    const tDeck = shuffle([...INITIAL_TREATMENTS]);
    
    const { drawn: hostHand, remaining: r1 } = drawCards(tDeck, 10);
    const { drawn: clientHand, remaining: r2 } = drawCards(r1, 10);
    const { drawn: diag, remaining: r3 } = drawCards(dDeck, 1);

    setTreatmentDeck(r2);
    setDiagnosisDeck(r3);
    setHand(hostHand);
    setOpponentHand(clientHand);
    setCurrentDiagnosis(diag[0]);
    
    setGameState(GameState.PLAYING);
    setPlayerScore(0);
    setOpponentScore(0);

    connectionService.send({
      type: 'SYNC_START',
      payload: { hand: clientHand, diagnosis: diag[0], opponentName: 'Host' }
    });
  };

  const startGame = () => {
    if (gameMode === GameMode.ONLINE) {
      setShowMpLobby(true);
      return;
    }

    const dDeck = shuffle([...INITIAL_DIAGNOSES]);
    const tDeck = shuffle([...INITIAL_TREATMENTS]);
    
    const { drawn: p1Hand, remaining: remainingT } = drawCards(tDeck, 10);
    const { drawn: p2Hand, remaining: remainingT2 } = drawCards(remainingT, 10);
    const { drawn: firstD, remaining: remainingD } = drawCards(dDeck, 1);

    setTreatmentDeck(remainingT2);
    setDiagnosisDeck(remainingD);
    setHand(p1Hand);
    setOpponentHand(p2Hand); 
    setCurrentDiagnosis(firstD[0]);
    
    setGameState(GameState.PLAYING);
    setPlayerScore(0);
    setOpponentScore(0);
    setLocalTurn('P1');
    setLocalP1Selection(null);
    setOpponentSelectedId(null);
    setOpponentSelectedCard(null);

    if (gameMode === GameMode.SINGLE) {
      let initialIQ = 40;
      switch (difficulty) {
        case Difficulty.EASY: initialIQ = 10; break;
        case Difficulty.MEDIUM: initialIQ = 40; break;
        case Difficulty.HARD: initialIQ = 75; break;
      }
      setBotLearningLevel(initialIQ);
    }
  };

  const nextRound = () => {
    setGameState(GameState.PLAYING);
    setResult(null);
    setSelectedTreatmentId(null);
    setOpponentSelectedCard(null);
    setOpponentSelectedId(null);
    setLevelUpAmount(null);
    setLocalP1Selection(null);
    setLocalTurn('P1');

    if (gameMode === GameMode.ONLINE) {
      if (onlineRole === OnlineRole.HOST) {
        const { drawn: hNew, remaining: r1 } = drawCards(treatmentDeck, 1);
        const { drawn: cNew, remaining: r2 } = drawCards(r1, 1);
        const { drawn: dNew, remaining: r3 } = drawCards(diagnosisDeck, 1);
        
        setHand(prev => [...prev, ...hNew]);
        setOpponentHand(prev => [...prev, ...cNew]); 
        setTreatmentDeck(r3); 
        setDiagnosisDeck(r3);
        setCurrentDiagnosis(dNew[0]);
        
        connectionService.send({
          type: 'SYNC_ROUND',
          payload: { newCards: cNew, diagnosis: dNew[0] }
        });
      } else {
        setIsWaitingForOpponent(false);
      }
      return;
    }

    const playerNeeded = 10 - hand.length;
    const opponentNeeded = 10 - opponentHand.length;
    let currentDeck = [...treatmentDeck];
    let pNew: CardData[] = [], oNew: CardData[] = [];

    if (playerNeeded > 0) {
      const d1 = drawCards(currentDeck, playerNeeded);
      pNew = d1.drawn;
      currentDeck = d1.remaining;
    }
    if (opponentNeeded > 0) {
      const d2 = drawCards(currentDeck, opponentNeeded);
      oNew = d2.drawn;
      currentDeck = d2.remaining;
    }

    setHand(prev => [...prev, ...pNew]);
    setOpponentHand(prev => [...prev, ...oNew]);
    setTreatmentDeck(currentDeck);

    const { drawn, remaining: remainingD } = drawCards(diagnosisDeck, 1);
    setCurrentDiagnosis(drawn[0]);
    setDiagnosisDeck(remainingD);
  };

  const confirmSelection = async () => {
    if (!selectedTreatmentId || !currentDiagnosis) return;

    if (!hasPlayedFirstCard) {
        setHasPlayedFirstCard(true);
        localStorage.setItem('malpractice_has_played', 'true');
    }

    if (gameMode === GameMode.SINGLE) {
      const playerCard = hand.find(c => c.id === selectedTreatmentId);
      if (!playerCard) return;

      setGameState(GameState.JUDGING);
      setHand(prev => prev.filter(c => c.id !== selectedTreatmentId));

      const bCard = await botSelectBestCard(currentDiagnosis.text, opponentHand, botLearningLevel);
      setOpponentSelectedCard(bCard);
      setOpponentHand(prev => prev.filter(c => c.id !== bCard.id));
      
      setGameState(GameState.REVEAL);
      const showdownResult = await judgeShowdown(currentDiagnosis.text, playerCard, bCard);
      finalizeResult(showdownResult);
    }
    else if (gameMode === GameMode.LOCAL) {
      if (localTurn === 'P1') {
        const p1Card = hand.find(c => c.id === selectedTreatmentId);
        if (!p1Card) return;
        setLocalP1Selection(p1Card);
        setHand(prev => prev.filter(c => c.id !== selectedTreatmentId));
        setLocalTurn('INTERMISSION');
        setSelectedTreatmentId(null);
      } else if (localTurn === 'P2') {
        const p2Card = opponentHand.find(c => c.id === selectedTreatmentId);
        if (!p2Card) return;
        setOpponentSelectedCard(p2Card);
        setOpponentHand(prev => prev.filter(c => c.id !== selectedTreatmentId));
        setGameState(GameState.JUDGING);
        setTimeout(async () => {
          setGameState(GameState.REVEAL);
          if (localP1Selection) {
            const res = await judgeShowdown(currentDiagnosis.text, localP1Selection, p2Card);
            res.comment = res.comment.replace('Dr. Bot', 'Player 2').replace('The calculator', 'Player 2');
            if (res.winner === 'BOT') res.winner = 'BOT'; 
            finalizeResult(res);
          }
        }, 500);
      }
    }
    else if (gameMode === GameMode.ONLINE) {
      if (onlineRole === OnlineRole.CLIENT) {
        connectionService.send({ type: 'PLAY_CARD', payload: { cardId: selectedTreatmentId } });
        setHand(prev => prev.filter(c => c.id !== selectedTreatmentId));
        setIsWaitingForOpponent(true);
      } else {
        const hostCard = hand.find(c => c.id === selectedTreatmentId);
        setHand(prev => prev.filter(c => c.id !== selectedTreatmentId));
        setIsWaitingForOpponent(true);
        connectionService.send({ type: 'OPPONENT_MOVED', payload: {} });
        if (opponentSelectedCard) {
           triggerOnlineShowdown(hostCard!, opponentSelectedCard);
        }
      }
    }
  };

  const triggerOnlineShowdown = async (hostCard: CardData, clientCard: CardData) => {
    setGameState(GameState.JUDGING);
    connectionService.send({ type: 'OPPONENT_MOVED', payload: {} }); 
    
    setTimeout(async () => {
        setGameState(GameState.REVEAL);
        const res = await judgeShowdown(currentDiagnosis!.text, hostCard, clientCard);
        res.comment = res.comment.replace('Dr. Bot', 'Player 2');
        finalizeResult(res);
        connectionService.send({ type: 'SYNC_RESULT', payload: { result: res } });
    }, 1000);
  };

  useEffect(() => {
     if (gameMode === GameMode.ONLINE && onlineRole === OnlineRole.HOST) {
        if (localP1Selection && opponentSelectedCard && gameState === GameState.PLAYING) {
            triggerOnlineShowdown(localP1Selection, opponentSelectedCard);
        }
     }
  }, [localP1Selection, opponentSelectedCard]);

  const finalizeResult = (res: ShowdownResult) => {
    setResult(res);
    setGameState(GameState.RESULT);

    let iqGain = 0;
    if (res.winner === 'PLAYER') {
      setPlayerScore(prev => prev + 1);
      iqGain = 15;
    } else if (res.winner === 'BOT') { 
      setOpponentScore(prev => prev + 1);
      iqGain = 5;
    }

    if (gameMode === GameMode.SINGLE && iqGain > 0) {
      setBotLearningLevel(prev => {
        const newLevel = Math.min(100, prev + iqGain);
        if (newLevel > prev) {
            setLevelUpAmount(iqGain);
            setTimeout(() => setLevelUpAmount(null), 3000);
        }
        return newLevel;
      });
    }
  };

  const renderLobby = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center bg-black text-white relative overflow-hidden">
       <TutorialModal isOpen={showTutorial} onClose={handleCloseTutorial} />
       
       <AnimatePresence>
          {showMpLobby && (
            <MultiplayerLobby 
               onHost={handleHostGame}
               onJoin={handleJoinGame}
               onCancel={cancelOnline}
               peerId={peerId}
               isConnecting={isConnecting}
               isWaiting={isWaitingForOpponent}
            />
          )}
       </AnimatePresence>
       
       <div className="max-w-2xl w-full space-y-8 z-10">
         <div className="inline-block p-8 bg-white rounded-[2rem] rotate-3 mb-6 shadow-[0_0_100px_rgba(255,255,255,0.1)]">
            <h1 className="text-6xl md:text-8xl font-black text-black tracking-tighter leading-[0.8]">
             MAL<br/>PRAC<br/>TICE
            </h1>
         </div>
         
         <div className="flex flex-col gap-4 items-center animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
              <button 
                onClick={() => setGameMode(GameMode.SINGLE)}
                className={clsx("p-6 rounded-2xl border-2 flex flex-col items-center gap-3 transition-all", gameMode === GameMode.SINGLE ? "bg-white text-black border-white scale-105 shadow-xl" : "bg-zinc-900 border-zinc-800 text-gray-400 hover:border-gray-600")}
              >
                  <User className="w-8 h-8" />
                  <span className="font-black uppercase tracking-widest">Single Player</span>
              </button>
              <button 
                onClick={() => setGameMode(GameMode.LOCAL)}
                className={clsx("p-6 rounded-2xl border-2 flex flex-col items-center gap-3 transition-all", gameMode === GameMode.LOCAL ? "bg-white text-black border-white scale-105 shadow-xl" : "bg-zinc-900 border-zinc-800 text-gray-400 hover:border-gray-600")}
              >
                  <Smartphone className="w-8 h-8" />
                  <span className="font-black uppercase tracking-widest">Local 1v1</span>
              </button>
              <button 
                onClick={() => setGameMode(GameMode.ONLINE)}
                className={clsx("p-6 rounded-2xl border-2 flex flex-col items-center gap-3 transition-all", gameMode === GameMode.ONLINE ? "bg-white text-black border-white scale-105 shadow-xl" : "bg-zinc-900 border-zinc-800 text-gray-400 hover:border-gray-600")}
              >
                  <Globe className="w-8 h-8" />
                  <span className="font-black uppercase tracking-widest">Online 1v1</span>
              </button>
            </div>

            <div className="min-h-[100px] flex items-center justify-center w-full">
              {gameMode === GameMode.SINGLE && (
                  <div className="flex flex-col items-center gap-4">
                    <div className="flex bg-zinc-900/80 p-1 rounded-full border border-white/10">
                      {Object.values(Difficulty).map((d) => (
                        <button key={d} onClick={() => setDifficulty(d)} className={clsx("px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider", difficulty === d ? "bg-white text-black" : "text-gray-500")}>
                          {d}
                        </button>
                      ))}
                    </div>
                    <Button onClick={startGame}>START GAME</Button>
                  </div>
              )}

              {gameMode === GameMode.LOCAL && (
                  <div className="flex flex-col items-center gap-2">
                      <p className="text-sm text-gray-400 max-w-xs">Pass the device between two players.</p>
                      <Button onClick={startGame}>START LOCAL MATCH</Button>
                  </div>
              )}

              {gameMode === GameMode.ONLINE && (
                  <div className="flex gap-4">
                      <Button onClick={() => setShowMpLobby(true)} className="w-full bg-blue-600 hover:bg-blue-500">
                         <Wifi className="w-4 h-4 mr-2"/> OPEN MULTIPLAYER LOBBY
                      </Button>
                  </div>
              )}
            </div>
         </div>

         <button onClick={() => setShowTutorial(true)} className="text-gray-500 hover:text-white flex items-center gap-2 text-xs uppercase tracking-widest font-bold">
            <HelpCircle className="w-4 h-4" /> How to play
         </button>
       </div>
    </div>
  );

  const renderGame = () => {
    let visibleHand = hand;
    let isMyTurn = true;
    let playerName = "You";
    let opponentName = gameMode === GameMode.SINGLE ? "Dr. Bot" : "Player 2";

    if (gameMode === GameMode.LOCAL) {
        if (localTurn === 'P1') {
            visibleHand = hand;
            playerName = "Player 1";
        } else {
            visibleHand = opponentHand;
            playerName = "Player 2";
            opponentName = "Player 1";
            isMyTurn = true;
        }
    } else if (gameMode === GameMode.ONLINE) {
        isMyTurn = !isWaitingForOpponent;
        playerName = onlineRole === OnlineRole.HOST ? "Host" : "Client";
        opponentName = onlineRole === OnlineRole.HOST ? "Client" : "Host";
    }

    return (
    <div className="flex flex-col h-screen max-h-screen overflow-hidden bg-[#1a1a1a]">
      <TutorialModal isOpen={showTutorial} onClose={handleCloseTutorial} />

      <header className="flex-none h-16 bg-black flex items-center justify-between px-4 md:px-6 border-b border-white/10 z-20">
        <div className="flex items-center gap-3">
          <div className="bg-white text-black text-xs font-black px-2 py-1 rounded">MALPRACTICE</div>
          
          {gameMode === GameMode.SINGLE && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 relative">
                <AnimatePresence>
                    {levelUpAmount !== null && (
                        <motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:-20}} exit={{opacity:0}} className="absolute -top-2 right-0 text-pink-500 font-black text-xs flex items-center">
                            <ChevronsUp className="w-3 h-3 mr-1" /> +{levelUpAmount}%
                        </motion.div>
                    )}
                </AnimatePresence>
                <Brain className="w-3 h-3 text-gray-500" />
                <div className="w-20 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-pink-500 transition-all duration-1000" style={{ width: `${botLearningLevel}%` }} />
                </div>
            </div>
          )}
          
          {gameMode !== GameMode.SINGLE && (
             <div className="px-2 py-0.5 bg-blue-900/50 border border-blue-500/30 text-blue-300 text-[10px] font-bold uppercase rounded">
                {gameMode} {gameMode === GameMode.ONLINE && (onlineRole === OnlineRole.HOST ? '(HOST)' : '(CLIENT)')}
             </div>
          )}
        </div>

        <div className="flex items-center gap-4">
             <div className="flex flex-col items-end">
                <span className="text-[10px] text-gray-500 uppercase font-bold">{gameMode === GameMode.LOCAL ? 'Player 1' : 'You'}</span>
                <span className="font-mono font-bold text-blue-400">{playerScore}</span>
             </div>
             <div className="h-8 w-[1px] bg-white/10" />
             <div className="flex flex-col items-start">
                <span className="text-[10px] text-gray-500 uppercase font-bold">{opponentName}</span>
                <span className="font-mono font-bold text-red-400">{opponentScore}</span>
             </div>
        </div>
      </header>

      <div className="flex-1 relative flex flex-col items-center p-4 overflow-y-auto bg-[#111]">
        
        <div className="mt-4 mb-8 flex flex-col items-center gap-2 z-10">
          <span className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Diagnosis</span>
          <div className="w-[240px] md:w-[280px] shadow-[0_0_30px_rgba(0,0,0,0.5)]">
             {currentDiagnosis && <Card data={currentDiagnosis} disabled />}
          </div>
        </div>

        <div className="w-full max-w-5xl mx-auto grid grid-cols-2 gap-4 md:gap-12 items-start relative pb-32">
            <div className="flex flex-col items-center gap-4">
               <span className="text-xs font-black uppercase tracking-widest text-blue-500">
                  {gameMode === GameMode.LOCAL ? 'Player 1' : 'You'}
               </span>
               <div className="relative w-[160px] md:w-[200px] aspect-[63/88]">
                   <AnimatePresence>
                     { (selectedTreatmentId || localP1Selection) ? (
                        <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} className="w-full h-full">
                           <Card 
                             data={localP1Selection || visibleHand.find(c => c.id === selectedTreatmentId)}
                             disabled
                             className={clsx("shadow-2xl", result?.winner === 'PLAYER' && "ring-4 ring-blue-500")}
                           />
                        </motion.div>
                     ) : (
                        <div className="w-full h-full border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center bg-white/5">
                            <span className="text-white/20 font-bold text-sm">Select</span>
                        </div>
                     )}
                   </AnimatePresence>
               </div>
            </div>

            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
                <div className="bg-black border border-white/20 rounded-full w-10 h-10 flex items-center justify-center text-xs font-black italic text-gray-500">VS</div>
            </div>

            <div className="flex flex-col items-center gap-4">
               <span className="text-xs font-black uppercase tracking-widest text-red-500">{opponentName}</span>
               <div className="relative w-[160px] md:w-[200px] aspect-[63/88]">
                  <AnimatePresence>
                     {(opponentSelectedCard || opponentSelectedId || (gameMode === GameMode.SINGLE && gameState !== GameState.PLAYING)) ? (
                        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="w-full h-full">
                           {(gameState === GameState.REVEAL || gameState === GameState.RESULT) && opponentSelectedCard ? (
                              <Card 
                                data={opponentSelectedCard} 
                                disabled 
                                className={clsx("shadow-2xl", result?.winner === 'BOT' && "ring-4 ring-red-500")}
                              />
                           ) : (
                              <Card isFaceDown />
                           )}
                        </motion.div>
                     ) : (
                        <div className="w-full h-full border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center bg-white/5">
                             {gameMode === GameMode.ONLINE && isWaitingForOpponent ? (
                                <span className="text-white/20 font-bold text-xs animate-pulse text-center px-2">Waiting for Opponent...</span>
                             ) : (
                                <div className="w-8 h-8 border-2 border-red-500/30 rounded-full" />
                             )}
                        </div>
                     )}
                  </AnimatePresence>
               </div>
            </div>
        </div>

        <AnimatePresence>
           {gameMode === GameMode.LOCAL && localTurn === 'INTERMISSION' && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center text-center p-8">
                  <Smartphone className="w-16 h-16 text-blue-500 mb-6 animate-pulse" />
                  <h2 className="text-3xl font-black uppercase text-white mb-2">Pass the Device</h2>
                  <p className="text-gray-400 mb-8">Hand the game to <span className="text-blue-400 font-bold">Player 2</span></p>
                  <Button onClick={() => setLocalTurn('P2')} className="py-4 px-12 text-xl">I am Player 2</Button>
              </motion.div>
           )}

           {gameMode === GameMode.ONLINE && isWaitingForOpponent && !result && (
              <motion.div initial={{y:50, opacity:0}} animate={{y:0, opacity:1}} className="absolute bottom-32 bg-zinc-800 border border-white/10 px-6 py-3 rounded-full flex items-center gap-3">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-ping" />
                  <span className="text-sm font-bold text-gray-300">Waiting for {opponentName}...</span>
              </motion.div>
           )}

           {gameState === GameState.RESULT && result && (
              <motion.div initial={{y:"100%"}} animate={{y:0}} className="absolute bottom-0 left-0 right-0 bg-zinc-900 border-t border-white/10 p-6 z-50 rounded-t-3xl shadow-2xl">
                 <div className="max-w-lg mx-auto flex flex-col items-center text-center">
                    <div className={clsx("px-4 py-1 rounded-full mb-4 text-white font-black uppercase text-xs", result.winner === 'PLAYER' ? 'bg-blue-600' : 'bg-red-600')}>
                      {result.winner === 'PLAYER' ? (gameMode === GameMode.LOCAL ? 'Player 1 Wins' : 'You Win') : (gameMode === GameMode.LOCAL ? 'Player 2 Wins' : 'Opponent Wins')}
                    </div>
                    <p className="text-xl font-bold mb-6 text-white">"{result.comment}"</p>
                    <div className="w-full bg-black/40 rounded-lg border border-white/10 p-4 mb-6 text-left">
                        <div className="flex items-center gap-2 mb-2">
                             <Terminal className="w-3 h-3 text-gray-500" />
                             <span className="text-xs font-black text-gray-500 tracking-widest uppercase">Judge's Log</span>
                        </div>
                        <p className="text-xs font-mono text-gray-300 mb-3">{result.reasoning}</p>
                        <div className="flex flex-wrap gap-2">
                             {result.winnerFactors?.map((f, i) => (
                                <div key={i} className="px-2 py-1 bg-white/5 border border-white/10 rounded text-[10px] text-gray-300 font-bold">
                                    {f.label}
                                </div>
                             ))}
                        </div>
                    </div>
                    <Button onClick={nextRound} className="w-full bg-white text-black font-black uppercase">Next Round</Button>
                 </div>
              </motion.div>
           )}
        </AnimatePresence>
      </div>

      <div className="flex-none bg-[#0a0a0a] border-t border-white/10 p-4 pb-8 z-30 relative">
         <AnimatePresence>
            {gameState === GameState.PLAYING && selectedTreatmentId && isMyTurn && (
                <motion.div initial={{y:100}} animate={{y:0}} exit={{y:100}} className="absolute -top-24 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
                    {!hasPlayedFirstCard && <div className="bg-blue-600 text-white text-xs font-bold py-1 px-3 rounded-full mb-2 animate-bounce">Confirm Selection!</div>}
                    <Button onClick={() => {
                        if (gameMode === GameMode.ONLINE && onlineRole === OnlineRole.HOST) {
                            setLocalP1Selection(hand.find(c => c.id === selectedTreatmentId) || null);
                        }
                        confirmSelection();
                    }} className="bg-white text-black py-3 px-8 font-black uppercase shadow-xl ring-4 ring-black/50">Play Card</Button>
                </motion.div>
            )}
         </AnimatePresence>

         <div className="max-w-screen-2xl mx-auto">
            <h3 className="text-white/40 font-black uppercase tracking-widest text-xs mb-3 ml-1">{playerName}'s Hand</h3>
            <div className="overflow-x-auto pb-4 no-scrollbar">
                <div className="flex gap-3 min-w-max px-2">
                    {visibleHand.map((card) => (
                        <div key={card.id} className="w-[140px] md:w-[160px] shrink-0">
                            <Card 
                                data={card}
                                onClick={() => isMyTurn && gameState === GameState.PLAYING && setSelectedTreatmentId(card.id)}
                                isSelected={selectedTreatmentId === card.id}
                                disabled={!isMyTurn || gameState !== GameState.PLAYING}
                            />
                        </div>
                    ))}
                </div>
            </div>
         </div>
      </div>
    </div>
    );
  };

  return <>{gameState === GameState.LOBBY ? renderLobby() : renderGame()}</>;
}
