import type { ReactElement } from 'react'

// The slice in the page header, the same drawing as the favicon. It is decoration: the heading
// says what the page is, so screen readers skip it.
export function PizzaSliceIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      style={{ width: '1em', height: '1em', marginRight: '0.3em', verticalAlign: '-0.12em' }}
    >
      <g transform="translate(32.56 30.04) rotate(16) scale(1.02) translate(-32 -33)">
        <defs>
          <clipPath id="pizza-slice-icon-clip">
            <path d="M32 56.5L10.17 18.94A46.5 46.5 0 0 1 53.83 18.94Z" />
          </clipPath>
        </defs>
        <path
          d="M32 56.5L10.17 18.94A46.5 46.5 0 0 1 53.83 18.94Z"
          fill="#F6C945"
          stroke="#F6C945"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <g clipPath="url(#pizza-slice-icon-clip)">
          <circle cx="32" cy="60" r="52" fill="none" stroke="#E0A526" strokeWidth="20" />
        </g>
        <circle cx="33" cy="27" r="7" fill="#E0554B" />
        <circle cx="25" cy="40" r="5" fill="#E0554B" />
        <circle cx="45.5" cy="31" r="4" fill="#E0554B" />
        <circle cx="32.5" cy="47" r="3.2" fill="#E0554B" />
      </g>
    </svg>
  )
}
