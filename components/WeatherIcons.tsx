import React from 'react';

export type WeatherIconKind =
  | 'thunderstorm'
  | 'heavy-rain'
  | 'rain'
  | 'cloudy'
  | 'partly-cloudy'
  | 'sun'
  | 'sunset'
  | 'moon'
  | 'moon-cloudy'
  | 'blowing-dust'
  | 'haze'
  | 'fog'
  | 'smoky'
  | 'breezy'
  | 'windy'
  | 'drizzle'
  | 'isolated-thunder'
  | 'sun-showers'
  | 'strong-storm'
  | 'frigid'
  | 'hail'
  | 'flurries'
  | 'sleet'
  | 'snow'
  | 'sun-flurries'
  | 'wintry-mix'
  | 'blizzard'
  | 'blowing-snow'
  | 'freezing-drizzle'
  | 'freezing-rain'
  | 'hurricane'
  | 'tropical-storm';

interface WeatherIconProps {
  kind: WeatherIconKind;
  className?: string;
}

/**
 * Crisp multi-tone SVG weather glyphs styled after Apple SF Symbols weather icons.
 */
export function WeatherIcon({ kind, className = 'w-6 h-6' }: WeatherIconProps) {
  switch (kind) {
    case 'sun':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="5.4" fill="url(#sunCoreGrad)" />
          <g stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round">
            <line x1="14" y1="3.6" x2="14" y2="6.1" />
            <line x1="14" y1="21.9" x2="14" y2="24.4" />
            <line x1="3.6" y1="14" x2="6.1" y2="14" />
            <line x1="21.9" y1="14" x2="24.4" y2="14" />
            <line x1="6.65" y1="6.65" x2="8.4" y2="8.4" />
            <line x1="19.6" y1="19.6" x2="21.35" y2="21.35" />
            <line x1="21.35" y1="6.65" x2="19.6" y2="8.4" />
            <line x1="8.4" y1="19.6" x2="6.65" y2="21.35" />
          </g>
          <defs>
            <radialGradient id="sunCoreGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(12.5 12) rotate(45) scale(8)">
              <stop stopColor="#FEF08A" />
              <stop offset="1" stopColor="#FACC15" />
            </radialGradient>
          </defs>
        </svg>
      );

    case 'sunset':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.5 18.2a5.5 5.5 0 0 1 11 0H8.5Z" fill="url(#sunsetDiscGrad)" />
          <g stroke="#FCD34D" strokeWidth="1.6" strokeLinecap="round">
            <line x1="14" y1="7.5" x2="14" y2="9.8" />
            <line x1="7.3" y1="11.3" x2="9.1" y2="12.7" />
            <line x1="20.7" y1="11.3" x2="18.9" y2="12.7" />
          </g>
          <line x1="4.5" y1="18.4" x2="23.5" y2="18.4" stroke="#E2E8F0" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="8.2" y1="21.8" x2="19.8" y2="21.8" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
          <defs>
            <linearGradient id="sunsetDiscGrad" x1="14" y1="12.5" x2="14" y2="18.5" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FDE047" />
              <stop offset="1" stopColor="#FB923C" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'moon':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M19.8 17.5a7.2 7.2 0 0 1-9.3-9.3 7.3 7.3 0 1 0 9.3 9.3Z"
            fill="url(#moonCrescentGrad)"
          />
          <circle cx="19.8" cy="8.2" r="1.05" fill="#E2E8F0" />
          <circle cx="22.4" cy="11.6" r="0.7" fill="#CBD5E1" />
          <defs>
            <linearGradient id="moonCrescentGrad" x1="8" y1="7" x2="20" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'moon-cloudy':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M21.2 13.8a4.5 4.5 0 0 1-5.8-5.8 4.6 4.6 0 1 0 5.8 5.8Z"
            fill="#E2E8F0"
          />
          <path
            d="M7.6 20h10.8a3.8 3.8 0 0 0 .5-7.56A5.2 5.2 0 0 0 8.8 11.3a4.35 4.35 0 0 0-1.2 8.7Z"
            fill="url(#moonCloudGrad)"
          />
          <defs>
            <linearGradient id="moonCloudGrad" x1="6" y1="10" x2="19" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'thunderstorm':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 16.5h11.3a4.2 4.2 0 0 0 .55-8.36A5.8 5.8 0 0 0 9.05 6.8a4.7 4.7 0 0 0-.55 9.7Z"
            fill="url(#stormCloudGrad)"
          />
          <path
            d="M14.3 15.2 11.4 20h2.6l-1.2 4.6 4.7-6.2h-2.7l1.3-3.2h-1.8Z"
            fill="#FACC15"
          />
          <path
            d="M8.7 19.2 7.5 22.1M19.8 19.2l-1.2 2.9"
            stroke="#7DD3FC"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="stormCloudGrad" x1="6" y1="4" x2="21" y2="17" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'heavy-rain':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.4 16.5h11.4a4.2 4.2 0 0 0 .55-8.36A5.8 5.8 0 0 0 9.05 6.8a4.7 4.7 0 0 0-.65 9.7Z"
            fill="url(#heavyRainCloud)"
          />
          <path
            d="M9.4 19.1 8 22.8M13.8 19.1l-1.4 3.7M18.2 19.1l-1.4 3.7"
            stroke="#7DD3FC"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="heavyRainCloud" x1="6" y1="4" x2="21" y2="17" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'rain':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.4 16.8h11.4a4.2 4.2 0 0 0 .55-8.36A5.8 5.8 0 0 0 9.05 7.1a4.7 4.7 0 0 0-.65 9.7Z"
            fill="url(#rainCloudGrad)"
          />
          <path
            d="M11.2 19.5 10.1 22.4M16.6 19.5l-1.1 2.9"
            stroke="#7DD3FC"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="rainCloudGrad" x1="6" y1="4" x2="21" y2="17" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'cloudy':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.3 19.5h11.5a4.3 4.3 0 0 0 .55-8.55A5.9 5.9 0 0 0 8.9 9.6a4.85 4.85 0 0 0-.6 9.9Z"
            fill="url(#cloudOnlyGrad)"
          />
          <defs>
            <linearGradient id="cloudOnlyGrad" x1="7" y1="7" x2="21" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'partly-cloudy':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="17.8" cy="10.2" r="4.1" fill="#FDE047" />
          <path
            d="M7.6 19.8h10.8a3.8 3.8 0 0 0 .5-7.56A5.2 5.2 0 0 0 8.8 11.1a4.35 4.35 0 0 0-1.2 8.7Z"
            fill="url(#partlyCloudGrad)"
          />
          <defs>
            <linearGradient id="partlyCloudGrad" x1="6" y1="9" x2="19" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'blowing-dust':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          {/* Wind-swept desert air ribbons */}
          <path
            d="M4 11.2h12.6a2.3 2.3 0 1 0-1.95-3.52"
            stroke="#FDE68A"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M5.2 15.6h15.2a2.4 2.4 0 1 1-1.95 3.8"
            stroke="#FDBA74"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M3.5 19.8h9.2"
            stroke="#FED7AA"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          {/* Suspended airborne sand grains */}
          <circle cx="21.4" cy="9.2" r="1.2" fill="#FEF3C7" />
          <circle cx="24.0" cy="12.4" r="0.95" fill="#FDE68A" />
          <circle cx="15.8" cy="21.6" r="1.05" fill="#FDBA74" />
          <circle cx="9.6" cy="7.6" r="0.9" fill="#FED7AA" />
        </svg>
      );

    case 'haze':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="12.2" r="4.8" fill="url(#hazeSunGrad)" />
          <line x1="4.8" y1="16.4" x2="23.2" y2="16.4" stroke="#FDE68A" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="7.2" y1="19.8" x2="20.8" y2="19.8" stroke="#FDBA74" strokeWidth="1.65" strokeLinecap="round" />
          <line x1="9.8" y1="23.0" x2="18.2" y2="23.0" stroke="#FED7AA" strokeWidth="1.5" strokeLinecap="round" />
          <defs>
            <radialGradient id="hazeSunGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(13 11) rotate(45) scale(7)">
              <stop stopColor="#FEF3C7" />
              <stop offset="1" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
        </svg>
      );

    case 'fog':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.6 14.8h10.8a3.6 3.6 0 0 0 .45-7.18A5.1 5.1 0 0 0 9.65 6.8a4.1 4.1 0 0 0-1.05 8Z"
            fill="url(#fogCloudGrad)"
          />
          <line x1="4.6" y1="17.8" x2="23.4" y2="17.8" stroke="#E2E8F0" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="6.4" y1="21.0" x2="21.6" y2="21.0" stroke="#CBD5E1" strokeWidth="1.65" strokeLinecap="round" />
          <line x1="9.2" y1="24.0" x2="18.8" y2="24.0" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          <defs>
            <linearGradient id="fogCloudGrad" x1="7" y1="5" x2="20" y2="15" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'smoky':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 15.2h11a3.6 3.6 0 0 0 .45-7.18A5.1 5.1 0 0 0 9.7 7.1a4.1 4.1 0 0 0-1.2 8.1Z"
            fill="url(#smokyCloudGrad)"
          />
          <path
            d="M5.4 18.6c2.6-1.1 5.2-1.1 7.8 0 2.6 1.1 5.2 1.1 9.4-.2"
            stroke="#FDBA74"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M7.2 22.2c2.4-1.0 4.8-1.0 7.2 0 2.2 0.9 4.4 0.9 6.8-.2"
            stroke="#A8A29E"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="smokyCloudGrad" x1="7" y1="5" x2="20" y2="15" gradientUnits="userSpaceOnUse">
              <stop stopColor="#D6D3D1" />
              <stop offset="1" stopColor="#78716C" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'breezy':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="19.5" cy="9.2" r="3.4" fill="#FDE047" />
          <path
            d="M4.2 14.2h12.2a2.5 2.5 0 1 0-2.1-3.85"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5.6 18.6h15.0a2.5 2.5 0 1 1-2.1 3.85"
            stroke="#BAE6FD"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'windy':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.6 10.6h13.4a2.6 2.6 0 1 0-2.2-4.0"
            stroke="#F8FAFC"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
          <path
            d="M2.8 14.8h18.2a2.8 2.8 0 1 1-2.35 4.3"
            stroke="#CBD5E1"
            strokeWidth="1.95"
            strokeLinecap="round"
          />
          <path
            d="M5.4 19.2h9.2a2.1 2.1 0 1 1-1.75 3.25"
            stroke="#94A3B8"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'drizzle':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.4 16.4h11.3a4.1 4.1 0 0 0 .5-8.16A5.6 5.6 0 0 0 9.1 7.0a4.6 4.6 0 0 0-.7 9.4Z"
            fill="url(#drizzleCloudGrad)"
          />
          <g stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round">
            <line x1="9.6" y1="19.1" x2="9.1" y2="20.6" />
            <line x1="14.2" y1="19.1" x2="13.7" y2="20.6" />
            <line x1="18.8" y1="19.1" x2="18.3" y2="20.6" />
            <line x1="11.8" y1="22.1" x2="11.3" y2="23.5" />
            <line x1="16.4" y1="22.1" x2="15.9" y2="23.5" />
          </g>
          <defs>
            <linearGradient id="drizzleCloudGrad" x1="6" y1="5" x2="20" y2="16" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8FAFC" />
              <stop offset="1" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'isolated-thunder':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="19.6" cy="8.2" r="3.4" fill="#FDE047" />
          <path d="M7.6 16.8h10.8a3.8 3.8 0 0 0 .45-7.55A5.2 5.2 0 0 0 8.8 8.3a4.35 4.35 0 0 0-1.2 8.5Z" fill="#E2E8F0" />
          <path d="M13.6 15.6 11.2 19.8h2.2l-1 4 4-5.4h-2.2l1.1-2.8h-1.7Z" fill="#FACC15" />
        </svg>
      );

    case 'sun-showers':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="19.2" cy="8.6" r="3.8" fill="#FDE047" />
          <path d="M7.6 17.2h10.6a3.8 3.8 0 0 0 .45-7.55A5.2 5.2 0 0 0 8.8 8.7a4.35 4.35 0 0 0-1.2 8.5Z" fill="#F8FAFC" />
          <path d="M10.2 19.8l-1.1 2.9M14.2 19.8l-1.1 2.9M18.0 19.8l-1.1 2.9" stroke="#7DD3FC" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );

    case 'strong-storm':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M7.5 16.2h12.6a4.4 4.4 0 0 0 .55-8.76A6 6 0 0 0 8.8 6.2a4.8 4.8 0 0 0-1.3 10Z" fill="#CBD5E1" />
          <path d="M12.2 14.8 9.2 19.6h2.4l-1.3 4.8 4.8-6.4h-2.5l1.3-3.2h-1.7Z" fill="#FACC15" />
          <path d="M18.6 15.6 16.8 18.8h1.8l-0.9 3.4 3.4-4.5h-1.8l0.9-2.1h-1.6Z" fill="#FDE047" />
        </svg>
      );

    case 'frigid':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <g stroke="#BAE6FD" strokeWidth="1.75" strokeLinecap="round">
            <line x1="14" y1="3.8" x2="14" y2="24.2" />
            <line x1="5.2" y1="8.9" x2="22.8" y2="19.1" />
            <line x1="22.8" y1="8.9" x2="5.2" y2="19.1" />
            <path d="M11.6 6.2 14 8.2l2.4-2M11.6 21.8 14 19.8l2.4 2" />
          </g>
          <circle cx="14" cy="14" r="2.2" fill="#FFFFFF" />
        </svg>
      );

    case 'hail':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.2 16.4h11.6a4.2 4.2 0 0 0 .55-8.35A5.8 5.8 0 0 0 8.9 6.8a4.7 4.7 0 0 0-.7 9.6Z" fill="#E2E8F0" />
          <circle cx="9.8" cy="20.4" r="1.7" fill="#E0F2FE" />
          <circle cx="14.4" cy="22.2" r="1.9" fill="#FFFFFF" />
          <circle cx="18.8" cy="19.8" r="1.6" fill="#BAE6FD" />
        </svg>
      );

    case 'flurries':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.4 16.4h11.2a4 4 0 0 0 .5-7.95A5.5 5.5 0 0 0 9.1 7.2a4.5 4.5 0 0 0-.7 9.2Z" fill="#F1F5F9" />
          <circle cx="10.4" cy="20.2" r="1.25" fill="#E0F2FE" />
          <circle cx="15.0" cy="22.0" r="1.35" fill="#FFFFFF" />
          <circle cx="18.4" cy="19.6" r="1.1" fill="#BAE6FD" />
        </svg>
      );

    case 'sleet':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.2 16.2h11.6a4.1 4.1 0 0 0 .5-8.15A5.6 5.6 0 0 0 8.9 6.9a4.6 4.6 0 0 0-.7 9.3Z" fill="#E2E8F0" />
          <path d="M10.4 19.0 9.4 21.8M17.8 19.0l-1.0 2.8" stroke="#7DD3FC" strokeWidth="1.65" strokeLinecap="round" />
          <circle cx="13.8" cy="21.4" r="1.5" fill="#FFFFFF" />
          <circle cx="14.6" cy="18.8" r="1.1" fill="#BAE6FD" />
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.2 15.8h11.6a4.1 4.1 0 0 0 .5-8.15A5.6 5.6 0 0 0 8.9 6.6a4.6 4.6 0 0 0-.7 9.2Z" fill="#FFFFFF" />
          <g fill="#E0F2FE">
            <circle cx="9.6" cy="19.4" r="1.4" />
            <circle cx="14.0" cy="19.2" r="1.4" />
            <circle cx="18.4" cy="19.4" r="1.4" />
            <circle cx="11.8" cy="22.8" r="1.3" />
            <circle cx="16.2" cy="22.8" r="1.3" />
          </g>
        </svg>
      );

    case 'sun-flurries':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="19.4" cy="8.6" r="3.7" fill="#FDE047" />
          <path d="M7.6 17.0h10.6a3.8 3.8 0 0 0 .45-7.55A5.2 5.2 0 0 0 8.8 8.6a4.35 4.35 0 0 0-1.2 8.4Z" fill="#FFFFFF" />
          <circle cx="10.4" cy="20.6" r="1.3" fill="#FFFFFF" />
          <circle cx="14.8" cy="22.0" r="1.3" fill="#E0F2FE" />
          <circle cx="18.2" cy="20.2" r="1.15" fill="#FFFFFF" />
        </svg>
      );

    case 'wintry-mix':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.2 16.0h11.6a4.1 4.1 0 0 0 .5-8.15A5.6 5.6 0 0 0 8.9 6.7a4.6 4.6 0 0 0-.7 9.3Z" fill="#E2E8F0" />
          <path d="M9.6 19.0 8.6 22.0M14.0 19.0l-1.0 3.0" stroke="#7DD3FC" strokeWidth="1.65" strokeLinecap="round" />
          <circle cx="18.2" cy="20.0" r="1.5" fill="#FFFFFF" />
          <circle cx="16.8" cy="23.0" r="1.25" fill="#E0F2FE" />
        </svg>
      );

    case 'blizzard':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M4.2 11.4h13.0a2.4 2.4 0 1 0-2.0-3.7" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M3.6 15.6h16.6a2.4 2.4 0 1 1-2.0 3.7" stroke="#BAE6FD" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="8.6" cy="20.8" r="1.4" fill="#FFFFFF" />
          <circle cx="14.2" cy="22.4" r="1.35" fill="#E0F2FE" />
          <circle cx="21.6" cy="11.4" r="1.3" fill="#FFFFFF" />
        </svg>
      );

    case 'blowing-snow':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M4.0 13.6h15.2a2.3 2.3 0 1 0-1.9-3.5" stroke="#E0F2FE" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5.4 18.2h12.0" stroke="#BAE6FD" strokeWidth="1.65" strokeLinecap="round" />
          <circle cx="21.6" cy="16.2" r="1.4" fill="#FFFFFF" />
          <circle cx="19.4" cy="21.2" r="1.3" fill="#FFFFFF" />
          <circle cx="9.6" cy="21.6" r="1.2" fill="#E0F2FE" />
        </svg>
      );

    case 'freezing-drizzle':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.4 15.8h11.2a4 4 0 0 0 .5-7.95A5.5 5.5 0 0 0 9.1 6.7a4.5 4.5 0 0 0-.7 9.1Z" fill="#E2E8F0" />
          <path d="M9.8 18.8 9.2 20.6M14.2 18.8l-.6 1.8M18.6 18.8l-.6 1.8" stroke="#7DD3FC" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M7.6 23.0h12.8" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'freezing-rain':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M8.2 15.6h11.6a4.1 4.1 0 0 0 .5-8.15A5.6 5.6 0 0 0 8.9 6.5a4.6 4.6 0 0 0-.7 9.1Z" fill="#CBD5E1" />
          <path d="M9.8 18.2 8.6 21.4M14.2 18.2l-1.2 3.2M18.6 18.2l-1.2 3.2" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M6.2 23.6h15.6" stroke="#E0F2FE" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );

    case 'hurricane':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="3.4" stroke="#F8FAFC" strokeWidth="1.85" />
          <path d="M14 10.6c2.4-3.8 6.4-5.0 8.4-4.2-2.6 2.0-3.8 4.4-4.6 7.6" stroke="#7DD3FC" strokeWidth="1.85" strokeLinecap="round" />
          <path d="M14 17.4c-2.4 3.8-6.4 5.0-8.4 4.2 2.6-2.0 3.8-4.4 4.6-7.6" stroke="#7DD3FC" strokeWidth="1.85" strokeLinecap="round" />
        </svg>
      );

    case 'tropical-storm':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="2.8" fill="#E0F2FE" />
          <path d="M13.6 11.2c2.2-3.2 5.4-4.2 7.2-3.6-1.8 1.8-2.9 3.6-3.6 6.4" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14.4 16.8c-2.2 3.2-5.4 4.2-7.2 3.6 1.8-1.8 2.9-3.6 3.6-6.4" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}
