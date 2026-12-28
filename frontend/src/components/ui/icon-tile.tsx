import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { cn } from '@/utils/cn'
import type { Tone } from '@/utils/tones'

const SIZES = {
  sm: 'size-8 rounded-lg [&_svg]:size-4',
  md: 'size-10 rounded-xl [&_svg]:size-5',
  lg: 'size-12 rounded-2xl [&_svg]:size-6',
}

/** Hands a color to the `tile`, `tint` and `tone` styles. */
export const toneStyle = (tone: Tone) => ({ '--tone': tone }) as CSSProperties

/** An icon on its own color. The same thing has the same color on every screen. */
export function IconTile({ icon: Icon, tone, size = 'md', className }: { icon: LucideIcon; tone: Tone; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span aria-hidden style={toneStyle(tone)} className={cn('tile grid shrink-0 place-content-center', SIZES[size], className)}>
      <Icon strokeWidth={2.25} />
    </span>
  )
}
