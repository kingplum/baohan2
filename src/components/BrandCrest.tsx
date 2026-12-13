interface BrandCrestProps {
  className?: string;
}

export function BrandCrest({ className = 'w-12 h-10' }: BrandCrestProps) {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left islet (Hon Trong) with mirrored B cutout */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M17 10L31 10L39 20L27 38H15L5 27L17 10ZM26 22C24 22 22.8 23.1 22.8 24.6C22.8 25.6 23.5 26.4 24.5 26.7C23.3 27.1 22.5 28 22.5 29.2C22.5 31 24 32.3 26.2 32.3H31V22H26ZM26.4 24H29V26.2H26.4C25.3 26.2 24.8 25.7 24.8 25.1C24.8 24.4 25.3 24 26.4 24ZM26.5 28H29V30.4H26.5C25.2 30.4 24.6 29.9 24.6 29.2C24.6 28.5 25.2 28 26.5 28Z"
        fill="currentColor"
      />
      {/* Right islet (Hon Mai) with H cutout */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M42 13L53 13L57 22L72 30L64 38H44L41 21L42 13ZM46 22V32.3H48.2V28H53.4V32.3H55.6V22H53.4V26H48.2V22H46Z"
        fill="currentColor"
      />
      {/* 3 Water reflection wave bars */}
      <ellipse cx="22" cy="43.5" rx="14" ry="1.8" fill="currentColor" opacity="0.95" />
      <ellipse cx="56" cy="43.5" rx="15" ry="1.8" fill="currentColor" opacity="0.95" />
      <ellipse cx="24" cy="49" rx="11" ry="1.5" fill="currentColor" opacity="0.85" />
      <ellipse cx="52" cy="49" rx="11" ry="1.5" fill="currentColor" opacity="0.85" />
      <ellipse cx="27" cy="54" rx="7.5" ry="1.3" fill="currentColor" opacity="0.75" />
      <ellipse cx="48" cy="54" rx="7.5" ry="1.3" fill="currentColor" opacity="0.75" />
    </svg>
  );
}
