(function (AD) {
  'use strict';

  // Rich multi-layered sci-fi vector card illustrations with ambient radial glows & tech grids
  const CARD_BG = {
    attack: `<defs>
      <radialGradient id="bgA" cx="50%" cy="48%" r="60%"><stop offset="0%" stop-color="#f43f5e" stop-opacity="0.34"/><stop offset="65%" stop-color="#4c0519" stop-opacity="0.22"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient>
    </defs><rect width="120" height="84" fill="url(#bgA)"/><path d="M0 68 L120 68 M0 42 L120 42 M30 0 L30 84 M90 0 L90 84" stroke="#fb7185" stroke-opacity="0.09" stroke-width="0.8"/>`,
    skill: `<defs>
      <radialGradient id="bgS" cx="50%" cy="48%" r="60%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/><stop offset="65%" stop-color="#0c4a6e" stop-opacity="0.22"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient>
    </defs><rect width="120" height="84" fill="url(#bgS)"/><polygon points="60,8 92,26 92,58 60,76 28,58 28,26" fill="none" stroke="#38bdf8" stroke-opacity="0.12" stroke-width="1"/>`,
    power: `<defs>
      <radialGradient id="bgP" cx="50%" cy="48%" r="62%"><stop offset="0%" stop-color="#facc15" stop-opacity="0.34"/><stop offset="65%" stop-color="#581c87" stop-opacity="0.24"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient>
    </defs><rect width="120" height="84" fill="url(#bgP)"/><circle cx="60" cy="42" r="34" fill="none" stroke="#facc15" stroke-opacity="0.16" stroke-dasharray="3 4"/>`
  };

  const CARD_ART = {
    laser: `<g stroke-linecap="round">
      <circle cx="96" cy="22" r="18" fill="#38bdf8" opacity="0.22"/>
      <line x1="14" y1="64" x2="98" y2="20" stroke="#0284c7" stroke-width="10" opacity="0.4"/>
      <line x1="14" y1="64" x2="98" y2="20" stroke="#38bdf8" stroke-width="4.5"/>
      <line x1="16" y1="63" x2="96" y2="21" stroke="#ffffff" stroke-width="1.8"/>
      <polygon points="104,17 85,18 93,24 91,33" fill="#e0f2fe"/>
      <circle cx="96" cy="21" r="4" fill="#fff"/>
      <path d="M18 52 L28 68 M34 45 L42 58" stroke="#7dd3fc" stroke-width="1.4" opacity="0.7"/>
    </g>`,
    shield: `<g stroke-linecap="round" stroke-linejoin="round">
      <polygon points="60,8 96,24 96,56 60,74 24,56 24,24" fill="rgba(56,189,248,0.2)" stroke="#38bdf8" stroke-width="2.6"/>
      <polygon points="60,16 86,28 86,52 60,65 34,52 34,28" fill="rgba(125,211,252,0.14)" stroke="#bae6fd" stroke-width="1.5"/>
      <path d="M60 16 V65 M34 40 H86" stroke="#7dd3fc" stroke-width="1.2" opacity="0.5"/>
      <polygon points="60,29 70,40 60,51 50,40" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.5"/>
    </g>`,
    slash: `<g fill="none" stroke-linecap="round">
      <path d="M14 68 Q56 44 106 12" stroke="#e11d48" stroke-width="13" opacity="0.32"/>
      <path d="M14 68 Q56 44 106 12" stroke="#fb7185" stroke-width="5"/>
      <path d="M22 70 Q60 48 106 20" stroke="#fff" stroke-width="2"/>
      <path d="M40 16 L80 68" stroke="#38bdf8" stroke-width="2.6" opacity="0.8"/>
      <polygon points="62,38 72,33 65,44 58,49" fill="#fff"/>
    </g>`,
    warp: `<g fill="none" stroke-linecap="round">
      <ellipse cx="60" cy="42" rx="42" ry="18" stroke="#818cf8" stroke-width="2.4" transform="rotate(-18 60 42)"/>
      <ellipse cx="60" cy="42" rx="28" ry="11" stroke="#38bdf8" stroke-width="2.2" transform="rotate(-18 60 42)"/>
      <polygon points="48,44 82,24 66,42 74,54" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.8"/>
      <line x1="12" y1="54" x2="42" y2="44" stroke="#38bdf8" stroke-width="2.6"/>
      <line x1="18" y1="64" x2="46" y2="54" stroke="#818cf8" stroke-width="1.8"/>
    </g>`,
    rapid: `<g fill="none" stroke-linecap="round">
      <line x1="14" y1="26" x2="88" y2="16" stroke="#facc15" stroke-width="3.2"/>
      <line x1="22" y1="43" x2="106" y2="33" stroke="#fde047" stroke-width="4.5"/>
      <line x1="24" y1="43" x2="104" y2="33" stroke="#fff" stroke-width="1.5"/>
      <line x1="14" y1="60" x2="92" y2="52" stroke="#38bdf8" stroke-width="3"/>
      <circle cx="105" cy="33" r="8" fill="#facc15" opacity="0.35"/>
      <circle cx="105" cy="33" r="3.5" fill="#fff"/>
    </g>`,
    flurry: `<g fill="none" stroke-linecap="round">
      <path d="M16 60 Q58 24 102 14" stroke="#38bdf8" stroke-width="4"/>
      <path d="M18 22 Q60 42 104 64" stroke="#f43f5e" stroke-width="4"/>
      <path d="M24 44 Q62 34 106 40" stroke="#fde047" stroke-width="3.2"/>
      <circle cx="62" cy="40" r="14" fill="#fff" opacity="0.2"/>
      <polygon points="62,24 66,36 78,40 66,44 62,56 58,44 46,40 58,36" fill="#fff"/>
    </g>`,
    overclock: `<g stroke-linecap="round" stroke-linejoin="round">
      <circle cx="60" cy="42" r="30" fill="rgba(250,204,21,0.12)" stroke="#fb923c" stroke-width="1.8" stroke-dasharray="6 4"/>
      <polygon points="68,8 34,44 56,44 48,76 86,36 64,36" fill="rgba(253,224,71,0.45)" stroke="#fef08a" stroke-width="2.4"/>
    </g>`,
    reload: `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M30 42 A30 30 0 1 1 60 72" stroke="#38bdf8" stroke-width="3.6"/>
      <polyline points="22,32 30,43 41,36" stroke="#7dd3fc" stroke-width="3"/>
      <polygon points="60,26 76,42 60,58 44,42" fill="rgba(250,204,21,0.35)" stroke="#fde047" stroke-width="2.2"/>
      <circle cx="60" cy="42" r="4" fill="#fff"/>
    </g>`,
    salvo: `<g fill="none" stroke-linecap="round">
      <path d="M12 62 Q48 16 102 20" stroke="#f43f5e" stroke-width="3.5"/>
      <path d="M12 48 Q56 32 104 42" stroke="#fb923c" stroke-width="4.5"/>
      <path d="M12 36 Q52 62 102 64" stroke="#facc15" stroke-width="3.5"/>
      <circle cx="100" cy="42" r="16" fill="#fb923c" opacity="0.35"/>
      <circle cx="100" cy="42" r="6" fill="#fff"/>
    </g>`,
    blink: `<g stroke-linecap="round">
      <polygon points="30,42 50,22 50,62" fill="none" stroke="#818cf8" stroke-width="2" opacity="0.5"/>
      <polygon points="56,42 82,16 82,68" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2.6"/>
      <line x1="12" y1="42" x2="108" y2="42" stroke="#e0f2fe" stroke-width="1.6" stroke-dasharray="5 4"/>
    </g>`,
    sync: `<g fill="none" stroke-linecap="round">
      <circle cx="44" cy="42" r="20" fill="rgba(232,121,249,0.14)" stroke="#e879f9" stroke-width="2.8"/>
      <circle cx="76" cy="42" r="20" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="2.8"/>
      <circle cx="60" cy="42" r="7" fill="#fff"/>
    </g>`,
    resonance: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="30" stroke="#facc15" stroke-width="1.8" stroke-dasharray="5 4"/>
      <circle cx="60" cy="42" r="18" stroke="#fde047" stroke-width="2.4"/>
      <polygon points="60,8 67,35 94,42 67,49 60,76 53,49 26,42 53,35" fill="rgba(253,224,71,0.45)" stroke="#fff" stroke-width="1.8"/>
    </g>`,
    blade: `<g stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 68 L94 12 L104 26 L36 74 Z" fill="rgba(168,85,247,0.42)" stroke="#e879f9" stroke-width="2.6"/>
      <line x1="22" y1="68" x2="95" y2="15" stroke="#fff" stroke-width="2.2"/>
      <circle cx="95" cy="15" r="10" fill="#e879f9" opacity="0.45"/>
    </g>`,
    dome: `<g stroke-linecap="round">
      <path d="M16 64 A44 44 0 0 1 104 64 Z" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="3"/>
      <path d="M28 64 A32 32 0 0 1 92 64" fill="none" stroke="#bae6fd" stroke-width="1.8" stroke-dasharray="5 4"/>
      <line x1="10" y1="64" x2="110" y2="64" stroke="#e0f2fe" stroke-width="2.4"/>
    </g>`,
    slam: `<g stroke-linecap="round" stroke-linejoin="round">
      <polygon points="28,18 76,18 100,42 76,66 28,66" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" stroke-width="2.8"/>
      <polyline points="56,24 80,42 56,60" fill="none" stroke="#fff" stroke-width="3.2"/>
      <line x1="8" y1="30" x2="28" y2="30" stroke="#38bdf8" stroke-width="2.5"/>
      <line x1="4" y1="42" x2="32" y2="42" stroke="#2dd4bf" stroke-width="3.2"/>
      <line x1="8" y1="54" x2="28" y2="54" stroke="#38bdf8" stroke-width="2.5"/>
    </g>`,
    thorns: `<g stroke-linejoin="round">
      <polygon points="60,8 72,28 96,24 80,44 96,64 70,56 60,76 50,56 24,64 40,44 24,24 48,28" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="2.4"/>
      <circle cx="60" cy="43" r="9" fill="#cffafe"/>
    </g>`,
    armor: `<g stroke-linejoin="round">
      <polygon points="60,10 94,24 86,62 60,76 34,62 26,24" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.6"/>
      <polygon points="60,20 80,42 60,64 40,42" fill="rgba(251,146,60,0.4)" stroke="#fb923c" stroke-width="2.4"/>
    </g>`,
    stabilize: `<g fill="none" stroke-linecap="round">
      <polygon points="60,10 92,26 92,58 60,74 28,58 28,26" fill="rgba(96,165,250,0.16)" stroke="#60a5fa" stroke-width="2.6"/>
      <circle cx="60" cy="42" r="15" stroke="#38bdf8" stroke-width="2.4" fill="rgba(96,165,250,0.25)"/>
      <circle cx="60" cy="42" r="5" fill="#fff"/>
    </g>`,
    emp: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="30" stroke="#a855f7" stroke-width="2.4" opacity="0.6"/>
      <circle cx="60" cy="42" r="18" stroke="#38bdf8" stroke-width="2.6"/>
      <polyline points="18,42 42,42 50,24 64,60 72,42 102,42" stroke="#f5d0fe" stroke-width="3"/>
    </g>`,
    veil: `<g fill="none" stroke-linecap="round">
      <path d="M26 16 Q60 42 26 68" stroke="#38bdf8" stroke-width="3.6"/>
      <path d="M46 14 Q82 42 46 70" stroke="#a855f7" stroke-width="3"/>
      <path d="M66 18 Q98 42 66 66" stroke="#c084fc" stroke-width="2.4" opacity="0.8"/>
    </g>`,
    scan: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="28" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="60" cy="42" r="15" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="4 3"/>
      <path d="M60 42 L82 24 A28 28 0 0 1 88 42 Z" fill="rgba(52,211,153,0.36)" stroke="none"/>
      <line x1="60" y1="42" x2="82" y2="24" stroke="#34d399" stroke-width="3"/>
      <circle cx="60" cy="42" r="4" fill="#fff"/>
    </g>`,
    plasma: `<g fill="none">
      <circle cx="74" cy="38" r="22" fill="rgba(251,146,60,0.36)" stroke="#fb923c" stroke-width="2.8"/>
      <circle cx="74" cy="38" r="10" fill="#fef08a"/>
      <path d="M12 62 Q42 54 58 44" stroke="#f97316" stroke-width="5" stroke-linecap="round"/>
      <path d="M18 46 Q38 42 52 36" stroke="#fdba74" stroke-width="2.8" stroke-linecap="round"/>
    </g>`,
    detonate: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="22" fill="rgba(244,63,94,0.32)" stroke="#fb923c" stroke-width="3"/>
      <circle cx="60" cy="42" r="10" fill="#fff"/>
      <path d="M60 8 V20 M60 64 V76 M24 42 H36 M84 42 H96 M34 18 L44 28 M76 56 L86 66 M86 18 L76 28 M44 56 L34 66" stroke="#fde047" stroke-width="2.8"/>
    </g>`,
    surge: `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="28,60 60,28 92,60" stroke="#f97316" stroke-width="4"/>
      <polyline points="38,44 60,16 82,44" stroke="#facc15" stroke-width="3.2"/>
      <line x1="60" y1="18" x2="60" y2="68" stroke="#fff" stroke-width="2"/>
    </g>`,
    orbital: `<g fill="none" stroke-linecap="round">
      <line x1="38" y1="6" x2="38" y2="64" stroke="#fb923c" stroke-width="5"/>
      <line x1="60" y1="4" x2="60" y2="68" stroke="#f43f5e" stroke-width="11" opacity="0.45"/>
      <line x1="60" y1="4" x2="60" y2="68" stroke="#fff" stroke-width="3"/>
      <line x1="82" y1="8" x2="82" y2="64" stroke="#facc15" stroke-width="4.5"/>
      <ellipse cx="60" cy="68" rx="38" ry="8" stroke="#fb923c" stroke-width="2.4" fill="rgba(251,146,60,0.32)"/>
    </g>`,
    drone: `<g stroke-linejoin="round">
      <polygon points="60,18 78,38 60,48 42,38" fill="rgba(52,211,153,0.34)" stroke="#34d399" stroke-width="2.5"/>
      <polygon points="28,48 40,58 28,66 18,58" fill="rgba(56,189,248,0.3)" stroke="#38bdf8" stroke-width="2"/>
      <polygon points="92,48 102,58 92,66 80,58" fill="rgba(56,189,248,0.3)" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="60" cy="36" r="4" fill="#fff"/>
    </g>`,
    beam: `<g fill="none" stroke-linecap="round">
      <rect x="8" y="28" width="104" height="28" rx="14" fill="rgba(244,63,94,0.36)" stroke="#f43f5e" stroke-width="2.4"/>
      <line x1="12" y1="42" x2="108" y2="42" stroke="#fff" stroke-width="7"/>
      <circle cx="28" cy="42" r="14" fill="#fb923c" opacity="0.65"/>
      <circle cx="28" cy="42" r="6" fill="#fff"/>
    </g>`,
    storm: `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="24,10 42,34 30,36 50,70" stroke="#38bdf8" stroke-width="3.2"/>
      <polyline points="60,8 76,34 62,38 82,72" stroke="#e0f2fe" stroke-width="3.6"/>
      <polyline points="92,16 102,38 90,42 104,66" stroke="#818cf8" stroke-width="2.6"/>
    </g>`,
    lance: `<g fill="none" stroke-linecap="round">
      <path d="M68 14 A28 28 0 0 1 68 70" stroke="#38bdf8" stroke-width="3" stroke-dasharray="5 3"/>
      <line x1="12" y1="42" x2="104" y2="42" stroke="#facc15" stroke-width="4.5"/>
      <polygon points="108,42 88,31 93,42 88,53" fill="#fef08a"/>
    </g>`,
    blackhole: `<g fill="none">
      <ellipse cx="60" cy="42" rx="44" ry="15" stroke="#a855f7" stroke-width="3" transform="rotate(-16 60 42)"/>
      <ellipse cx="60" cy="42" rx="34" ry="11" stroke="#38bdf8" stroke-width="1.8" transform="rotate(14 60 42)"/>
      <circle cx="60" cy="42" r="15" fill="#040712" stroke="#e879f9" stroke-width="2.8"/>
    </g>`,
    heal: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="26" fill="rgba(52,211,153,0.22)" stroke="#34d399" stroke-width="2.4"/>
      <path d="M60 24 V60 M42 42 H78" stroke="#6ee7b7" stroke-width="6.5"/>
      <path d="M60 24 V60 M42 42 H78" stroke="#fff" stroke-width="2"/>
    </g>`,
    coolant: `<g fill="none" stroke-linecap="round">
      <line x1="60" y1="12" x2="60" y2="72" stroke="#38bdf8" stroke-width="3"/>
      <line x1="34" y1="27" x2="86" y2="57" stroke="#7dd3fc" stroke-width="3"/>
      <line x1="86" y1="27" x2="34" y2="57" stroke="#7dd3fc" stroke-width="3"/>
      <circle cx="60" cy="42" r="9" fill="rgba(186,230,253,0.4)" stroke="#fff" stroke-width="2"/>
    </g>`,
    // 10 New Late-Game Expansion Card Arts
    supernova: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="26" fill="rgba(251,146,60,0.34)" stroke="#facc15" stroke-width="2.6"/>
      <circle cx="60" cy="42" r="12" fill="#fff"/>
      <path d="M60 4 V78 M20 42 H100 M30 14 L90 70 M90 14 L30 70" stroke="#fb923c" stroke-width="3" opacity="0.9"/>
    </g>`,
    stasis: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="28" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="2.6"/>
      <circle cx="60" cy="42" r="20" stroke="#818cf8" stroke-width="1.6" stroke-dasharray="5 4"/>
      <polyline points="60,22 60,42 76,48" stroke="#fef08a" stroke-width="3.2"/>
      <circle cx="60" cy="42" r="3.5" fill="#fff"/>
    </g>`,
    barrage: `<g fill="none" stroke-linecap="round">
      <line x1="12" y1="22" x2="92" y2="18" stroke="#38bdf8" stroke-width="3.2"/>
      <line x1="18" y1="36" x2="106" y2="32" stroke="#fde047" stroke-width="4"/>
      <line x1="14" y1="50" x2="98" y2="48" stroke="#fb7185" stroke-width="3.6"/>
      <line x1="22" y1="64" x2="104" y2="62" stroke="#38bdf8" stroke-width="3"/>
    </g>`,
    gravity: `<g fill="none">
      <circle cx="72" cy="42" r="22" stroke="#a855f7" stroke-width="2.4" stroke-dasharray="6 4"/>
      <circle cx="72" cy="42" r="12" fill="#040712" stroke="#e879f9" stroke-width="2.6"/>
      <path d="M12 42 Q40 42 58 42" stroke="#c084fc" stroke-width="6" stroke-linecap="round"/>
      <path d="M12 42 Q40 42 58 42" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </g>`,
    overdrive: `<g fill="none" stroke-linejoin="round">
      <polygon points="60,6 98,24 98,58 60,76 22,58 22,24" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.6"/>
      <polygon points="60,16 86,29 86,53 60,66 34,53 34,29" fill="rgba(250,204,21,0.24)" stroke="#fde047" stroke-width="2.2"/>
      <text x="60" y="48" text-anchor="middle" fill="#fff" font-size="18" font-weight="900">×2</text>
    </g>`,
    furnace: `<g fill="none" stroke-linecap="round">
      <polygon points="60,10 92,28 92,58 60,74 28,58 28,28" fill="rgba(251,146,60,0.22)" stroke="#fb923c" stroke-width="2.6"/>
      <circle cx="60" cy="42" r="15" fill="rgba(244,63,94,0.45)" stroke="#fde047" stroke-width="2.4"/>
      <circle cx="60" cy="42" r="7" fill="#fff"/>
    </g>`,
    photon: `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="66,6 34,44 56,44 46,78 86,36 62,36" fill="rgba(56,189,248,0.34)" stroke="#7dd3fc" stroke-width="2.4"/>
      <circle cx="60" cy="42" r="28" stroke="#fde047" stroke-width="1.5" stroke-dasharray="4 4"/>
    </g>`,
    lasergrid: `<g fill="none" stroke-linecap="round">
      <line x1="14" y1="16" x2="106" y2="68" stroke="#f43f5e" stroke-width="3"/>
      <line x1="14" y1="68" x2="106" y2="16" stroke="#38bdf8" stroke-width="3"/>
      <line x1="14" y1="42" x2="106" y2="42" stroke="#fde047" stroke-width="3.6"/>
      <circle cx="60" cy="42" r="10" fill="#fff" opacity="0.85"/>
    </g>`,
    siphon: `<g fill="none" stroke-linecap="round">
      <path d="M98 20 Q60 12 24 62" stroke="#a855f7" stroke-width="6" opacity="0.5"/>
      <path d="M98 20 Q60 12 24 62" stroke="#34d399" stroke-width="2.6"/>
      <circle cx="24" cy="62" r="10" fill="rgba(52,211,153,0.4)" stroke="#6ee7b7" stroke-width="2"/>
      <circle cx="96" cy="22" r="8" fill="rgba(244,63,94,0.5)" stroke="#fb7185" stroke-width="2"/>
    </g>`,
    omega: `<g fill="none" stroke-linecap="round">
      <line x1="10" y1="18" x2="108" y2="34" stroke="#facc15" stroke-width="4.5"/>
      <line x1="10" y1="34" x2="108" y2="40" stroke="#f43f5e" stroke-width="6"/>
      <line x1="10" y1="50" x2="108" y2="44" stroke="#e879f9" stroke-width="5.5"/>
      <line x1="10" y1="66" x2="108" y2="50" stroke="#38bdf8" stroke-width="4.5"/>
      <circle cx="104" cy="42" r="14" fill="#fff" opacity="0.8"/>
    </g>`,
    mark: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="24" stroke="#e879f9" stroke-width="2.4"/>
      <circle cx="60" cy="42" r="12" stroke="#f43f5e" stroke-width="2.2" stroke-dasharray="4 3"/>
      <path d="M60 8 V24 M60 60 V76 M26 42 H42 M78 42 H94" stroke="#f5d0fe" stroke-width="2.8"/>
      <circle cx="60" cy="42" r="4" fill="#fff"/>
    </g>`,
    viper: `<g fill="none" stroke-linecap="round">
      <line x1="14" y1="22" x2="96" y2="26" stroke="#e879f9" stroke-width="3.2"/>
      <line x1="20" y1="42" x2="106" y2="42" stroke="#f43f5e" stroke-width="4.2"/>
      <line x1="14" y1="62" x2="96" y2="58" stroke="#c084fc" stroke-width="3.2"/>
      <polygon points="108,42 94,35 97,42 94,49" fill="#fff"/>
    </g>`,
    reap: `<g fill="none" stroke-linecap="round">
      <path d="M22 66 Q44 10 102 18 Q68 38 42 70" fill="rgba(244,63,94,0.34)" stroke="#f43f5e" stroke-width="3"/>
      <path d="M26 64 Q48 16 98 20" stroke="#fff" stroke-width="2"/>
    </g>`,
    clone: `<g stroke-linejoin="round">
      <polygon points="34,42 52,22 52,62" fill="rgba(168,85,247,0.22)" stroke="#a855f7" stroke-width="2"/>
      <polygon points="56,42 78,18 78,66" fill="rgba(232,121,249,0.38)" stroke="#e879f9" stroke-width="2.6"/>
      <polygon points="82,42 98,26 98,58" fill="rgba(244,63,94,0.25)" stroke="#fb7185" stroke-width="2"/>
    </g>`,
    cuts: `<g fill="none" stroke-linecap="round">
      <path d="M14 20 L102 64" stroke="#e879f9" stroke-width="3.4"/>
      <path d="M16 64 L104 18" stroke="#f43f5e" stroke-width="3.8"/>
      <path d="M28 12 L88 72" stroke="#f5d0fe" stroke-width="2.4"/>
      <path d="M12 42 L108 42" stroke="#fde047" stroke-width="2.8"/>
      <circle cx="60" cy="42" r="10" fill="#fff" opacity="0.65"/>
    </g>`,
    wingman: `<g stroke-linejoin="round">
      <polygon points="60,12 74,30 60,38 46,30" fill="rgba(52,211,153,0.42)" stroke="#34d399" stroke-width="2.4"/>
      <polygon points="28,44 42,56 28,66 16,56" fill="rgba(250,204,21,0.32)" stroke="#facc15" stroke-width="2"/>
      <polygon points="92,44 104,56 92,66 78,56" fill="rgba(250,204,21,0.32)" stroke="#facc15" stroke-width="2"/>
      <line x1="60" y1="38" x2="28" y2="56" stroke="#6ee7b7" stroke-width="1.4" stroke-dasharray="3 3"/>
      <line x1="60" y1="38" x2="92" y2="56" stroke="#6ee7b7" stroke-width="1.4" stroke-dasharray="3 3"/>
    </g>`,
    psi: `<g fill="none" stroke-linecap="round">
      <ellipse cx="60" cy="42" rx="34" ry="14" stroke="#34d399" stroke-width="2.4" transform="rotate(-20 60 42)"/>
      <ellipse cx="60" cy="42" rx="34" ry="14" stroke="#facc15" stroke-width="2.2" transform="rotate(20 60 42)"/>
      <circle cx="60" cy="42" r="10" fill="rgba(52,211,153,0.5)" stroke="#fff" stroke-width="2"/>
    </g>`,
    volley: `<g fill="none" stroke-linecap="round">
      <line x1="20" y1="18" x2="100" y2="38" stroke="#34d399" stroke-width="3.6"/>
      <line x1="16" y1="42" x2="104" y2="42" stroke="#facc15" stroke-width="4.4"/>
      <line x1="20" y1="66" x2="100" y2="46" stroke="#34d399" stroke-width="3.6"/>
      <circle cx="100" cy="42" r="12" fill="#6ee7b7" opacity="0.5"/>
    </g>`,
    citadel: `<g stroke-linejoin="round">
      <polygon points="60,8 96,22 92,64 60,76 28,64 24,22" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" stroke-width="3"/>
      <polygon points="60,18 82,28 80,56 60,65 40,56 38,28" fill="rgba(56,189,248,0.28)" stroke="#bae6fd" stroke-width="2"/>
      <rect x="54" y="34" width="12" height="16" rx="2" fill="#fff"/>
    </g>`,
    corona: `<g fill="none" stroke-linecap="round">
      <circle cx="60" cy="42" r="22" fill="rgba(251,146,60,0.4)" stroke="#fde047" stroke-width="3"/>
      <path d="M60 6 V16 M60 68 V78 M24 42 H34 M86 42 H96 M34 16 L41 23 M79 61 L86 68 M86 16 L79 23 M41 61 L34 68" stroke="#f43f5e" stroke-width="3.2"/>
    </g>`,
    magma: `<g fill="none" stroke-linecap="round">
      <path d="M18 18 Q48 48 98 66" stroke="#fb923c" stroke-width="8" opacity="0.5"/>
      <path d="M18 18 Q48 48 98 66" stroke="#fde047" stroke-width="3.2"/>
      <circle cx="38" cy="36" r="7" fill="#f43f5e"/>
      <circle cx="68" cy="52" r="9" fill="#fb923c"/>
      <circle cx="96" cy="64" r="6" fill="#fef08a"/>
    </g>`,
    ambush: `<g fill="none" stroke-linecap="round">
      <polygon points="20,42 98,18 76,42 98,66" fill="rgba(56,189,248,0.28)" stroke="#7dd3fc" stroke-width="2.4"/>
      <line x1="12" y1="42" x2="72" y2="42" stroke="#fde047" stroke-width="3"/>
    </g>`
  };

  const RELIC_ICON = {
    core: `<circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="4" fill="currentColor"/>`,
    flame: `<path d="M16 4 C21 11 24 15 24 20 A8 8 0 0 1 8 20 C8 14 12 10 16 4 Z" fill="currentColor" opacity="0.9"/>`,
    hex: `<polygon points="16,4 26,10 26,22 16,28 6,22 6,10" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="3.2" fill="currentColor"/>`,
    lens: `<ellipse cx="16" cy="16" rx="11" ry="6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="3.5" fill="currentColor"/>`,
    bolt: `<polygon points="18,4 9,17 15,17 13,28 23,14 17,14" fill="currentColor"/>`,
    med: `<path d="M16 7 L16 25 M7 16 L25 16" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/>`,
    target: `<circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 4 V9 M16 23 V28 M4 16 H9 M23 16 H28" stroke="currentColor" stroke-width="2"/>`,
    warp: `<path d="M6 22 Q16 6 26 10 Q18 18 24 25 Z" fill="currentColor" opacity="0.9"/>`,
    prism: `<polygon points="16,5 27,25 5,25" fill="none" stroke="currentColor" stroke-width="2.2"/><line x1="16" y1="5" x2="16" y2="25" stroke="currentColor" stroke-width="1.3"/>`,
    eye: `<path d="M4 16 Q16 6 28 16 Q16 26 4 16 Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="3.5" fill="currentColor"/>`,
    coin: `<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2.2"/><polygon points="16,10 20,16 16,22 12,16" fill="currentColor"/>`,
    spikes: `<polygon points="16,4 19,12 28,12 21,18 24,27 16,22 8,27 11,18 4,12 13,12" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
    nova: `<polygon points="16,3 19,13 29,16 19,19 16,29 13,19 3,16 13,13" fill="currentColor"/>`,
    dome: `<path d="M5 23 A11 11 0 0 1 27 23 Z" fill="none" stroke="currentColor" stroke-width="2.2"/>`,
    // Potion extra icons
    shield: `<polygon points="16,4 26,9 26,18 16,28 6,18 6,9" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="2.2"/>`,
    bomb: `<circle cx="16" cy="18" r="8" fill="currentColor" opacity="0.85"/><path d="M16 10 Q19 5 24 6" fill="none" stroke="currentColor" stroke-width="2.2"/>`,
    cards: `<rect x="7" y="9" width="11" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="6" width="11" height="15" rx="2" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="2"/>`,
    emp: `<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><polyline points="8,16 13,16 15,10 18,22 20,16 24,16" fill="none" stroke="currentColor" stroke-width="2"/>`,
    sync: `<circle cx="12" cy="16" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="20" cy="16" r="6" fill="none" stroke="currentColor" stroke-width="2"/>`,
    reactor: `<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2.2"/><polygon points="17,6 11,17 16,17 15,26 21,15 16,15" fill="currentColor"/>`,
    astrolabe: `<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="16" cy="16" rx="11" ry="4.5" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(35 16 16)"/><circle cx="16" cy="16" r="3" fill="currentColor"/>`,
    crown: `<polygon points="5,23 7,10 13,16 16,7 19,16 25,10 27,23" fill="currentColor" opacity="0.9"/>`,
    drone: `<polygon points="16,5 25,16 16,23 7,16" fill="currentColor" opacity="0.35" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="15" r="3" fill="currentColor"/>`
  };

  function cardSvg(artKey, type = 'attack') {
    const bg = CARD_BG[type] || CARD_BG.attack;
    const inner = CARD_ART[artKey] || CARD_ART.laser;
    return `<svg viewBox="0 0 120 84" class="card-art-svg" aria-hidden="true">${bg}${inner}</svg>`;
  }

  function relicSvg(iconKey) {
    const inner = RELIC_ICON[iconKey] || RELIC_ICON.core;
    return `<svg viewBox="0 0 32 32" class="relic-svg" aria-hidden="true">${inner}</svg>`;
  }

  function potionSvg(iconKey) {
    const inner = RELIC_ICON[iconKey] || RELIC_ICON.bolt;
    return `<svg viewBox="0 0 32 32" class="potion-svg" aria-hidden="true">
      <rect x="12" y="2" width="8" height="4" rx="1.5" fill="currentColor" opacity="0.7"/>
      <polygon points="10,6 22,6 27,13 27,25 22,30 10,30 5,25 5,13" fill="rgba(7,12,28,0.85)" stroke="currentColor" stroke-width="1.8"/>
      <g transform="translate(4.8, 5.5) scale(0.7)">${inner}</g>
    </svg>`;
  }

  function sceneSvg(kind) {
    if (kind === 'merchant') {
      return `<svg viewBox="0 0 260 110" class="scene-banner-svg">
        <defs><radialGradient id="scM" cx="50%" cy="55%" r="55%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.3"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient></defs>
        <rect width="260" height="110" fill="url(#scM)"/>
        <path d="M20 96 L240 96" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="2"/>
        <!-- Hooded Holographic Cyber Merchant -->
        <path d="M90 96 Q98 44 130 22 Q162 44 170 96 Z" fill="rgba(15,23,42,0.9)" stroke="#38bdf8" stroke-width="2.2"/>
        <ellipse cx="130" cy="54" rx="22" ry="16" fill="#030712" stroke="#818cf8" stroke-width="1.8"/>
        <rect x="116" y="49" width="10" height="4" rx="2" fill="#facc15"/>
        <rect x="134" y="49" width="10" height="4" rx="2" fill="#facc15"/>
        <circle cx="54" cy="48" r="14" fill="none" stroke="#facc15" stroke-width="1.5" stroke-dasharray="4 3"/>
        <polygon points="54,39 60,48 54,57 48,48" fill="#fde047"/>
        <rect x="192" y="34" width="24" height="32" rx="4" fill="rgba(56,189,248,0.2)" stroke="#38bdf8" stroke-width="1.8" transform="rotate(8 204 50)"/>
      </svg>`;
    }
    if (kind === 'rest') {
      return `<svg viewBox="0 0 260 110" class="scene-banner-svg">
        <defs><radialGradient id="scR" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#34d399" stop-opacity="0.28"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient></defs>
        <rect width="260" height="110" fill="url(#scR)"/>
        <ellipse cx="130" cy="58" rx="88" ry="26" fill="none" stroke="#34d399" stroke-width="2" stroke-dasharray="7 5"/>
        <ellipse cx="130" cy="58" rx="56" ry="16" fill="none" stroke="#38bdf8" stroke-width="1.8"/>
        <polygon points="130,22 154,58 130,94 106,58" fill="rgba(15,23,42,0.9)" stroke="#34d399" stroke-width="2.4"/>
        <circle cx="130" cy="58" r="9" fill="#6ee7b7"/>
        <path d="M36 58 H74 M186 58 H224" stroke="#38bdf8" stroke-width="2" opacity="0.6"/>
      </svg>`;
    }
    if (kind === 'forge') {
      return `<svg viewBox="0 0 260 110" class="scene-banner-svg">
        <defs><radialGradient id="scF" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#facc15" stop-opacity="0.3"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient></defs>
        <rect width="260" height="110" fill="url(#scF)"/>
        <polygon points="130,14 176,55 130,96 84,55" fill="rgba(250,204,21,0.12)" stroke="#facc15" stroke-width="2.2"/>
        <circle cx="130" cy="55" r="22" fill="none" stroke="#fb923c" stroke-width="2.4" stroke-dasharray="5 4"/>
        <polygon points="130,36 140,55 130,74 120,55" fill="#fef08a"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 260 110" class="scene-banner-svg">
      <defs><radialGradient id="scA" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#a855f7" stop-opacity="0.34"/><stop offset="100%" stop-color="#050814" stop-opacity="0"/></radialGradient></defs>
      <rect width="260" height="110" fill="url(#scA)"/>
      <ellipse cx="130" cy="55" rx="76" ry="24" fill="none" stroke="#c084fc" stroke-width="2.2" transform="rotate(-12 130 55)"/>
      <ellipse cx="130" cy="55" rx="54" ry="16" fill="none" stroke="#38bdf8" stroke-width="1.8" transform="rotate(14 130 55)"/>
      <circle cx="130" cy="55" r="16" fill="#040712" stroke="#e879f9" stroke-width="2.6"/>
      <circle cx="130" cy="55" r="5" fill="#f5d0fe"/>
    </svg>`;
  }

  function shipPreviewSvg(shipId, color, accent) {
    if (shipId === 'helios') {
      return `<svg viewBox="0 0 120 70" class="ship-preview-svg">
        <defs><linearGradient id="g_${shipId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${accent}"/><stop offset="100%" stop-color="${color}"/></linearGradient></defs>
        <polygon points="108,35 54,12 34,20 18,10 28,35 18,60 34,50 54,58" fill="rgba(15,23,42,0.9)" stroke="url(#g_${shipId})" stroke-width="2.6"/>
        <polygon points="88,35 50,24 42,35 50,46" fill="${color}" opacity="0.4"/>
        <circle cx="56" cy="35" r="5" fill="#fef08a"/>
      </svg>`;
    }
    if (shipId === 'bastion') {
      return `<svg viewBox="0 0 120 70" class="ship-preview-svg">
        <defs><linearGradient id="g_${shipId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${accent}"/><stop offset="100%" stop-color="${color}"/></linearGradient></defs>
        <polygon points="102,26 102,44 76,58 26,54 16,42 16,28 26,16 76,12" fill="rgba(15,23,42,0.9)" stroke="url(#g_${shipId})" stroke-width="2.6"/>
        <polygon points="86,35 66,22 36,24 36,46 66,48" fill="${color}" opacity="0.3" stroke="${accent}" stroke-width="1.4"/>
        <rect x="52" y="31" width="18" height="8" rx="4" fill="#cffafe"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 120 70" class="ship-preview-svg">
      <defs><linearGradient id="g_${shipId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${accent}"/><stop offset="100%" stop-color="${color}"/></linearGradient></defs>
      <polygon points="110,35 62,16 24,10 34,28 18,35 34,42 24,60 62,54" fill="rgba(15,23,42,0.9)" stroke="url(#g_${shipId})" stroke-width="2.6"/>
      <polygon points="94,35 54,26 42,35 54,44" fill="${color}" opacity="0.4"/>
      <ellipse cx="66" cy="35" rx="9" ry="4" fill="#e0f2fe"/>
    </svg>`;
  }

  function ship3DHtml(shipId, altText = '') {
    return `<img src="assets/ships/${shipId}.png" class="ship-3d-img" alt="${altText}" draggable="false" />`;
  }

  AD.Art = { cardSvg, relicSvg, potionSvg, sceneSvg, shipPreviewSvg, ship3DHtml };
})(window.AD = window.AD || {});
