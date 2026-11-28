import type { Portfolio } from '../../shared/portfolio'

type SectionFlags = Portfolio['sections']

export const DEFAULT_SECTIONS: SectionFlags = {
  about: true,
  skills: true,
  projects: true,
  experience: true,
  contact: true,
}
