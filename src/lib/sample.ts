import type { Portfolio } from '../../shared/portfolio'

export const SAMPLE_PORTFOLIO: Portfolio = {
  handle: 'nirmalya',
  template: 'editorial',
  theme: { accent: '#1F4E5F', font: 'serif', density: 'comfortable' },
  sections: { about: true, skills: true, projects: true, experience: true, contact: true },
  name: 'Nirmalya Biswas',
  headline: 'Product designer who ships small, useful tools',
  location: 'Kolkata, India',
  bio: 'I design and build tools that help people finish a task in two minutes instead of twenty. Most of my time goes into clarity — figuring out what a person actually needs, then removing everything else. I have shipped work for early-stage teams, small publishers and a few open-source tools that still get used.',
  skills: [
    { group: 'Design', items: ['Figma', 'Prototyping', 'Design systems', 'User research'] },
    { group: 'Frontend', items: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'] },
  ],
  projects: [
    {
      name: 'TwoMin portfolios',
      summary: 'A portfolio builder that turns a few answers into a clean, hosted page with its own link. Built with React, Hono and D1.',
      stack: ['React', 'TypeScript', 'Hono', 'D1', 'Tailwind CSS'],
      link: 'https://github.com/example/twomin',
    },
    {
      name: 'Paper reviews',
      summary: 'A small reader for published papers, used by about 40 readers each month to save and revisit notes.',
      stack: ['React', 'TypeScript'],
      link: 'https://github.com/example/papers',
    },
    {
      name: 'Khoroch travel diary',
      summary: 'A travel diary site for a friend, with an offline-first note editor and a printable trip summary.',
      stack: ['React', 'Vite', 'Tailwind CSS'],
      link: 'https://github.com/example/khoroch',
    },
  ],
  experience: [
    {
      role: 'Product designer',
      org: 'Small studio, Kolkata',
      period: '2019 to 2022',
      detail: 'Designed customer-facing tools and internal dashboards for three shipped products.',
    },
    {
      role: 'Freelance designer',
      org: 'Independent',
      period: '2022 to present',
      detail: 'Worked with early-stage teams on product direction, quick prototypes and design handoff.',
    },
  ],
  contact: { email: 'hello@example.com', github: 'https://github.com/example' },
}
