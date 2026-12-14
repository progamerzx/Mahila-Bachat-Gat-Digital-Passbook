export default function UmedEmblem({ className = 'w-12 h-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <circle cx="32" cy="32" r="30" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="24" fill="#FFFFFF" />
      {/* Stylized Kalash / Savings Pot */}
      <path d="M22 25C22 23 26 21 32 21C38 21 42 23 42 25L39 28H25L22 25Z" fill="#115E59" />
      <path
        d="M25 28H39C43 32 45 38 43 44C41.5 48 37 50 32 50C27 50 22.5 48 21 44C19 38 21 32 25 28Z"
        fill="#0F766E"
      />
      {/* Marigold Gold Coin */}
      <circle cx="32" cy="15" r="5" fill="#F59E0B" stroke="#115E59" strokeWidth="1.5" />
      <text
        x="32"
        y="43"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="16"
        fontWeight="bold"
        fontFamily="sans-serif"
      >
        ₹
      </text>
    </svg>
  );
}
