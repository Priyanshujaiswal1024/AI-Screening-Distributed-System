import React, { useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'

export const EASE_OUT = [0.22, 1, 0.36, 1]

export const VIEWPORT_ONCE = { once: true, amount: 0.18 }

export const fadeUp = {
    hidden: { opacity: 0, y: 18 },
    visible: (delay = 0) => ({
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, delay, ease: EASE_OUT },
    }),
}

export const staggerContainer = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.08,
            delayChildren: 0.05,
        },
    },
}

export const cardItem = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.45, ease: EASE_OUT },
    },
}

export const imageReveal = {
    hidden: { opacity: 0, scale: 0.97, y: 16 },
    visible: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: 0.55, ease: EASE_OUT },
    },
}

export function AnimatedCounter({ target, suffix = '', prefix = '', duration = 900 }) {
    const ref = useRef(null)
    const isInView = useInView(ref, { once: true, amount: 0.4 })
    const [val, setVal] = useState(0)

    useEffect(() => {
        if (!isInView) return
        let rafId
        const start = performance.now()
        const tick = (now) => {
            const elapsed = now - start
            const progress = Math.min(1, elapsed / duration)
            const eased = 1 - Math.pow(1 - progress, 3)
            setVal(Math.round(target * eased))
            if (progress < 1) {
                rafId = requestAnimationFrame(tick)
            }
        }
        rafId = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(rafId)
    }, [isInView, target, duration])

    return React.createElement(
        'span',
        { ref, style: { fontVariantNumeric: 'tabular-nums' } },
        `${prefix}${val}${suffix}`,
    )
}
