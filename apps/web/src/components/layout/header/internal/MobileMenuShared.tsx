'use client'

import { m, type Variants } from 'motion/react'
import { createContext, use } from 'react'

export const MobileMenuContext = createContext({ close: () => {} })
export const useMobileMenu = () => use(MobileMenuContext)

/** SVG-based hamburger icon with spring-animated ☰ ↔ × transition */
const menuAnimations = {
  line1: {
    initial: { rotate: 0, x: 0, y: 0 },
    animate: {
      rotate: -45,
      x: -2.35,
      y: 0.35,
      transformOrigin: 'top right',
      transition: { type: 'spring', stiffness: 200, damping: 20 },
    },
  },
  line2: {
    initial: { opacity: 1 },
    animate: {
      opacity: 0,
      transition: { ease: 'easeInOut', duration: 0.2 },
    },
  },
  line3: {
    initial: { rotate: 0, x: 0, y: 0 },
    animate: {
      rotate: 45,
      x: -2.35,
      y: -0.35,
      transformOrigin: 'bottom right',
      transition: { type: 'spring', stiffness: 200, damping: 20 },
    },
  },
} satisfies Record<string, Variants>

export const MenuIcon = ({ isOpen }: { isOpen: boolean }) => {
  const animateState = isOpen ? 'animate' : 'initial'

  return (
    <m.svg
      fill="none"
      height={16}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      width={16}
      xmlns="http://www.w3.org/2000/svg"
    >
      <m.line
        animate={animateState}
        initial="initial"
        variants={menuAnimations.line1}
        x1={4}
        x2={20}
        y1={6}
        y2={6}
      />
      <m.line
        animate={animateState}
        initial="initial"
        variants={menuAnimations.line2}
        x1={4}
        x2={20}
        y1={12}
        y2={12}
      />
      <m.line
        animate={animateState}
        initial="initial"
        variants={menuAnimations.line3}
        x1={4}
        x2={20}
        y1={18}
        y2={18}
      />
    </m.svg>
  )
}
