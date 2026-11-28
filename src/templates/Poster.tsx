import type { Portfolio } from '../../shared/portfolio'

type Project = Portfolio['projects'][number]
type SkillGroup = Portfolio['skills'][number]
type Experience = Portfolio['experience'][number]
type Contact = Portfolio['contact']
type Sections = Portfolio['sections']

interface PosterProps {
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

export function Poster({ portfolio, accent, font }: PosterProps) {
  const { name, headline, location, bio, skills, projects, experience, contact, sections } =
    portfolio

  const hasContact = Boolean(
    contact.email || contact.github || contact.linkedin || contact.website,
  )
  const shownName = name || 'Your name'

  return (
    <section
      className="cv poster"
      style={{ fontFamily: font, '--cv-accent': accent } as React.CSSProperties}
    >
      <div className="pst-top">
        <span>Portfolio</span>
        <span>{location || 'Remote'}</span>
        <span>Open to work</span>
        <span className="pst-top-end">{new Date().getFullYear()}</span>
      </div>

      {sections.about && (
        <header className="cv-about pst-about">
          <h1 className="pst-name">{shownName}</h1>
          <div className="pst-about-row">
            {headline && <p className="pst-headline">{headline}</p>}
            <span className="pst-badge" aria-hidden="true">
              CV
            </span>
          </div>
          {bio && <p className="pst-bio">{bio}</p>}
        </header>
      )}

      {sections.skills && skills.length > 0 && (
        <section className="cv-skills pst-skills" aria-label="Skills">
          <h2 className="pst-band">Skills</h2>
          <div className="pst-skill-groups">
            {skills.map((group) => (
              <div key={group.group} className="pst-skill-group">
                <h3 className="pst-group-label">{group.group || 'Skills'}</h3>
                <ul className="pst-skill-list">
                  {group.items.filter(Boolean).map((item) => (
                    <li key={item} className="pst-skill">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {sections.projects && projects.length > 0 && (
        <section className="cv-projects pst-projects" aria-label="Projects">
          <h2 className="pst-band">Work</h2>
          <ol className="pst-project-list">
            {projects.map((project, index) => (
              <li key={project.name + (project.link || '')} className="pst-project">
                <span className="pst-project-num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="pst-project-body">
                  <h3 className="pst-project-name">
                    {project.name || 'Untitled project'}
                    {project.link && (
                      <a
                        href={project.link}
                        className="pst-project-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${project.name || 'project'}`}
                      >
                        ↗
                      </a>
                    )}
                  </h3>
                  {project.summary && (
                    <p className="pst-project-summary">{project.summary}</p>
                  )}
                  {project.stack.filter(Boolean).length > 0 && (
                    <p className="pst-project-stack">
                      {project.stack
                        .filter(Boolean)
                        .join(' / ')}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sections.experience && experience.length > 0 && (
        <section className="cv-experience pst-experience" aria-label="Experience">
          <h2 className="pst-band">Experience</h2>
          <ul className="pst-exp-list">
            {experience.map((item) => (
              <li key={item.role + item.org + item.period} className="pst-exp">
                <span className="pst-exp-period">{item.period}</span>
                <div className="pst-exp-body">
                  <span className="pst-exp-role">{item.role || 'Role'}</span>
                  {item.org && <span className="pst-exp-org">{item.org}</span>}
                  {item.detail && <p className="pst-exp-detail">{item.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.contact && hasContact && (
        <footer className="cv-contact pst-contact" aria-label="Contact">
          <h2 className="pst-contact-title">
            Say hello<span aria-hidden="true"> ↘</span>
          </h2>
          <ul className="pst-contact-list">
            {contact.email && (
              <li className="pst-contact-item">
                <a href={contact.email} className="pst-contact-link">
                  {contact.email.replace(/^mailto:/, '')}
                </a>
              </li>
            )}
            {contact.github && (
              <li className="pst-contact-item">
                <a
                  href={contact.github}
                  className="pst-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contact.github.replace(/^https?:\/\/github\.com\//, '@')}
                </a>
              </li>
            )}
            {contact.linkedin && (
              <li className="pst-contact-item">
                <a
                  href={contact.linkedin}
                  className="pst-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  LinkedIn
                </a>
              </li>
            )}
            {contact.website && (
              <li className="pst-contact-item">
                <a
                  href={contact.website}
                  className="pst-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contact.website.replace(/^https?:\/\//, '')}
                </a>
              </li>
            )}
          </ul>
          <p className="pst-footmark" aria-hidden="true">
            {shownName} — {headline || 'Portfolio'}
          </p>
        </footer>
      )}
    </section>
  )
}
