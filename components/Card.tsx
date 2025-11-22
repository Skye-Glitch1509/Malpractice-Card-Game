
import React from 'react';
import { CardData, CardType } from '../types';
import { motion } from 'framer-motion';
import { Syringe, Skull } from 'lucide-react';
import clsx from 'clsx';

interface CardProps {
  data?: CardData; // Make optional for face-down
  onClick?: () => void;
  isSelected?: boolean;
  disabled?: boolean;
  className?: string;
  isFaceDown?: boolean;
}

export const Card: React.FC<CardProps> = ({ 
  data, 
  onClick, 
  isSelected, 
  disabled, 
  className, 
  isFaceDown 
}) => {
  // Default to Treatment (White Card) style if data is missing (e.g., Bot's hidden card)
  const safeData = data || { id: 'unknown', text: '', type: CardType.TREATMENT };
  const isDiagnosis = safeData.type === CardType.DIAGNOSIS;

  if (isFaceDown) {
    return (
      <div
        className={clsx(
          "relative aspect-[63/88] w-full rounded-[12px] shadow-2xl select-none overflow-hidden border-[1px] flex items-center justify-center",
          isDiagnosis 
            ? "bg-black border-zinc-800" 
            : "bg-white border-zinc-300",
          className
        )}
      >
         {/* Pattern Background */}
         <div className="absolute inset-0 opacity-[0.08]" 
              style={{ 
                  backgroundImage: isDiagnosis 
                    ? 'radial-gradient(circle, #fff 1px, transparent 1px)'
                    : 'radial-gradient(circle, #000 1px, transparent 1px)',
                  backgroundSize: '12px 12px'
              }} 
         />
         
         {/* Branding Center */}
         <div className="absolute inset-3 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-3"
              style={{ borderColor: isDiagnosis ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)' }}
         >
            <div className="transform -rotate-12 flex flex-col items-center">
                {isDiagnosis ? (
                    <Skull className="w-8 h-8 text-zinc-500 mb-2" />
                ) : (
                    <Syringe className="w-8 h-8 text-zinc-400 mb-2" />
                )}
                
                <div className={clsx(
                    "text-2xl font-black leading-[0.85] tracking-tighter text-center",
                    isDiagnosis ? "text-white" : "text-black"
                )}>
                    <div>MAL</div>
                    <div>PRAC</div>
                    <div>TICE</div>
                </div>
            </div>
         </div>
      </div>
    );
  }

  return (
    <motion.div
      animate={
        isSelected 
          ? { y: -30, scale: 1.1, zIndex: 50 } 
          : { y: 0, scale: 1, zIndex: 0 }
      }
      whileHover={!disabled && !isSelected ? { scale: 1.05, y: -15, zIndex: 40 } : {}}
      whileTap={!disabled ? { scale: 0.95 } : {}}
      onClick={!disabled ? onClick : undefined}
      className={clsx(
        "relative aspect-[63/88] w-full rounded-[12px] p-4 shadow-xl flex flex-col justify-between select-none cursor-pointer border-[1px]",
        // Theme styles - High contrast CAH style
        isDiagnosis 
          ? "bg-black text-white border-zinc-800" 
          : "bg-white text-black border-zinc-200",
        // Selection styles
        isSelected && !isDiagnosis && "ring-4 ring-blue-600 ring-offset-2 ring-offset-[#111] shadow-[0_0_30px_rgba(37,99,235,0.4)]",
        isSelected && isDiagnosis && "ring-4 ring-red-600",
        disabled && "cursor-default",
        disabled && !isDiagnosis && "opacity-90", // Keep white cards visible even if disabled context
        className
      )}
    >
      <div className="text-lg md:text-xl font-bold leading-snug font-sans tracking-tight">
        {safeData.text}
      </div>
      
      <div className="flex items-center gap-2 mt-4 opacity-100">
        {isDiagnosis && (
           <div className="h-5 w-5 flex items-center justify-center rounded-full text-[10px] font-black border bg-white text-black border-transparent">
            M
          </div>
        )}
        {!isDiagnosis && (
           <div className="h-5 w-5 flex items-center justify-center rounded-full text-[10px] font-black border bg-black text-white border-transparent">
            M
          </div>
        )}
        <span className={clsx(
          "text-[10px] uppercase font-black tracking-widest",
          isDiagnosis ? "text-white" : "text-black"
        )}>
          Malpractice
        </span>
      </div>
    </motion.div>
  );
};
