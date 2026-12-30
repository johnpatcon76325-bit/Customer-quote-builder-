export function Backdrop() {
  return (
    <div className="backdrop-scene" aria-hidden="true">
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="blur-house" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="19" />
          </filter>
          <filter id="soft-house" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        <rect width="390" height="844" fill="#080808" />
        <g filter="url(#blur-house)">
          <circle cx="40" cy="220" r="150" fill="#444" />
          <circle cx="390" cy="480" r="155" fill="#505050" />
          <circle cx="80" cy="790" r="145" fill="#303030" />
          <circle cx="365" cy="100" r="95" fill="#651012" opacity="0.8" />
        </g>
        <g filter="url(#soft-house)" opacity="0.65">
          <path d="M-30 370 155 205 365 375V650H-30Z" fill="#171717" />
          <path d="M-40 367 155 192 380 370" fill="none" stroke="#aaa" strokeWidth="12" />
          <rect x="35" y="390" width="83" height="110" fill="#777" opacity="0.45" />
          <rect x="143" y="390" width="83" height="110" fill="#999" opacity="0.3" />
          <rect x="217" y="555" width="150" height="105" rx="15" fill="#aaa" opacity="0.48" />
          <path d="M236 580h112M236 598h112M236 616h112M236 634h112" stroke="#111" strokeWidth="6" />
        </g>
      </svg>
    </div>
  )
}
