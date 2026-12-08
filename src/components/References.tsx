import { Section } from './Section'
import { Reveal } from './motion/Reveal'
import { contactEmail } from '../data/profile'

export function References() {
  return (
    <Section id="references" eyebrow="07" title="References">
      <Reveal>
        <p className="max-w-2xl text-base leading-relaxed text-fg-muted">
          References from prior managers are available on request. Email{' '}
          <a
            href={`mailto:${contactEmail}`}
            className="text-accent hover:underline"
          >
            {contactEmail}
          </a>{' '}
          and I'll put you in touch.
        </p>
      </Reveal>
    </Section>
  )
}
