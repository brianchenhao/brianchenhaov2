// Single source of truth for the handful of "who is this site about" fields
// that get reused across Hero, Footer, OG tags, etc. PII rules: no phone,
// no postal address. The work email, LinkedIn and GitHub are fine to publish
// (Brian, 8 Dec 2026: add an email button and a resume download).
//
// Values are managed from portal.brianchenhao.com — content.json is
// regenerated from Supabase by scripts/fetch-content.mjs at build time.

import content from './content.json'

export type Profile = {
  name: string
  role: string
  linkedinUrl: string
  githubUrl: string
}

export const profile: Profile = content.profile

// Contact and resume are set here in code, not in the portal, so a portal
// publish cannot drop them. The resume PDF has no phone number on it.
export const contactEmail = 'brianchenhao@gmail.com'
export const resumeUrl = '/Brian-Chen-Resume.pdf'
