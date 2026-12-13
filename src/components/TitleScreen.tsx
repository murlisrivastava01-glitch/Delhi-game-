import React from 'react';
import { Play } from 'lucide-react';

interface TitleScreenProps {
  onStart: () => void;
  rupees: number;
  missionsCompleted: number;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, rupees, missionsCompleted }) => {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Subtle bottom & left atmospheric contrast scrim (no backdrop-filter over WebGL) */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, rgba(16,12,10,0.82) 0%, rgba(16,12,10,0.38) 44%, rgba(16,12,10,0.08) 100%)',
        }}
      />

      {/* Top quiet metadata line (zero pills) */}
      <div className="relative z-10 flex items-center justify-between text-xs text-[#e7dccb]/85">
        <span className="font-medium tracking-wide">Open World New Delhi · 3D WebGL</span>
        {missionsCompleted > 0 && (
          <span className="font-mono-num text-amber-300">
            ₹{rupees.toLocaleString()} · {missionsCompleted} Missions Cleared
          </span>
        )}
      </div>

      {/* Main Architectural Title Lockup positioned over calm left negative space */}
      <div className="relative z-10 max-w-lg my-auto pointer-events-auto">
        {/* Bespoke inline SVG crest & DELHI LIFE typographic lockup */}
        <svg
          viewBox="0 0 420 148"
          className="w-full max-w-[380px] h-auto mb-5"
          role="img"
          aria-label="DELHI LIFE"
        >
          {/* India Gate Arch Architectural Silhouette Motif */}
          <g fill="none" stroke="#f59e0b" strokeWidth="2.4">
            <path d="M 10 112 L 10 38 L 78 38 L 78 112" />
            <path d="M 28 112 L 28 74 A 16 16 0 0 1 60 74 L 60 112" />
            <line x1="4" y1="30" x2="84" y2="30" strokeWidth="3" />
            <line x1="16" y1="20" x2="72" y2="20" strokeWidth="2" />
            <circle cx="44" cy="96" r="3.5" fill="#fbbf24" stroke="none" />
          </g>
          {/* Display Title */}
          <text
            x="104"
            y="68"
            fill="#faf5ec"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="54"
            letterSpacing="3"
          >
            DELHI
          </text>
          <text
            x="106"
            y="112"
            fill="#f59e0b"
            fontFamily="Outfit, sans-serif"
            fontWeight="700"
            fontSize="42"
            letterSpacing="12"
          >
            LIFE
          </text>
          <line x1="106" y1="126" x2="342" y2="126" stroke="#f5e2c3" strokeOpacity="0.35" strokeWidth="1.5" />
          <text
            x="106"
            y="142"
            fill="#e7dccb"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="500"
            fontSize="12"
            letterSpacing="1.8"
          >
            INDIA GATE · CP · RED FORT · QUTUB MINAR
          </text>
        </svg>

        <p className="text-sm md:text-base text-[#e9dfd0]/90 leading-relaxed mb-7 max-w-md">
          Roam a living 3D Delhi from Kartavya Path and Connaught Place to Chandni Chowk, Karol Bagh Metro, and Qutub Minar. Hop into autos, bikes, cars, or DTC buses across day, night, and monsoon rains.
        </p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-[#14110f] font-display font-bold text-base tracking-wide shadow-lg transition-transform duration-150 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Exploring</span>
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 text-xs text-[#e7dccb]/75 font-medium tracking-wide">
        WASD Move · Shift Run · Space Jump / Brake · F Enter Vehicle · H Horn · Drag Orbit Camera · Esc Pause
      </div>
    </div>
  );
};
