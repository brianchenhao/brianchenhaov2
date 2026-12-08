import { motion, useReducedMotion } from 'motion/react'
import { ChatBox } from './ChatBox'
import { about } from '../../data/about'
import { contactEmail, profile, resumeUrl } from '../../data/profile'

/* Word-by-word entrance for the headline. Each word rises out of an
 * overflow-clipped span so the reveal reads as a "lift" rather than a fade. */
function AnimatedHeadline({ text }: { text: string }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  return (
    <h1 className="text-4xl font-semibold leading-tight text-fg md:text-5xl">
      {words.map((word, i) => (
        <span key={i} className="inline-block overflow-hidden pb-1 align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: reduce ? 0 : '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: 0.55,
              delay: 0.25 + i * 0.09,
              ease: [0.21, 0.47, 0.32, 0.98],
            }}
          >
            {word}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </h1>
  )
}

export function Hero() {
  // Everything in the intro column enters in a single choreographed sequence.
  const enter = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.55,
      delay,
      ease: [0.21, 0.47, 0.32, 0.98] as const,
    },
  })

  return (
    <section id="hero" className="relative w-full">
      {/* The hero owns the first viewport. Below md the layout stacks so the
       * portrait sits under the intro. */}
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col items-stretch gap-10 px-6 py-20 md:flex-row md:items-center md:gap-12 md:py-0">
        <div className="flex flex-col justify-center gap-6 md:w-1/2">
          <motion.p
            {...enter(0.1)}
            className="text-xs uppercase tracking-[0.3em] text-fg-muted"
          >
            {profile.role}
          </motion.p>
          <AnimatedHeadline text={profile.name} />
          <motion.p
            {...enter(0.55)}
            className="max-w-xl text-base leading-relaxed text-fg-muted"
          >
            {about.tagline}
          </motion.p>
          <motion.div
            {...enter(0.7)}
            className="flex flex-wrap items-center gap-3 pt-2"
          >
            <motion.a
              href={`mailto:${contactEmail}`}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-90"
            >
              Email me
            </motion.a>
            <motion.a
              href={resumeUrl}
              download
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
            >
              Download resume
            </motion.a>
            <motion.a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noreferrer noopener"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
            >
              Connect on LinkedIn
            </motion.a>
          </motion.div>
          <motion.div {...enter(0.85)}>
            <ChatBox />
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.3, ease: 'easeOut' }}
          className="flex w-full items-end justify-center md:h-screen md:max-h-[860px] md:w-1/2"
        >
          {/* 2.5D portrait: a custom element from /public/portrait-25d.js
           * (loaded in index.html). It is always square, so only the width is
           * set. It handles pointer tracking, idle sway, touch, reduced motion
           * and the no-WebGL fallback itself. Its bottom 7% fades out, so it
           * sits flush with the bottom of the column. */}
          <portrait-25d
            label="Portrait of Brian Chen"
            style={{ width: 'min(100%, 80vmin, 560px)' }}
          />
        </motion.div>
      </div>

      {/* Scroll cue: a slow-bobbing chevron anchored to the hero's bottom. */}
      <motion.a
        href="#about"
        aria-label="scroll to about"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-fg-muted transition-colors hover:text-accent md:block"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 0.8 }}
      >
        <motion.span
          className="block text-xl"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          ↓
        </motion.span>
      </motion.a>
    </section>
  )
}
