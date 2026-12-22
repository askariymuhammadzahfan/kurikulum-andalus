export function LogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F5132" />
      <rect
        x="11"
        y="11"
        width="18"
        height="18"
        rx="2"
        stroke="#E6C973"
        strokeWidth="1.6"
      />
      <rect
        x="20"
        y="7.27"
        width="18"
        height="18"
        rx="2"
        transform="rotate(45 20 7.27)"
        stroke="#E6C973"
        strokeWidth="1.6"
      />
      <circle cx="20" cy="20" r="3" fill="#FFFFFF" />
    </svg>
  );
}
