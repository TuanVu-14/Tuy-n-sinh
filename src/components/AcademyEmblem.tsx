export function AcademyEmblem({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Military shield crest with gear + five-point star */}
      <path
        d="M32 4L54 12V30C54 45.2 44.6 55.6 32 60C19.4 55.6 10 45.2 10 30V12L32 4Z"
        fill="#163224"
        stroke="#C49A3A"
        strokeWidth="2.5"
      />
      <path
        d="M32 9L49 15.2V29.8C49 42.1 41.5 50.6 32 54.4C22.5 50.6 15 42.1 15 29.8V15.2L32 9Z"
        stroke="#C49A3A"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      {/* Technical gear ring */}
      <circle cx="32" cy="31" r="11" stroke="#C49A3A" strokeWidth="2" strokeDasharray="3.5 2.5" />
      {/* Five-point star */}
      <path
        d="M32 21.5L34.4 28.1L41.4 28.3L35.8 32.5L37.8 39.2L32 35.2L26.2 39.2L28.2 32.5L22.6 28.3L29.6 28.1L32 21.5Z"
        fill="#D6A943"
      />
    </svg>
  );
}
