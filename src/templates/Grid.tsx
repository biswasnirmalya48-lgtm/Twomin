import type { Portfolio } from '../../shared/portfolio'

type Project = Portfolio['projects'][number]
type SkillGroup = Portfolio['skills'][number]
type Experience = Portfolio['experience'][number]
type Contact = Portfolio['contact']
type Sections = Portfolio['sections']

interface GridProps {
  portfolio: {
    name: string
    headline: string
    location?: string
    bio: string
    skills: SkillGroup[]
    projects: Project[]
    experience: Experience[]
    contact: Contact
    sections: Sections
  }
  accent: string
  font: string
}

export function Grid({ portfolio, accent, font }: GridProps) {
  const { name, headline, location, bio, skills, projects, experience, contact, sections } =
    portfolio

  const hasContact = Boolean(
    contact.email || contact.github || contact.linkedin || contact.website,
  )
  return (
    <section
      className="cv grid"
      style={{ fontFamily: font, '--cv-accent': accent } as React.CSSProperties}
    >
      {sections.about && (
        <header className="cv-about cv-about--grid">
          <div className="cv-name-block">
            <div className="cv-eyebrow cv-eyebrow--block">Portfolio</div>
            <h1 className="cv-name">{name || 'Your name'}</h1>
            {headline && <p className="cv-headline">{headline}</p>}
          </div>
          {location && <p className="cv-location">{location}</p>}
          {bio && <p className="cv-bio">{bio}</p>}
        </header>
      )}

      {sections.skills && skills.length > 0 && (
        <section className="cv-skills" aria-label="Skills">
          <h2 className="cv-section-title">Skills</h2>
          <ul className="cv-skill-grid">
            {skills.flatMap((group) =>
              group.items.filter(Boolean).map((item) => (
                <li key={group.group + item} className="cv-skill-chip">
                  {item}
                </li>
              ))
            )}
          </ul>
        </section>
      )}

      {sections.projects && projects.length > 0 && (
        <section className="cv-projects" aria-label="Projects">
          <h2 className="cv-section-title">Work</h2>
          <ul className="cv-project-grid">
            {projects.map((project) => (
              <li key={project.name + (project.link || '')} className="cv-project-card">
                <div className="cv-project-card-color" aria-hidden="true" />
                <div className="cv-project-card-body">
                  <h3 className="cv-project-name">
                    {project.name || 'Untitled project'}
                    {project.link && (
                      <a
                        href={project.link}
                        className="cv-project-link"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ↗
                      </a>
                    )}
                  </h3>
                  {project.summary && (
                    <p className="cv-project-summary">{project.summary}</p>
                  )}
                  {project.stack.filter(Boolean).length > 0 && (
                    <div className="cv-project-stack">
                      {project.stack
                        .filter(Boolean)
                        .map((item) => (
                          <span key={item} className="cv-project-tag">
                            {item}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.experience && experience.length > 0 && (
        <section className="cv-experience" aria-label="Experience">
          <h2 className="cv-section-title">Experience</h2>
          <ul className="cv-exp-list">
            {experience.map((item) => (
              <li
                key={item.role + item.org + item.period}
                className="cv-exp"
              >
                <div className="cv-exp-head">
                  <span className="cv-exp-role">{item.role || 'Role'}</span>
                  {item.org && <span className="cv-exp-org">{item.org}</span>}
                </div>
                {item.period && <p className="cv-exp-period">{item.period}</p>}
                {item.detail && <p className="cv-exp-detail">{item.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.contact && hasContact && (
        <footer className="cv-contact" aria-label="Contact">
          <h2 className="cv-section-title">Get in touch</h2>
          <ul className="cv-contact-list">
            {contact.email && (
              <li className="cv-contact-item">
                <span className="cv-contact-icon" aria-hidden="true">@</span>
                <a href={contact.email} className="cv-contact-link" target="_blank" rel="noopener noreferrer">
                  {contact.email}
                </a>
              </li>
            )}
            {contact.github && (
              <li className="cv-contact-item">
                <span className="cv-contact-icon" aria-hidden="true">G</span>
                <a href={contact.github} className="cv-contact-link" target="_blank" rel="noopener noreferrer">
                  {contact.github.replace(/^https?:\/\/github\.com\//, 'github.com/')}
                </a>
              </li>
            )}
            {contact.linkedin && (
              <li className="cv-contact-item">
                <span className="cv-contact-icon" aria-hidden="true">I</span>
                <a href={contact.linkedin} className="cv-contact-link" target="_blank" rel="noopener noreferrer">
                  LinkedIn
                </a>
              </li>
            )}
            {contact.website && (
              <li className="cv-contact-item">
                <span className="cv-contact-icon" aria-hidden="true">W</span>
                <a href={contact.website} className="cv-contact-link" target="_blank" rel="noopener noreferrer">
                  Website
                </a>
              </li>
            )}
          </ul>
        </footer>
      )}
    </section>
  )
}
