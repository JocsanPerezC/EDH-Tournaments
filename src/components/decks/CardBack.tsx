/** El reverso propio: el emblema de la app sobre un tapete azul. El marco lo dibuja `cards.css`. */
export function CardBack() {
  return (
    <svg viewBox="7 7 46 46" stroke="#141414" strokeWidth="2.6" aria-hidden="true">
      <circle cx="20" cy="20" r="11" fill="#faf6e9" />
      <circle cx="40" cy="20" r="11" fill="#22b573" />
      <circle cx="20" cy="40" r="11" fill="#c1272d" />
      <circle cx="40" cy="40" r="11" fill="#5b21e0" />
      <g transform="rotate(-10 30 30)">
        <rect x="21" y="17.6" width="18" height="24.8" rx="3.5" fill="#fff" />
        <path
          d="M30 22.8 32 27.2 36.8 27.7 33.2 30.9 34.3 35.6 30 33.2 25.7 35.6 26.8 30.9 23.2 27.7 28 27.2Z"
          fill="#ffc93c"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
