
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Skull, FileText, Bot, ArrowRight, X } from 'lucide-react';
import { Button } from './Button';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: "Welcome to Malpractice",
      desc: "A satirical card game where you cure terrible diagnoses with even worse treatments. Your goal? Be funnier than the AI.",
      icon: <Skull className="w-16 h-16 text-red-500" />
    },
    {
      title: "The Flow",
      desc: "1. A Black Card (Diagnosis) appears.\n2. You pick a White Card (Treatment) from your hand.\n3. Dr. Bot (the computer) picks one too.\n4. The Chief of Medicine judges who is more depraved.",
      icon: <FileText className="w-16 h-16 text-white" />
    },
    {
      title: "The Adversary",
      desc: "You are playing against Dr. Bot. It uses machine learning to study your humor. If it loses, it learns. It will get smarter.",
      icon: <Bot className="w-16 h-16 text-blue-500" />
    }
  ];

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          {/* Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          
          {/* Modal */}
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-[#1a1a1a] border border-white/20 w-full max-w-md rounded-2xl p-8 shadow-2xl overflow-hidden"
          >
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 text-white/40 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex flex-col items-center text-center space-y-6">
              <motion.div 
                key={step}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="p-6 bg-white/5 rounded-full"
              >
                {steps[step].icon}
              </motion.div>
              
              <motion.div
                key={`text-${step}`}
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                className="space-y-4"
              >
                <h2 className="text-2xl font-black uppercase tracking-wider text-white">
                  {steps[step].title}
                </h2>
                <p className="text-gray-400 text-lg leading-relaxed whitespace-pre-line">
                  {steps[step].desc}
                </p>
              </motion.div>

              <div className="flex items-center justify-between w-full pt-4">
                <div className="flex gap-2">
                  {steps.map((_, i) => (
                    <div 
                      key={i}
                      className={`w-2 h-2 rounded-full transition-colors ${i === step ? 'bg-white' : 'bg-white/20'}`}
                    />
                  ))}
                </div>
                <Button onClick={handleNext}>
                  {step === steps.length - 1 ? "Start Playing" : "Next"}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
