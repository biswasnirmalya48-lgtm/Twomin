import type { Portfolio } from '../../shared/portfolio'

type Project = Portfolio['projects'][number]
type SkillGroup = Portfolio['skills'][number]
type Experience = Portfolio['experience'][number]
type Contact = Portfolio['contact']
type Sections = Portfolio['sections']

interface BrutalProps {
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

export function Brutal({ portfolio, accent, font }: BrutalProps) {
  const { name, headline, location, bio, skills, projects, experience, contact, sections } =
    portfolio

  const hasContact = Boolean(
    contact.email || contact.github || contact.linkedin || contact.website,
  )
  const shownName = name || 'Your name'
  const marquee = [shownName, headline, location, 'Open to work', 'Say hello']
    .filter(Boolean)
    .join('  ✦  ')

  return (
    <section
      className="cv brutal"
      style={{ fontFamily: font, '--cv-accent': accent } as React.CSSProperties}
    >
      <div className="brt-bar">
        <span className="brt-bar-item brt-bar-item--accent">Portfolio</span>
        <span className="brt-bar-item">{new Date().getFullYear()}</span>
        {location && <span className="brt-bar-item">{location}</span>}
        <span className="brt-bar-item brt-bar-item--end">Freelance &amp; full-time</span>
      </div>

      {sections.about && (
        <header className="cv-about brt-about">
          <div className="brt-marquee" aria-hidden="true">
            <div className="brt-marquee-track">
              {[0, 1, 2, 3].map((index) => (
                <span key={index}>{marquee} ✦ </span>
              ))}
            </div>
          </div>

          <div className="brt-about-body">
            <div className="brt-name-wrap">
              {headline && <p className="brt-kicker">{headline}</p>}
              <h1 className="brt-name">{shownName}</h1>
              <div className="brt-stamps" aria-hidden="true">
                <span className="brt-stamp brt-stamp--a">★ Available</span>
                <span className="brt-stamp brt-stamp--b">Hire me</span>
                <span className="brt-stamp brt-stamp--c">✦ ✦ ✦</span>
              </div>
            </div>
            {bio && (
              <div className="brt-bio-block">
                <span className="brt-bio-label">The short version</span>
                <p className="brt-bio">{bio}</p>
              </div>
            )}
          </div>
        </header>
      )}

      {sections.skills && skills.length > 0 && (
        <section className="cv-skills brt-skills" aria-label="Skills">
          <h2 className="brt-sec-title">
            <span className="brt-sec-num">01</span> Skills
          </h2>
          {skills.map((group) => (
            <div key={group.group} className="brt-skill-group">
              <h3 className="brt-group-label">{group.group || 'Skills'}</h3>
              <ul className="brt-skill-list">
                {group.items.filter(Boolean).map((item) => (
                  <li key={item} className="brt-skill">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {sections.projects && projects.length > 0 && (
        <section className="cv-projects brt-projects" aria-label="Projects">
          <h2 className="brt-sec-title">
            <span className="brt-sec-num">02</span> Selected work
          </h2>
          <ol className="brt-project-list">
            {projects.map((project, index) => (
              <li key={project.name + (project.link || '')} className="brt-project">
                <span className="brt-project-num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="brt-project-body">
                  <h3 className="brt-project-name">
                    {project.name || 'Untitled project'}
                    {project.link && (
                      <a
                        href={project.link}
                        className="brt-project-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${project.name || 'project'}`}
                      >
                        ↗
                      </a>
                    )}
                  </h3>
                  {project.summary && (
                    <p className="brt-project-summary">{project.summary}</p>
                  )}
                  {project.stack.filter(Boolean).length > 0 && (
                    <div className="brt-project-stack">
                      {project.stack
                        .filter(Boolean)
                        .map((item) => (
                          <span key={item} className="brt-project-tag">
                            {item}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sections.experience && experience.length > 0 && (
        <section className="cv-experience brt-experience" aria-label="Experience">
          <h2 className="brt-sec-title">
            <span className="brt-sec-num">03</span> Track record
          </h2>
          <ul className="brt-exp-list">
            {experience.map((item) => (
              <li key={item.role + item.org + item.period} className="brt-exp">
                <div className="brt-exp-main">
                  <span className="brt-exp-role">{item.role || 'Role'}</span>
                  {item.org && <span className="brt-exp-org">{item.org}</span>}
                </div>
                {item.period && <span className="brt-exp-period">{item.period}</span>}
                {item.detail && <p className="brt-exp-detail">{item.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.contact && hasContact && (
        <footer className="cv-contact brt-contact" aria-label="Contact">
          <h2 className="brt-contact-title">Let&apos;s make something loud</h2>
          <ul className="brt-contact-list">
            {contact.email && (
              <li className="brt-contact-item">
                <span className="brt-contact-key">Email</span>
                <a href={contact.email} className="brt-contact-link">
                  {contact.email.replace(/^mailto:/, '')}
                </a>
              </li>
            )}
            {contact.github && (
              <li className="brt-contact-item">
                <span className="brt-contact-key">GitHub</span>
                <a
                  href={contact.github}
                  className="brt-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contact.github.replace(/^https?:\/\/github\.com\//, '@')}
                </a>
              </li>
            )}
            {contact.linkedin && (
              <li className="brt-contact-item">
                <span className="brt-contact-key">LinkedIn</span>
                <a
                  href={contact.linkedin}
                  className="brt-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Connect
                </a>
              </li>
            )}
            {contact.website && (
              <li className="brt-contact-item">
                <span className="brt-contact-key">Website</span>
                <a
                  href={contact.website}
                  className="brt-contact-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit
                </a>
              </li>
            )}
          </ul>
          <p className="brt-footmark" aria-hidden="true">
            {shownName} ✦ {new Date().getFullYear()} ✦ Portfolio
          </p>
        </footer>
      )}
    </section>
  )
}
