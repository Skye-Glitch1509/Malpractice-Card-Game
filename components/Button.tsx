import React from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  isLoading, 
  className, 
  disabled,
  ...props 
}) => {
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20",
    secondary: "bg-gray-700 hover:bg-gray-600 text-white shadow-black/20",
    danger: "bg-red-600 hover:bg-red-500 text-white shadow-red-500/20",
    ghost: "bg-transparent hover:bg-white/10 text-white border border-white/20",
  };

  return (
    <motion.button
      whileTap={!disabled ? { scale: 0.98 } : {}}
      disabled={disabled || isLoading}
      className={clsx(
        "px-6 py-3 rounded-lg font-bold shadow-lg transition-all flex items-center justify-center gap-2",
        variants[variant],
        (disabled || isLoading) && "opacity-50 cursor-not-allowed",
        className
      )}
      {...props}
    >
      {isLoading && (
        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      )}
      {children}
    </motion.button>
  );
};
