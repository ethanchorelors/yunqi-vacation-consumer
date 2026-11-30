import React, { useLayoutEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getResortCover } from '../data/resortImagery';
import { GradientSlot, ThemeKey } from '../types/resort';

const LOADED_IMAGE_URLS = new Set<string>();

interface ThemeArtworkProps {
  theme: ThemeKey;
  gradient?: GradientSlot;
  className?: string;
  compact?: boolean;
  photoSrc?: string;
  alt?: string;
  disablePhoto?: boolean;
  eager?: boolean;
  showLoadingIndicator?: boolean;
  reduceMotion?: boolean;
}

const GRADIENT_CLASS: Record<GradientSlot, string> = {
  g1: 'theme-g1',
  g2: 'theme-g2',
  g3: 'theme-g3',
  g4: 'theme-g4',
};

export const ThemeArtwork: React.FC<ThemeArtworkProps> = ({
  theme,
  gradient = 'g1',
  className = '',
  compact = false,
  photoSrc,
  alt = '',
  disablePhoto = false,
  eager = false,
  showLoadingIndicator = false,
  reduceMotion = false,
}) => {
  const resolvedPhoto = disablePhoto ? null : photoSrc || getResortCover(theme);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(() =>
    Boolean(resolvedPhoto && LOADED_IMAGE_URLS.has(resolvedPhoto))
  );

  useLayoutEffect(() => {
    setPhotoFailed(false);
    if (!resolvedPhoto) {
      setPhotoLoaded(false);
      return;
    }
    const imgEl = imgRef.current;
    if (
      LOADED_IMAGE_URLS.has(resolvedPhoto) ||
      (imgEl && imgEl.complete && imgEl.naturalWidth > 0)
    ) {
      LOADED_IMAGE_URLS.add(resolvedPhoto);
      setPhotoLoaded(true);
    } else {
      setPhotoLoaded(false);
    }
  }, [resolvedPhoto]);

  const isLoading = Boolean(
    showLoadingIndicator && resolvedPhoto && !photoFailed && !photoLoaded
  );

  return (
    <div
      className={`relative overflow-hidden select-none ${GRADIENT_CLASS[gradient]} ${className}`}
      aria-hidden={alt ? undefined : true}
    >
      {/* Subtle atmospheric light orb */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: compact ? '72px' : '150px',
          height: compact ? '72px' : '150px',
          top: compact ? '-18px' : '-28px',
          right: compact ? '-14px' : '8%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 70%)',
        }}
      />

      {/* Bespoke theme landscape illustration */}
      <svg
        viewBox="0 0 400 220"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        {theme === 'ocean' && (
          <g>
            {/* Sun / moon reflection */}
            <circle cx="305" cy="64" r="24" fill="rgba(255,255,255,0.34)" />
            <circle cx="305" cy="64" r="14" fill="rgba(255,255,255,0.45)" />
            {/* Distant island ridge */}
            <path
              d="M0 148 Q65 118 135 138 T275 132 T400 144 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.16)"
            />
            {/* Sailboat silhouette */}
            <g transform="translate(228, 86)">
              <path d="M18 0 L18 46 L42 46 Z" fill="rgba(255,255,255,0.72)" />
              <path d="M15 8 L15 46 L0 46 Z" fill="rgba(255,255,255,0.48)" />
              <path d="M-4 50 L46 50 L38 58 L4 58 Z" fill="rgba(255,255,255,0.68)" />
            </g>
            {/* Layered ocean waves */}
            <path
              d="M0 162 Q50 148 100 162 T200 162 T300 162 T400 162 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.20)"
            />
            <path
              d="M0 182 Q60 170 120 182 T240 182 T360 182 L400 182 L400 220 L0 220 Z"
              fill="rgba(10,36,56,0.16)"
            />
          </g>
        )}

        {theme === 'forest' && (
          <g>
            {/* Cloud mist */}
            <ellipse cx="110" cy="68" rx="70" ry="16" fill="rgba(255,255,255,0.24)" />
            <ellipse cx="295" cy="52" rx="84" ry="18" fill="rgba(255,255,255,0.20)" />
            {/* Far mountain */}
            <path
              d="M0 154 L76 92 L152 134 L242 74 L334 128 L400 96 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.18)"
            />
            {/* Mid mountain */}
            <path
              d="M0 172 L95 118 L188 158 L286 106 L400 156 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.22)"
            />
            {/* Bamboo / pine silhouettes */}
            <g fill="rgba(12,48,42,0.24)">
              <path d="M44 220 L54 150 L64 220 Z" />
              <path d="M62 220 L75 136 L88 220 Z" />
              <path d="M318 220 L330 142 L342 220 Z" />
              <path d="M342 220 L356 128 L370 220 Z" />
            </g>
          </g>
        )}

        {theme === 'heritage' && (
          <g>
            {/* Soft sun halo */}
            <circle cx="96" cy="68" r="28" fill="rgba(255,255,255,0.26)" />
            {/* Distant hills */}
            <path
              d="M0 144 Q120 112 240 138 T400 130 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.16)"
            />
            {/* Huizhou Ma-Tou-Qiang (horse-head wall) silhouettes */}
            <g fill="rgba(255,255,255,0.34)">
              <path d="M54 220 L54 134 L72 134 L72 122 L92 122 L92 110 L124 110 L124 126 L144 126 L144 220 Z" />
              <path d="M158 220 L158 144 L184 144 L184 128 L224 128 L224 142 L248 142 L248 220 Z" />
              <path d="M262 220 L262 128 L290 128 L290 116 L328 116 L328 134 L352 134 L352 220 Z" />
            </g>
            {/* Arch bridge & water reflection */}
            <path
              d="M0 184 Q200 176 400 184 L400 220 L0 220 Z"
              fill="rgba(54,32,20,0.18)"
            />
          </g>
        )}

        {theme === 'grassland' && (
          <g>
            <circle cx="315" cy="56" r="24" fill="rgba(255,255,255,0.32)" />
            {/* Rolling hills */}
            <path
              d="M0 146 Q105 110 215 138 T400 126 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.18)"
            />
            <path
              d="M0 168 Q130 138 250 164 T400 152 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.22)"
            />
            {/* Yurt silhouette */}
            <g transform="translate(232, 128)">
              <path d="M0 24 Q28 4 56 24 L56 44 L0 44 Z" fill="rgba(255,255,255,0.72)" />
              <rect x="23" y="28" width="10" height="16" rx="1" fill="rgba(65,101,21,0.35)" />
            </g>
            <g transform="translate(178, 138) scale(0.72)">
              <path d="M0 24 Q28 4 56 24 L56 44 L0 44 Z" fill="rgba(255,255,255,0.56)" />
            </g>
          </g>
        )}

        {theme === 'snow' && (
          <g>
            {/* Snowflakes / stars */}
            <circle cx="72" cy="52" r="2.5" fill="rgba(255,255,255,0.65)" />
            <circle cx="154" cy="36" r="2" fill="rgba(255,255,255,0.55)" />
            <circle cx="268" cy="48" r="3" fill="rgba(255,255,255,0.7)" />
            <circle cx="344" cy="64" r="2" fill="rgba(255,255,255,0.55)" />
            {/* Alpine peaks */}
            <path
              d="M0 168 L84 82 L154 142 L238 62 L326 138 L400 94 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.34)"
            />
            {/* Snow cap highlights */}
            <path
              d="M238 62 L212 96 L228 92 L238 104 L250 90 L264 95 Z"
              fill="rgba(255,255,255,0.75)"
            />
            <path
              d="M84 82 L64 108 L78 105 L86 114 L96 104 L106 108 Z"
              fill="rgba(255,255,255,0.65)"
            />
            {/* Steaming hot spring curve */}
            <path
              d="M0 184 Q120 170 240 186 T400 176 L400 220 L0 220 Z"
              fill="rgba(30,58,82,0.18)"
            />
          </g>
        )}

        {theme === 'city' && (
          <g>
            {/* Dusk glow */}
            <circle cx="290" cy="64" r="32" fill="rgba(255,255,255,0.22)" />
            {/* Skyline silhouettes */}
            <g fill="rgba(255,255,255,0.24)">
              <rect x="30" y="114" width="32" height="106" rx="2" />
              <rect x="72" y="88" width="42" height="132" rx="2" />
              <rect x="124" y="128" width="34" height="92" rx="2" />
              <rect x="170" y="64" width="46" height="156" rx="2" />
              <path d="M193 42 L193 64" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" />
              <rect x="228" y="102" width="38" height="118" rx="2" />
              <rect x="278" y="76" width="48" height="144" rx="2" />
              <rect x="338" y="118" width="36" height="102" rx="2" />
            </g>
            {/* Rooftop window lights */}
            <g fill="rgba(255,255,255,0.55)">
              <rect x="180" y="78" width="6" height="6" rx="1" />
              <rect x="194" y="78" width="6" height="6" rx="1" />
              <rect x="180" y="92" width="6" height="6" rx="1" />
              <rect x="290" y="92" width="6" height="6" rx="1" />
              <rect x="304" y="92" width="6" height="6" rx="1" />
              <rect x="84" y="104" width="6" height="6" rx="1" />
            </g>
          </g>
        )}

        {theme === 'desert' && (
          <g>
            {/* Desert sun & stars */}
            <circle cx="304" cy="58" r="24" fill="rgba(255,244,224,0.34)" />
            <circle cx="88" cy="48" r="2.2" fill="rgba(255,255,255,0.58)" />
            <circle cx="144" cy="36" r="1.8" fill="rgba(255,255,255,0.48)" />
            {/* Far sweeping dune */}
            <path
              d="M0 144 Q115 92 228 136 T400 116 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.20)"
            />
            {/* Mid crisp dune ridge */}
            <path
              d="M0 170 Q95 124 205 162 T400 148 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.28)"
            />
            {/* Crescent oasis shadow & pool */}
            <path
              d="M110 192 Q215 174 318 192 Q215 206 110 192 Z"
              fill="rgba(12,92,88,0.35)"
            />
          </g>
        )}

        {theme === 'blossom' && (
          <g>
            {/* Spring mist & soft sun */}
            <circle cx="298" cy="60" r="26" fill="rgba(255,255,255,0.28)" />
            <ellipse cx="120" cy="66" rx="76" ry="15" fill="rgba(255,255,255,0.20)" />
            {/* Distant valley hills */}
            <path
              d="M0 152 Q110 104 220 142 T400 124 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.18)"
            />
            {/* Blossom canopy clusters */}
            <g fill="rgba(255,232,240,0.42)">
              <circle cx="72" cy="148" r="26" />
              <circle cx="104" cy="156" r="22" />
              <circle cx="312" cy="144" r="28" />
              <circle cx="344" cy="154" r="22" />
            </g>
            {/* Floating petals */}
            <g fill="rgba(255,255,255,0.72)">
              <ellipse cx="164" cy="96" rx="4" ry="2.2" transform="rotate(-24 164 96)" />
              <ellipse cx="218" cy="78" rx="3.5" ry="2" transform="rotate(18 218 78)" />
              <ellipse cx="246" cy="116" rx="4" ry="2.2" transform="rotate(-32 246 116)" />
            </g>
            {/* Foreground spring slope */}
            <path
              d="M0 178 Q150 156 290 176 L400 168 L400 220 L0 220 Z"
              fill="rgba(72,22,40,0.16)"
            />
          </g>
        )}

        {theme === 'autumn' && (
          <g>
            {/* Crisp autumn sun */}
            <circle cx="96" cy="58" r="24" fill="rgba(255,244,210,0.34)" />
            {/* Far mountain ridges */}
            <path
              d="M0 152 L82 94 L168 138 L262 84 L348 134 L400 104 L400 220 L0 220 Z"
              fill="rgba(255,255,255,0.18)"
            />
            {/* Ginkgo & birch tree silhouettes */}
            <g fill="rgba(255,232,168,0.46)">
              <circle cx="64" cy="142" r="20" />
              <circle cx="92" cy="152" r="16" />
              <circle cx="316" cy="136" r="22" />
              <circle cx="346" cy="148" r="18" />
            </g>
            {/* Golden lake reflection */}
            <path
              d="M0 176 Q140 162 280 176 T400 170 L400 220 L0 220 Z"
              fill="rgba(74,46,8,0.18)"
            />
            <rect x="64" y="188" width="44" height="3" rx="1.5" fill="rgba(255,244,210,0.48)" />
            <rect x="262" y="194" width="56" height="3" rx="1.5" fill="rgba(255,244,210,0.42)" />
          </g>
        )}
      </svg>
      {resolvedPhoto && !photoFailed && (
        <img
          ref={imgRef}
          src={resolvedPhoto}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => {
            if (resolvedPhoto) {
              LOADED_IMAGE_URLS.add(resolvedPhoto);
            }
            setPhotoLoaded(true);
          }}
          onError={() => setPhotoFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover ${
            showLoadingIndicator
              ? `${reduceMotion ? '' : 'transition-opacity duration-200 '}${
                  photoLoaded ? 'opacity-100' : 'opacity-0'
                }`
              : ''
          }`}
        />
      )}
      {isLoading && (
        <div
          role="status"
          aria-label="正在加载高清实景图"
          className="absolute inset-0 z-[2] flex items-center justify-center pointer-events-none"
        >
          <div
            className={`absolute inset-0 bg-gradient-to-tr from-black/25 via-white/12 to-black/20 ${
              reduceMotion ? '' : 'animate-pulse'
            }`}
          />
          <span className="relative w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/15 shadow-lg flex items-center justify-center">
            <Loader2
              className={`w-[18px] h-[18px] text-white/90 ${
                reduceMotion ? '' : 'animate-spin'
              }`}
            />
          </span>
        </div>
      )}
    </div>
  );
};
