// `<portrait-25d>` is a custom element registered by /public/portrait-25d.js
// (loaded from index.html). This tells TypeScript the tag is valid in JSX.
import type { HTMLAttributes } from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'portrait-25d': HTMLAttributes<HTMLElement> & {
        label?: string
        'no-idle'?: boolean | ''
      }
    }
  }
}
