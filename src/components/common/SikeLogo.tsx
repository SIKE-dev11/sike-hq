import React from 'react';

const SK_LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_5527670aae4bd742_7947a268.png';

interface SikeLogoProps {
  size?: number;
  className?: string;
}

/**
 * Compact SIKE metallic SK monogram mark derived directly from the official reference artwork.
 */
export const SikeLogo: React.FC<SikeLogoProps> = ({ size = 22, className = '' }) => (
  <span
    aria-hidden="true"
    className={`relative inline-flex items-center justify-center rounded-md border border-[#8ec499]/55 bg-[#09120c] overflow-hidden shrink-0 ${className}`}
    style={{ width: size, height: size }}
  >
    <img
      src={SK_LOGO_SRC}
      alt="SIKE SK monogram"
      draggable={false}
      decoding="async"
      className="absolute max-w-none select-none pointer-events-none"
      style={{
        width: '285%',
        height: '285%',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -42%)',
        filter: 'brightness(1.32) contrast(1.22) saturate(0.75)',
        mixBlendMode: 'screen',
      }}
    />
  </span>
);
