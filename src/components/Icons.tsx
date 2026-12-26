import type { CSSProperties } from 'react';

export function Icon({
  name,
  size = 20,
  className = '',
  style,
}: {
  name:
    | 'keyboard'
    | 'trophy'
    | 'sound'
    | 'mute'
    | 'pause'
    | 'play'
    | 'arrow'
    | 'heart'
    | 'refresh'
    | 'cross'
    | 'fist'
    | 'gun'
    | 'expand'
    | 'shrink';
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const paths = {
    keyboard: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 16h10" />
      </>
    ),
    trophy: (
      <>
        <path d="M7 3h10v5a5 5 0 0 1-10 0V3Zm0 2H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4M12 13v6m-4 2h8m-7-2h6" />
      </>
    ),
    sound: (
      <>
        <path d="m11 4-6 5H2v6h3l6 5V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      </>
    ),
    mute: (
      <>
        <path d="m11 4-6 5H2v6h3l6 5V4Zm5 5 6 6m0-6-6 6" />
      </>
    ),
    pause: (
      <>
        <path d="M8 5v14M16 5v14" strokeWidth="3" />
      </>
    ),
    play: <path d="m8 4 12 8-12 8V4Z" />,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6" />,
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    refresh: (
      <>
        <path d="M20 8a8 8 0 1 0 .5 7M20 3v5h-5" />
      </>
    ),
    cross: <path d="m6 6 12 12M6 18 18 6" />,
    expand: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
    shrink: <path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5" />,
    fist: (
      <>
        <path d="M7 16H5a3 3 0 0 1-3-3v-2a2 2 0 0 1 4 0V7a4 4 0 0 1 4-4h5a5 5 0 0 1 5 5v4a5 5 0 0 1-4 5v4H7v-5Z" />
        <path d="M7 17h9M10 7h5" />
      </>
    ),
    gun: (
      <>
        <path d="M3 6h17v5h-8l-2 9H5l2-9H3V6Z" />
        <path d="M12 11v4h2a2 2 0 0 0 2-2v-2M17 6V4M20 8h2" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {paths[name]}
    </svg>
  );
}
