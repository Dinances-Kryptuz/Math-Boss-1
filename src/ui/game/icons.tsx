// Small original UI icons (inline SVG, drawn with the same thick-outline, flat-colour style as the battlefield).
import type { ReactNode } from 'react';
const P = { stroke: '#1d2433', strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const Svg = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="mb-icon">{children}</svg>
);

export const CoinIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx={12} cy={12} r={9} fill="#f5b82e" {...P} /><circle cx={12} cy={12} r={5} fill="none" stroke="#b9791a" strokeWidth={1.8} /></Svg>
);
export const SwordIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M5 19 L16 8 L19 5 L19 9 L8 20 Z" fill="#dfe6f1" {...P} /><path d="M4 16 L8 20 M3 21 L6 18" fill="none" {...P} /></Svg>
);
export const BossIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx={12} cy={13} r={8} fill="#7ccf61" {...P} /><path d="M6 8 L5 3 L10 6 M18 8 L19 3 L14 6" fill="#f4efdc" {...P} /><circle cx={9} cy={12} r={1.4} fill="#1d2433" /><circle cx={15} cy={12} r={1.4} fill="#1d2433" /><path d="M8.5 16.5 L15.5 16.5" fill="none" {...P} /></Svg>
);
export const CastleIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M4 20 V8 H7 V10 H9 V8 H11 V10 H13 V8 H15 V10 H17 V8 H20 V20 Z" fill="#c4bfb2" {...P} /><path d="M10.5 20 V15 Q12 13 13.5 15 V20" fill="#5a3a22" {...P} /></Svg>
);
export const ScrollIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M6 4 H18 V18 Q18 20 16 20 H8 Q6 20 6 18 Z" fill="#fff4d6" {...P} /><path d="M9 9 H15 M9 13 H15" fill="none" {...P} /></Svg>
);
export const StarIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 3 L14.6 9 L21 9.6 L16.2 13.8 L17.7 20 L12 16.7 L6.3 20 L7.8 13.8 L3 9.6 L9.4 9 Z" fill="#ffd43b" {...P} /></Svg>
);
export const HammerIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M5 20 L13 12" fill="none" stroke="#8a5a2b" strokeWidth={3.4} strokeLinecap="round" /><path d="M10 5 L17 4 L20 8 L14 11 Z" fill="#aeb7c6" {...P} /></Svg>
);
export const BoltIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M13 3 L5 14 H11 L10 21 L19 9 H13 Z" fill="#ffd43b" {...P} /></Svg>
);
export const LogoMark = ({ size = 30 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
    <path d="M16 2 L28 6 V16 Q28 25 16 30 Q4 25 4 16 V6 Z" fill="#d6453d" stroke="#1d2433" strokeWidth={2.4} strokeLinejoin="round" />
    <path d="M10 22 L21 9 M21 9 L23 7 L23 12 M9 24 L12 21" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const TimerIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx={12} cy={13.5} r={7.5} fill="#e9edf5" {...P} /><path d="M12 13.5 V9 M12 13.5 L15 15.5 M10 3.5 H14" fill="none" {...P} /></Svg>
);
export const TargetIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx={12} cy={12} r={8.5} fill="#fff" {...P} /><circle cx={12} cy={12} r={4.8} fill="#d6453d" {...P} /><circle cx={12} cy={12} r={1.4} fill="#fff" stroke="none" /></Svg>
);
export const BurstIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 2.5 L14.2 8.2 L20 6.5 L16.6 11.6 L21.5 15 L15.6 15.6 L15.4 21.5 L12 16.8 L8.6 21.5 L8.4 15.6 L2.5 15 L7.4 11.6 L4 6.5 L9.8 8.2 Z" fill="#ff8a3d" {...P} /></Svg>
);
export const WallIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><rect x={3.5} y={5} width={17} height={14} fill="#d3cec1" {...P} /><path d="M3.5 10 H20.5 M3.5 14.5 H20.5 M9 5 V10 M15 10 V14.5 M9 14.5 V19" fill="none" {...P} /></Svg>
);
export const ShieldIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 3 L20 6 V12 Q20 18.5 12 21.5 Q4 18.5 4 12 V6 Z" fill="#aeb7c6" {...P} /><path d="M12 6.5 V18 M7.5 10.5 H16.5" fill="none" {...P} /></Svg>
);
export const FlagIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M6 21 V3.5" fill="none" {...P} /><path d="M6 4.5 H19 L16 9 L19 13.5 H6 Z" fill="#d6453d" {...P} /></Svg>
);
export const CheckIcon = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx={12} cy={12} r={9} fill="#5bbf6b" {...P} /><path d="M7.5 12.5 L10.8 15.8 L16.8 8.8" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
