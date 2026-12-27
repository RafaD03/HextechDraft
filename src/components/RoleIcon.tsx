import type { Role } from '../types/lol'

interface RoleIconProps {
  role: Role
  className?: string
}

export function RoleIcon({ role, className = 'w-4 h-4' }: RoleIconProps) {
  switch (role) {
    case 'top':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4 4h13l-3 3H7v7l-3 3V4z" />
          <path d="M20 7v13H7l3-3h7v-7l3-3z" opacity="0.32" />
          <rect x="10" y="10" width="4" height="4" opacity="0.5" />
        </svg>
      )
    case 'jungle':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 3c-1.8 3.2-2.6 6.4-2.2 9.8C7.6 10.6 5.5 9.2 4 8.5c.8 4.4 2.7 7.6 5.7 9.6L12 21l2.3-2.9c3-2 4.9-5.2 5.7-9.6-1.5.7-3.6 2.1-5.8 4.3.4-3.4-.4-6.6-2.2-9.8z" />
        </svg>
      )
    case 'mid':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M17.5 4H20v2.5L6.5 20H4v-2.5L17.5 4z" />
          <path d="M4 4h8l-3 3H7v2L4 12V4z" opacity="0.32" />
          <path d="M20 20h-8l3-3h2v-2l3-3v8z" opacity="0.32" />
        </svg>
      )
    case 'adc':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M20 20H7l3-3h7v-7l3-3v13z" />
          <path d="M4 17V4h13l-3 3H7v7l-3 3z" opacity="0.32" />
          <rect x="10" y="10" width="4" height="4" opacity="0.5" />
        </svg>
      )
    case 'support':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 4l2.2 4.6L19 9.5l-3.4 3.4.8 4.9L12 15.6 7.6 17.8l.8-4.9L5 9.5l4.8-.9L12 4z" />
          <path d="M3 10.5l3 1.5-1.5 2.5L3 10.5zM21 10.5l-3 1.5 1.5 2.5 1.5-4z" opacity="0.45" />
        </svg>
      )
  }
}
