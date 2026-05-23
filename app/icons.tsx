/**
 * Aiven design-system icons + official Crabby mascot.
 *
 * Icons:   imported as Iconify-shaped data from @aivenio/design-system
 *          and rendered through the local <Icon> helper. No emojis.
 * Crabby:  paths extracted directly from the official Aiven logo SVG
 *          downloaded from aquarium.aiven.io (white horizontal lockup).
 *          The crab geometry lives in the second <g> of that file at
 *          viewBox `30 30 165 135`. The wordmark letters live in the
 *          first <g> spanning x≈230–570 of the same source.
 */
import arrowLeft from '@aivenio/design-system/icons/arrowLeft'
import arrowRight from '@aivenio/design-system/icons/arrowRight'
import badge from '@aivenio/design-system/icons/badge'
import chevronLeft from '@aivenio/design-system/icons/chevronLeft'
import chevronRight from '@aivenio/design-system/icons/chevronRight'
import chevronDown from '@aivenio/design-system/icons/chevronDown'
import cloud from '@aivenio/design-system/icons/cloud'
import cloudUpload from '@aivenio/design-system/icons/cloudUpload'
import codeBlock from '@aivenio/design-system/icons/codeBlock'
import cog from '@aivenio/design-system/icons/cog'
import console_ from '@aivenio/design-system/icons/console'
import cross from '@aivenio/design-system/icons/cross'
import database from '@aivenio/design-system/icons/database'
import duplicate from '@aivenio/design-system/icons/duplicate'
import filterList from '@aivenio/design-system/icons/filterList'
import flash from '@aivenio/design-system/icons/flash'
import folderClose from '@aivenio/design-system/icons/folderClose'
import gitRepo from '@aivenio/design-system/icons/gitRepo'
import help from '@aivenio/design-system/icons/help'
import infoSign from '@aivenio/design-system/icons/infoSign'
import link from '@aivenio/design-system/icons/link'
import list from '@aivenio/design-system/icons/list'
import loading from '@aivenio/design-system/icons/loading'
import office from '@aivenio/design-system/icons/office'
import people from '@aivenio/design-system/icons/people'
import person from '@aivenio/design-system/icons/person'
import refresh from '@aivenio/design-system/icons/refresh'
import search from '@aivenio/design-system/icons/search'
import tick from '@aivenio/design-system/icons/tick'
import tickCircle from '@aivenio/design-system/icons/tickCircle'
import warningSign from '@aivenio/design-system/icons/warningSign'

export type IconData = {
  body: string
  width: number
  height: number
  left?: number
  top?: number
}

type Props = {
  icon: IconData
  size?: number
  className?: string
  ariaLabel?: string
  spin?: boolean
}

export function Icon({ icon, size = 20, className = '', ariaLabel, spin = false }: Props) {
  const w = icon.width
  const h = icon.height
  const left = icon.left ?? 0
  const top = icon.top ?? 0
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${left} ${top} ${w} ${h}`}
      width={size}
      height={size}
      aria-hidden={ariaLabel ? undefined : true}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      className={`${spin ? 'animate-spin' : ''} ${className}`.trim()}
      style={{ flexShrink: 0 }}
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  )
}

export const icons = {
  arrowLeft,
  arrowRight,
  badge,
  chevronLeft,
  chevronRight,
  chevronDown,
  cloud,
  cloudUpload,
  codeBlock,
  cog,
  console: console_,
  cross,
  database,
  duplicate,
  filterList,
  flash,
  folderClose,
  gitRepo,
  help,
  infoSign,
  link,
  list,
  loading,
  office,
  people,
  person,
  refresh,
  search,
  tick,
  tickCircle,
  warningSign,
}

/** Maps Aiven service type → Aiven icon for service rows */
export const SERVICE_ICON: Record<string, IconData> = {
  pg: database,
  mysql: database,
  valkey: flash,
  kafka: cloud,
  opensearch: search,
}

/* ─── Official Aiven Crabby mascot (white) ──────────────────────────────────
 * 9 paths lifted verbatim from aiven_logo_RGB_wht.svg, second <g>.
 * Original coords sit inside viewBox 0 0 595.28 198.43 at x≈30–192, y≈33–164.
 * We render with viewBox `30 30 165 135` to crop tight around the crab.
 * Fill is currentColor so callers can recolour via Tailwind text-* utilities.
 * ───────────────────────────────────────────────────────────────────────── */
const CRABBY_PATHS = `
<path d="M157.08,121.92c2.79,0,5.49.5,8.03,1.43,3.98-4.6,6.13-9.64,6.13-14.81,0-8.53-5.76-16.74-16.21-23.12-11.19-6.84-26.15-10.6-42.14-10.6h0c-15.99,0-30.95,3.77-42.14,10.6-10.45,6.39-16.21,14.59-16.21,23.12,0,5.17,2.14,10.21,6.13,14.81,2.54-.92,5.24-1.43,8.03-1.43,6.28,0,12.18,2.44,16.64,6.89,3.07,3.08,5.18,6.92,6.19,11.06,6.72,1.56,13.92,2.41,21.36,2.41s14.64-.85,21.36-2.41c1.01-4.14,3.12-7.98,6.19-11.06,4.46-4.45,10.37-6.89,16.65-6.89ZM112.88,102.31c-7.22,0-13.09-5.87-13.09-13.09h26.19c0,7.22-5.88,13.09-13.09,13.09Z"/>
<path d="M67.53,79.25c1.26-.77,2.58-1.48,3.92-2.17l-.05-.04c-3.31-2.49-7.2-3.69-11.05-3.69-5.6,0-11.12,2.53-14.73,7.34l-1.55,2.06,10.42,7.84c3.23-4.18,7.61-8.01,13.05-11.34Z"/>
<path d="M54.6,126.62c-3.49-4.49-5.66-9.38-6.35-14.49-.16-1.19-.26-2.39-.26-3.6,0-5.97,1.99-11.7,5.74-16.93h-1.35c-10.16,0-18.43,8.25-18.43,18.4v2.58h13.73c-3.58,2.97-5.89,7.09-6.51,11.72-.65,4.88.63,9.72,3.62,13.63l1.15,1.5c1.05-3.99,3.11-7.65,6.1-10.64.8-.8,1.66-1.51,2.55-2.18Z"/>
<path d="M171.29,90.59l10.42-7.84-1.55-2.06c-3.61-4.81-9.14-7.34-14.74-7.34-3.85,0-7.74,1.2-11.05,3.69l-.05.04c1.34.7,2.66,1.4,3.92,2.17,5.44,3.33,9.82,7.16,13.05,11.34Z"/>
<path d="M191.81,110.01c0-10.15-8.27-18.4-18.43-18.4h-1.35c3.75,5.23,5.74,10.96,5.74,16.93,0,1.21-.1,2.41-.26,3.6-.69,5.11-2.86,10-6.35,14.49.89.67,1.75,1.38,2.55,2.18,2.99,2.99,5.05,6.65,6.1,10.64l1.15-1.5c2.99-3.91,4.27-8.75,3.62-13.63-.62-4.63-2.93-8.75-6.51-11.71h13.73v-2.59Z"/>
<path d="M90.72,70.6c10.15,0,18.42-8.27,18.42-18.42s-8.27-18.42-18.42-18.42-18.42,8.26-18.42,18.42,8.26,18.42,18.42,18.42ZM90.72,42.08s.06,0,.09,0c-1.31,1.29-2.13,3.07-2.13,5.06,0,3.91,3.17,7.08,7.08,7.08,1.99,0,3.78-.82,5.06-2.14,0,.03,0,.06,0,.1,0,5.58-4.52,10.1-10.1,10.1s-10.1-4.52-10.1-10.1,4.52-10.1,10.1-10.1Z"/>
<path d="M135.04,70.6c10.15,0,18.42-8.27,18.42-18.42s-8.27-18.42-18.42-18.42-18.42,8.26-18.42,18.42,8.26,18.42,18.42,18.42ZM135.04,42.08s.06,0,.09,0c-1.31,1.29-2.13,3.07-2.13,5.06,0,3.91,3.17,7.08,7.08,7.08,1.99,0,3.77-.82,5.06-2.14,0,.03,0,.06,0,.1,0,5.58-4.52,10.1-10.1,10.1s-10.1-4.52-10.1-10.1,4.52-10.1,10.1-10.1Z"/>
<path d="M68.67,127.03c-10.17,0-18.41,8.24-18.41,18.41s8.24,18.41,18.41,18.41c2.14,0,4.18-.38,6.08-1.05-.18-.16-.35-.32-.52-.49-5.35-5.35-7.15-12.21-4.03-15.34,3.12-3.12,9.99-1.32,15.34,4.03.17.17.33.35.49.53.67-1.91,1.05-3.95,1.05-6.09,0-10.17-8.24-18.41-18.41-18.41Z"/>
<path d="M157.11,127.03c-10.17,0-18.41,8.24-18.41,18.41,0,2.14.38,4.18,1.05,6.09.17-.18.32-.35.5-.53,5.35-5.35,12.21-7.15,15.34-4.03,3.12,3.12,1.32,9.99-4.03,15.34-.17.17-.35.33-.52.49,1.91.67,3.95,1.05,6.08,1.05,10.17,0,18.41-8.24,18.41-18.41s-8.24-18.41-18.41-18.41Z"/>
`

/** Official Aiven Crabby mascot, white fill (currentColor for theming). */
export function AivenCrabby({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="30 30 165 135"
      width={size}
      height={size}
      aria-hidden="true"
      fill="currentColor"
      className={className}
      style={{ flexShrink: 0 }}
      dangerouslySetInnerHTML={{ __html: CRABBY_PATHS }}
    />
  )
}

/**
 * Aiven mascot wordmark — Crabby + "Aiven" text, matching the official
 * horizontal logo lockup used across console.aiven.io and aquarium.aiven.io.
 * The text is set in the platform font (semibold) rather than the SVG letters
 * so it remains crisp at small sizes; the crab is the official asset.
 */
export function AivenWordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`.trim()}>
      <AivenCrabby size={28} className="text-white" />
      <span className="text-white font-semibold tracking-tight text-[17px] leading-none lowercase">
        aiven
      </span>
    </div>
  )
}

/**
 * AiVibe product glyph — a stylised four-point sparkle marking "AI generate"
 * in the Aiven console sidebar. Sized to match the 20×20 box of the other
 * design-system icons so it sits flush in the icon column.
 *
 * Two sparkles (big + small) is the visual shorthand the industry has
 * standardised on for AI-powered actions (Notion AI, Linear AI, Vercel v0).
 * It keeps the sidebar visually quiet next to folderClose / database / cloud
 * while clearly flagging AiVibe as the new, AI-driven product.
 */
export function AivibeGlyph({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden="true"
      fill="currentColor"
      className={className}
      style={{ flexShrink: 0 }}
    >
      {/* Large sparkle (4-point star) */}
      <path d="M8.2 1.4 L9.7 5.9 L14.2 7.4 L9.7 8.9 L8.2 13.4 L6.7 8.9 L2.2 7.4 L6.7 5.9 Z" />
      {/* Small sparkle for AI emphasis */}
      <path d="M14.4 11.4 L15.2 13.4 L17.2 14.2 L15.2 15.0 L14.4 17.0 L13.6 15.0 L11.6 14.2 L13.6 13.4 Z" />
    </svg>
  )
}
