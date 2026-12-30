const logoSrc = `${import.meta.env.BASE_URL}brand/logo-clear.png`

export function Logo({ className = "", alt = "Turn 2 Electric LLC" }: { className?: string; alt?: string }) {
  return <img src={logoSrc} alt={alt} className={className} />
}
