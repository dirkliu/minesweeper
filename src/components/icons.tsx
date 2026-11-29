import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function baseProps(props: IconProps): IconProps {
  return {
    viewBox: '0 0 24 24',
    width: '1em',
    height: '1em',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: false,
    ...props,
  }
}

export function FlagIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 21V4.5" />
      <path
        d="M5 5c4.2-2.2 7.3 2.1 13 0v8.2c-5.7 2.1-8.8-2.2-13 0Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.1"
      />
    </svg>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  )
}

export function MineIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="5.2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" />
    </svg>
  )
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M20 11a8 8 0 1 0-2.2 6.3" />
      <path d="M20 4.5V11h-6.3" />
    </svg>
  )
}

export function SparkIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 3v3M12 18v3M4.2 7.5l2.6 1.5M17.2 15l2.6 1.5M4.2 16.5l2.6-1.5M17.2 9l2.6-1.5" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  )
}

export type FaceMood = 'happy' | 'dead' | 'cool'

export function FaceIcon({ mood = 'happy', ...props }: IconProps & { mood?: FaceMood }) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="8.6" />
      {mood === 'dead' ? (
        <>
          <path d="M8.2 8.8l2.6 2.6M10.8 8.8l-2.6 2.6M13.2 8.8l2.6 2.6M15.8 8.8l-2.6 2.6" />
          <path d="M9 16c1.9-1 4.1-1 6 0" />
        </>
      ) : mood === 'cool' ? (
        <>
          <path d="M7.6 10.2c.8-.9 1.9-.9 2.7 0M13.7 10.2c.8-.9 1.9-.9 2.7 0" />
          <path d="M8 14.2c.9 1.6 2.3 2.4 4 2.4s3.1-.8 4-2.4" />
        </>
      ) : (
        <>
          <circle cx="9.2" cy="10" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="10" r="0.9" fill="currentColor" stroke="none" />
          <path d="M8.4 14c1 1.4 2.2 2.1 3.6 2.1s2.6-.7 3.6-2.1" />
        </>
      )}
    </svg>
  )
}
