import { useState } from 'react'
import type { Champion } from '../types/lol'

interface ChampionAvatarProps {
  champion: Champion
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  ringClassName?: string
}

const SIZE_CLASSES: Record<NonNullable<ChampionAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-16 h-16 text-lg',
}

const DAMAGE_GRADIENTS: Record<Champion['damageType'], string> = {
  AD: 'from-orange-500/40 to-rose-700/60 text-orange-100',
  AP: 'from-indigo-500/40 to-cyan-700/60 text-cyan-100',
  Híbrido: 'from-purple-500/40 to-amber-600/60 text-purple-100',
  Tanque: 'from-emerald-500/40 to-slate-700/70 text-emerald-100',
}

export function ChampionAvatar({
  champion,
  size = 'md',
  className = '',
  ringClassName = 'border border-slate-700/80',
}: ChampionAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imgError = failedUrl === champion.iconUrl

  const initials = champion.name
    .split(/[\s']/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg bg-slate-900 ${SIZE_CLASSES[size]} ${ringClassName} ${className}`}
    >
      {!imgError ? (
        <img
          key={champion.iconUrl}
          src={champion.iconUrl}
          alt={champion.name}
          loading="lazy"
          onError={() => setFailedUrl(champion.iconUrl)}
          className="h-full w-full object-cover scale-[1.06]"
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center bg-gradient-to-br font-display font-bold tracking-wider ${DAMAGE_GRADIENTS[champion.damageType]}`}
        >
          {initials}
        </div>
      )}
    </div>
  )
}
