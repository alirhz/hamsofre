import React from "react";

interface HamsofreLogoProps {
  className?: string;
  showText?: boolean;
}

export default function HamsofreLogo({ className = "w-12 h-12", showText = false }: HamsofreLogoProps) {
  return (
    <div className={`flex flex-col items-center justify-center ${showText ? "space-y-2" : ""}`}>
      <svg
        viewBox="0 0 500 450"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
      >
        {/* BACKGROUND ACCENTS & SHADOWS (Slight ambient glow) */}
        <circle cx="250" cy="220" r="180" fill="url(#bg-gradient)" opacity="0.03" />

        {/* --- LEFT SIDE: FOOD CLOCHE (PLATE & DOME COVER) --- */}
        {/* Cloche Plate Base */}
        <path
          d="M135 185 L200 185 A 3 3 0 0 1 200 188 L135 188 A 3 3 0 0 1 135 185 Z"
          fill="#1e3d37"
        />
        {/* Cloche Dome Cover */}
        <path
          d="M140 180 C140 145, 195 145, 195 180 Z"
          fill="#f25b1d"
        />
        {/* Cloche Knob */}
        <circle cx="167.5" cy="142" r="6" fill="#f25b1d" />

        {/* Fork */}
        <path
          d="M137 135 V158 M141 135 V158 M145 135 V158 M141 158 V172"
          stroke="#1e3d37"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* --- RIGHT SIDE: COOKING TOOLS & STATS --- */}
        {/* Spatula Handle & Head */}
        <path
          d="M362 145 L352 188"
          stroke="#1e3d37"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M356 130 L376 134 C378 135, 378 143, 374 146 L354 142 C352 141, 352 133, 356 130 Z"
          fill="#1e3d37"
        />
        {/* Spatula Slots */}
        <line x1="361" y1="133" x2="359" y2="139" stroke="white" strokeWidth="1.5" />
        <line x1="365" y1="134" x2="363" y2="140" stroke="white" strokeWidth="1.5" />
        <line x1="369" y1="135" x2="367" y2="141" stroke="white" strokeWidth="1.5" />

        {/* Nutrition Bar Charts */}
        <rect x="315" y="130" width="8" height="28" rx="3" fill="#ffb347" />
        <rect x="328" y="118" width="8" height="40" rx="3" fill="#ff9d1e" />
        <rect x="341" y="105" width="8" height="53" rx="3" fill="#f25b1d" />

        {/* --- TOP SIDE: COMMS & ENGAGEMENT --- */}
        {/* Speech Bubble (Comms/AI Chef) */}
        <path
          d="M210 100 C195 100, 185 108, 185 118 C185 125, 191 130, 198 133 L194 142 L205 135 C207 135, 208 135, 210 135 C225 135, 235 127, 235 118 C235 108, 225 100, 210 100 Z"
          fill="#789c44"
        />
        {/* Speech Bubble 3 Dots */}
        <circle cx="200" cy="118" r="2.5" fill="white" />
        <circle cx="210" cy="118" r="2.5" fill="white" />
        <circle cx="220" cy="118" r="2.5" fill="white" />

        {/* Love Orange Heart */}
        <path
          d="M260 115 C255 108, 245 108, 241 115 C237 122, 248 133, 255 138 C262 133, 273 122, 269 115 C265 108, 255 108, 250 115"
          fill="#f25b1d"
        />

        {/* --- CENTER PIECE: THE REVELATION RECIPE COOKBOOK --- */}
        {/* Book Outer Binder Shadow */}
        <path
          d="M175 162 L250 174 L325 162 L325 240 L250 252 L175 240 Z"
          fill="#e1ebe8"
          opacity="0.5"
        />
        {/* Book Main Pages Outline */}
        <path
          d="M178 158 C215 152, 245 168, 250 172 C255 168, 285 152, 322 158 L322 238 C285 232, 255 248, 250 252 C245 248, 215 232, 178 238 Z"
          fill="white"
          stroke="#1e3d37"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        {/* Book Bookmark/Ribbon hanging down */}
        <path
          d="M246 172 V264 L251 258 L256 264 V172"
          fill="#f25b1d"
        />
        {/* Book Center Line (Spine) */}
        <line x1="250" y1="172" x2="250" y2="252" stroke="#1e3d37" strokeWidth="6" strokeLinecap="round" />

        {/* --- LEFT PAGE ELEMENT: THE NATURAL GREEN LEAF --- */}
        <path
          d="M205 185 C205 185, 228 185, 232 208 C232 208, 232 225, 215 220 C205 210, 205 185, 205 185 Z"
          fill="#789c44"
        />
        <path
          d="M205 185 C215 195, 220 205, 222 215"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* --- RIGHT PAGE ELEMENT: THE ORANGE MEDIA PLAY ICON --- */}
        <path
          d="M276 188 L298 202 L276 216 Z"
          fill="#f25b1d"
          stroke="#f25b1d"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* DECORATIVE SPARKS / HEALING GRAPHIC AT UPPER-MIDDLE RIGHT */}
        <path
          d="M312 175 L316 170 L320 175 L316 180 Z"
          fill="#ffb347"
        />

        {/* --- BOTTOM SECTION: PREMIUM BRAND TYPOGRAPHY --- */}
        {/* Persian Text: همسفره */}
        <text
          x="250"
          y="315"
          fill="#1e3d37"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="900"
          fontSize="48"
          textAnchor="middle"
          letterSpacing="1"
        >
          همسفره
        </text>

        {/* English Text: hamsofre */}
        <text
          x="250"
          y="355"
          fill="#f25b1d"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fontSize="24"
          textAnchor="middle"
          letterSpacing="3"
        >
          hamsofre
        </text>

        {/* DEF BLOCK FOR COLOR GRADIENTS */}
        <defs>
          <radialGradient id="bg-gradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#789c44" />
            <stop offset="100%" stopColor="#0c3732" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
