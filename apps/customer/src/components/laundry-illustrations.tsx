import React from "react";

export function WashingMachineIllustration({ className = "w-full h-auto" }: { className?: string }) {
  return (
    <div className={`relative flex items-end justify-center select-none ${className}`}>
      {/* Background Soft Glow */}
      <div className="absolute -inset-4 rounded-full bg-cyan-400/20 blur-2xl dark:bg-[#0FFFFF]/15 pointer-events-none" />

      <svg
        viewBox="0 0 340 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full max-w-[340px] drop-shadow-xl"
      >
        {/* Detergent Bottle Left */}
        <g transform="translate(18, 90)">
          <path
            d="M20 30 C12 30 8 36 8 46 L8 120 C8 132 16 140 28 140 L44 140 C56 140 64 132 64 120 L64 46 C64 36 60 30 52 30 Z"
            fill="url(#detergent-grad)"
          />
          <path
            d="M12 55 C4 65 4 100 12 110"
            stroke="#38BDF8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect x="26" y="16" width="20" height="14" rx="4" fill="#0284C7" />
          <circle cx="36" cy="78" r="14" fill="#FFFFFF" fillOpacity="0.9" />
          <path
            d="M32 82 C32 74 40 72 42 72 C42 80 34 82 32 82 Z"
            fill="#10B981"
          />
        </g>

        {/* Laundry Basket with Folded Towels (Center-Left) */}
        <g transform="translate(80, 110)">
          <path
            d="M10 65 L20 125 C22 135 30 142 40 142 L130 142 C140 142 148 135 150 125 L160 65 Z"
            fill="#FFFFFF"
            className="dark:fill-[#1E293B]"
            stroke="#CBD5E1"
            strokeWidth="2.5"
          />
          <g stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" opacity="0.6">
            <line x1="38" y1="80" x2="38" y2="120" />
            <line x1="58" y1="80" x2="58" y2="125" />
            <line x1="78" y1="80" x2="78" y2="128" />
            <line x1="98" y1="80" x2="98" y2="128" />
            <line x1="118" y1="80" x2="118" y2="125" />
            <line x1="138" y1="80" x2="138" y2="120" />
          </g>

          <rect x="18" y="42" width="134" height="26" rx="10" fill="url(#towel-lavender)" />
          <rect x="24" y="20" width="122" height="24" rx="9" fill="url(#towel-cyan)" />
          <rect x="32" y="2" width="106" height="20" rx="8" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
        </g>

        {/* Washing Machine (Center-Right) */}
        <g transform="translate(190, 20)">
          <rect
            x="0"
            y="0"
            width="145"
            height="225"
            rx="20"
            fill="url(#washer-body)"
            stroke="#CBD5E1"
            className="dark:stroke-[#334155]"
            strokeWidth="3"
          />
          <rect x="12" y="14" width="121" height="32" rx="8" fill="#F1F5F9" className="dark:fill-[#0F172A]" />
          <rect x="22" y="21" width="46" height="18" rx="4" fill="#07131F" />
          <text x="28" y="34" fill="#0FFFFF" fontSize="10" fontFamily="monospace" fontWeight="bold">
            28′
          </text>
          <circle cx="86" cy="30" r="9" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" className="dark:fill-[#1E293B]" />
          <circle cx="86" cy="30" r="3" fill="#0284C7" />
          <circle cx="116" cy="30" r="5" fill="#10B981" />

          <circle cx="72" cy="132" r="58" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="3" className="dark:fill-[#1E293B] dark:stroke-[#334155]" />
          <circle cx="72" cy="132" r="46" fill="url(#drum-glow)" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="72" cy="132" r="34" fill="none" stroke="#0284C7" strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
          <path d="M120 122 C124 126 124 138 120 142" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
        </g>

        <defs>
          <linearGradient id="washer-body" x1="0" y1="0" x2="145" y2="225" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#F1F5F9" />
          </linearGradient>
          <linearGradient id="drum-glow" x1="40" y1="100" x2="105" y2="165" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0284C7" stopOpacity="0.9" />
            <stop offset="0.6" stopColor="#0369A1" />
            <stop offset="1" stopColor="#07131F" />
          </linearGradient>
          <linearGradient id="towel-lavender" x1="0" y1="0" x2="134" y2="26" gradientUnits="userSpaceOnUse">
            <stop stopColor="#C084FC" />
            <stop offset="1" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="towel-cyan" x1="0" y1="0" x2="122" y2="24" gradientUnits="userSpaceOnUse">
            <stop stopColor="#67E8F9" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="detergent-grad" x1="8" y1="30" x2="64" y2="140" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#0284C7" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export function FoldedTowelsGraphic({ className = "w-28 h-24" }: { className?: string }) {
  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <svg viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-md">
        {/* Shadow */}
        <ellipse cx="60" cy="92" rx="46" ry="7" fill="#000000" fillOpacity="0.15" />
        
        {/* Bottom Towel (Lavender/Indigo) */}
        <rect x="12" y="66" width="96" height="22" rx="8" fill="url(#towel-bot)" />
        <path d="M12 76 C20 72 40 72 60 76 C80 80 100 80 108 76" stroke="#C084FC" strokeWidth="1.5" strokeOpacity="0.4" />
        
        {/* Middle Towel (Cyan / Savi Brand) */}
        <rect x="18" y="44" width="84" height="20" rx="7" fill="url(#towel-mid)" />
        <path d="M18 53 C26 50 44 50 60 53 C76 56 94 56 102 53" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.6" />
        
        {/* Top Towel (Crisp White / Mint) */}
        <rect x="25" y="24" width="70" height="18" rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        <rect x="27" y="26" width="66" height="4" rx="2" fill="#E0F2FE" />
        
        {/* Lavender Flower / Soap bar on top */}
        <g transform="translate(48, 8)">
          <circle cx="12" cy="10" r="7" fill="#0FFFFF" />
          <path d="M12 4 L14 9 L19 10 L14 12 L12 17 L10 12 L5 10 L10 9 Z" fill="#07131F" />
        </g>
        
        {/* Sparkles */}
        <path d="M96 20 L98 24 L102 25 L98 27 L96 31 L94 27 L90 25 L94 24 Z" fill="#0FFFFF" />
        <path d="M16 38 L17 41 L20 42 L17 43 L16 46 L15 43 L12 42 L15 41 Z" fill="#38BDF8" />

        <defs>
          <linearGradient id="towel-bot" x1="12" y1="66" x2="108" y2="88" gradientUnits="userSpaceOnUse">
            <stop stopColor="#818CF8" />
            <stop offset="1" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="towel-mid" x1="18" y1="44" x2="102" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0FFFFF" />
            <stop offset="1" stopColor="#0284C7" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
