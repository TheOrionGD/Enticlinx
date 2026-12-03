import { Eye, EyeOff } from 'lucide-react';

interface PhiToggleProps {
  isRedacted: boolean;
  onToggle: (state: boolean) => void;
}

export const PhiToggle = ({ isRedacted, onToggle }: PhiToggleProps) => {
  return (
    <button 
      onClick={() => onToggle(!isRedacted)}
      className={`flex items-center gap-2 px-4 py-1.5 text-[10px] font-bold tracking-widest uppercase transition-all duration-300 border ${
        isRedacted 
          ? 'bg-jet-black/10 border-jet-black/30 text-jet-black shadow-[0_0_10px_rgba(79,209,197,0.2)]' 
          : 'bg-red-600/10 border-red-600/30 text-red-600 shadow-[0_0_10px_rgba(229,90,90,0.2)]'
      }`}
    >
      {isRedacted ? (
        <><EyeOff className="h-4 w-4" /> PHI Obfuscation Active</>
      ) : (
        <><Eye className="h-4 w-4 animate-pulse relative z-10" /> PHI Exposed <span className="absolute inset-0 bg-red-600/20 animate-ping rounded-sm z-0"></span></>
      )}
    </button>
  );
};

