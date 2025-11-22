
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wifi, Plus, Users, ArrowRight, Copy, RefreshCw, Server, X, Lock } from 'lucide-react';
import { Button } from './Button';
import clsx from 'clsx';

interface MultiplayerLobbyProps {
  onHost: () => void;
  onJoin: (id: string) => void;
  onCancel: () => void;
  peerId: string | null;
  isConnecting: boolean;
  isWaiting: boolean;
}

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  onHost,
  onJoin,
  onCancel,
  peerId,
  isConnecting,
  isWaiting,
}) => {
  const [activeTab, setActiveTab] = useState<'BROWSE' | 'HOST'>('BROWSE');
  const [joinId, setJoinId] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [fakeServers, setFakeServers] = useState<any[]>([]);

  // Simulate scanning for servers
  useEffect(() => {
    if (activeTab === 'BROWSE') {
      setIsScanning(true);
      setFakeServers([]);
      
      const timer = setTimeout(() => {
        setIsScanning(false);
        // Generate some "Full" servers to make the world feel alive
        setFakeServers([
          { name: "Dr. House's Clinic", ping: 45, players: '2/2', locked: true },
          { name: "Surgical Theater A", ping: 120, players: '2/2', locked: true },
          { name: "ICU Unit 4", ping: 32, players: '2/2', locked: true },
        ]);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl bg-[#121212] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row h-[600px]">
        
        {/* Sidebar */}
        <div className="w-full md:w-64 bg-black/50 border-r border-white/10 p-6 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-8">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="font-black text-white uppercase tracking-wider text-sm">NetCode</h2>
                <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-[10px] text-green-500 font-bold uppercase">Online</span>
                </div>
              </div>
            </div>

            <nav className="space-y-2">
              <button 
                onClick={() => setActiveTab('BROWSE')}
                className={clsx(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all",
                  activeTab === 'BROWSE' ? "bg-white text-black shadow-lg" : "text-gray-400 hover:bg-white/5"
                )}
              >
                <Server className="w-4 h-4" />
                Server Browser
              </button>
              <button 
                onClick={() => { setActiveTab('HOST'); onHost(); }}
                className={clsx(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all",
                  activeTab === 'HOST' ? "bg-white text-black shadow-lg" : "text-gray-400 hover:bg-white/5"
                )}
              >
                <Plus className="w-4 h-4" />
                Host Game
              </button>
            </nav>
          </div>

          <button 
            onClick={onCancel}
            className="flex items-center gap-2 text-gray-500 hover:text-red-400 text-xs font-bold uppercase tracking-widest transition-colors"
          >
            <X className="w-4 h-4" /> Exit Lobby
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 bg-[#1a1a1a] p-8 overflow-y-auto relative">
          
          {/* BROWSE TAB */}
          {activeTab === 'BROWSE' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-black text-white uppercase tracking-widest">Available Operations</h3>
                <button 
                   onClick={() => setActiveTab('BROWSE')} // Re-trigger effect
                   className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors"
                >
                  <RefreshCw className={clsx("w-4 h-4", isScanning && "animate-spin")} />
                </button>
              </div>

              {/* Direct Connect Box */}
              <div className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 border border-white/10 p-6 rounded-xl space-y-4">
                <div className="flex items-center gap-2 text-blue-400 mb-2">
                  <Wifi className="w-4 h-4" />
                  <span className="text-xs font-black uppercase tracking-widest">Direct Connection</span>
                </div>
                <div className="flex gap-4">
                  <input 
                    type="text" 
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value)}
                    placeholder="ENTER SERVER ID (e.g. 7f3a-2b1c)" 
                    className="flex-1 bg-black/50 border border-white/20 rounded-lg px-4 py-3 text-white font-mono uppercase focus:border-blue-500 outline-none transition-colors"
                  />
                  <Button 
                    onClick={() => onJoin(joinId)}
                    disabled={!joinId || isConnecting}
                    className="shrink-0"
                  >
                    {isConnecting ? 'Connecting...' : 'Connect'} <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-[10px] text-gray-500">
                  Ask the Host for their Server ID to join directly. Peer-to-peer connection established securely.
                </p>
              </div>

              {/* Server List */}
              <div className="space-y-3">
                 <div className="flex justify-between text-[10px] uppercase font-bold text-gray-600 px-4">
                    <span>Server Name</span>
                    <div className="flex gap-8">
                       <span>Players</span>
                       <span>Ping</span>
                    </div>
                 </div>
                 
                 {isScanning ? (
                    <div className="py-12 flex flex-col items-center gap-4 text-gray-500">
                       <div className="w-6 h-6 border-2 border-white/10 border-t-blue-500 rounded-full animate-spin" />
                       <span className="text-xs font-bold uppercase tracking-widest">Scanning Frequencies...</span>
                    </div>
                 ) : (
                    <>
                      {fakeServers.map((server, i) => (
                        <div key={i} className="flex items-center justify-between bg-black/30 border border-white/5 p-4 rounded-lg opacity-50 cursor-not-allowed group">
                           <div className="flex items-center gap-3">
                              <Lock className="w-3 h-3 text-gray-600" />
                              <span className="font-bold text-gray-400">{server.name}</span>
                           </div>
                           <div className="flex items-center gap-8 text-gray-500 text-xs font-mono">
                              <span>{server.players}</span>
                              <span className={server.ping < 50 ? "text-green-500" : "text-yellow-500"}>{server.ping}ms</span>
                           </div>
                        </div>
                      ))}
                      <div className="text-center py-4">
                         <span className="text-xs text-gray-600 uppercase font-bold">No other public servers found in your region.</span>
                      </div>
                    </>
                 )}
              </div>
            </div>
          )}

          {/* HOST TAB */}
          {activeTab === 'HOST' && (
            <div className="h-full flex flex-col items-center justify-center space-y-8 animate-in fade-in slide-in-from-right-4 duration-500 text-center">
               <div className="bg-white/5 p-6 rounded-full border border-white/10 relative">
                  <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse" />
                  <Server className="w-12 h-12 text-white relative z-10" />
               </div>

               <div className="space-y-2">
                  <h3 className="text-2xl font-black text-white uppercase tracking-widest">Hosting Session</h3>
                  <p className="text-gray-400 text-sm max-w-xs mx-auto">
                    Waiting for a player to join using your Server ID. Do not close this window.
                  </p>
               </div>

               {peerId ? (
                 <div className="w-full max-w-sm space-y-2">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Your Server ID</label>
                    <div className="flex items-center gap-2 bg-black border border-blue-500/50 p-1 rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.2)]">
                       <code className="flex-1 text-center text-blue-400 font-mono text-xl font-bold py-3 tracking-wider">
                          {peerId}
                       </code>
                       <button 
                         onClick={() => navigator.clipboard.writeText(peerId)}
                         className="p-3 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                         title="Copy ID"
                       >
                          <Copy className="w-5 h-5" />
                       </button>
                    </div>
                 </div>
               ) : (
                 <div className="w-full max-w-sm h-16 bg-white/5 animate-pulse rounded-xl" />
               )}

               <div className="flex items-center gap-3 text-yellow-500 bg-yellow-500/10 px-4 py-2 rounded-full border border-yellow-500/20">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full animate-ping" />
                  <span className="text-xs font-bold uppercase tracking-widest">Waiting for Connection...</span>
               </div>
            </div>
          )}

        </div>
      </div>
    </motion.div>
  );
};
