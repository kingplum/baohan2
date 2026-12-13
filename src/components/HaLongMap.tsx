import { Home } from 'lucide-react';
import { LandmarkItem } from '../types/cms';

interface HaLongMapProps {
  landmarks: LandmarkItem[];
  selectedLandmarkId: string;
  onSelectLandmark: (id: string) => void;
}

export function HaLongMap({ landmarks, selectedLandmarkId, onSelectLandmark }: HaLongMapProps) {
  const active = landmarks.find((l) => l.id === selectedLandmarkId) ?? landmarks[0];

  return (
    <div className="relative w-full aspect-[16/10] bg-[#EFE3CF] rounded-sm border border-[#E2D3B8] overflow-hidden select-none">
      {/* Stylized Bãi Cháy Coastline & Vịnh Hạ Long Water */}
      <svg
        viewBox="0 0 600 375"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {/* Subtle map grid */}
        <path
          d="M0 95 H600 M0 190 H600 M0 285 H600 M150 0 V375 M300 0 V375 M450 0 V375"
          stroke="#E4D4BA"
          strokeWidth="1"
          opacity="0.65"
        />

        {/* Vịnh Hạ Long bay contour on right */}
        <path
          d="M490 0 C455 55 465 110 430 165 C395 220 400 280 355 375 L600 375 L600 0 Z"
          fill="#DEC29B"
          opacity="0.7"
        />

        {/* Karst islands in the bay */}
        <ellipse cx="475" cy="255" rx="22" ry="12" fill="#CFA97A" opacity="0.75" />
        <ellipse cx="535" cy="215" rx="28" ry="13" fill="#CFA97A" opacity="0.75" />
        <ellipse cx="505" cy="315" rx="30" ry="11" fill="#CFA97A" opacity="0.75" />
        <ellipse cx="445" cy="340" rx="18" ry="8" fill="#CFA97A" opacity="0.7" />

        {/* Bãi Cháy Bridge dashed road */}
        <path
          d="M360 15 Q425 45 470 115 T565 190"
          fill="none"
          stroke="#A8804E"
          strokeWidth="2"
          strokeDasharray="6 5"
          opacity="0.75"
        />

        {/* Inner road loop */}
        <path
          d="M110 210 Q235 165 375 215 T445 310"
          fill="none"
          stroke="#DFCDB0"
          strokeWidth="3"
        />
      </svg>

      {/* Map Area Labels */}
      <span className="absolute top-3.5 left-4 text-[11px] font-semibold tracking-[0.16em] text-[#4A2E14]">
        BÃI CHÁY
      </span>
      <span className="absolute top-5 right-[18%] text-[10px] text-[#7D6145]">
        Cầu Bãi Cháy
      </span>
      <span className="absolute bottom-3.5 right-5 font-accent italic font-semibold text-lg text-[#583011]">
        Vịnh Hạ Long
      </span>

      {/* Hotel Center Pin */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
        style={{ left: '43%', top: '44%' }}
      >
        <div className="w-8 h-8 rounded-full bg-[#4A2E14] text-white flex items-center justify-center shadow-md ring-4 ring-[#4A2E14]/15">
          <Home className="w-4 h-4" />
        </div>
        <span className="mt-1 px-2 py-0.5 bg-white/90 text-[10px] font-semibold text-[#4A2E14] rounded shadow-sm whitespace-nowrap">
          Bảo Hân Hotel
        </span>
      </div>

      {/* Active Pin Tooltip */}
      {active && (
        <div
          className="absolute -translate-x-1/2 -translate-y-[165%] z-20 px-3 py-1 bg-[#4A2E14] text-white text-[11px] font-medium rounded shadow-md whitespace-nowrap pointer-events-none"
          style={{ left: `${active.mapX}%`, top: `${active.mapY}%` }}
        >
          {active.name}
        </div>
      )}

      {/* Interactive Landmark Pins */}
      {landmarks.map((lm) => {
        const isSel = lm.id === active?.id;
        return (
          <button
            key={lm.id}
            type="button"
            onClick={() => onSelectLandmark(lm.id)}
            aria-label={lm.name}
            style={{ left: `${lm.mapX}%`, top: `${lm.mapY}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center transition-transform ${
              isSel
                ? 'z-20 bg-[#A47B48] text-white scale-110 ring-4 ring-[#A47B48]/25 shadow-md'
                : 'z-10 bg-[#D7BD97] text-[#4A2E14] hover:bg-[#A47B48] hover:text-white'
            }`}
          >
            {lm.order}
          </button>
        );
      })}
    </div>
  );
}
