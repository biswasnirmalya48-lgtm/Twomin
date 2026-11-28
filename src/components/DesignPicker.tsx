import { TEMPLATE_OPTIONS } from '../lib/config'
import { renderTemplate } from '../templates'
import type { Portfolio, TemplateId } from '../../shared/portfolio'

type DesignPortfolio = Parameters<typeof renderTemplate>[1]['portfolio']

interface DesignPickerProps {
  portfolio: DesignPortfolio | Portfolio
  value: TemplateId
  accent: string
  font: string
  onPick: (id: TemplateId) => void
}

export function DesignPicker({ portfolio, value, accent, font, onPick }: DesignPickerProps) {
  return (
    <div className="build-designs">
      {TEMPLATE_OPTIONS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`build-design ${value === t.id ? 'is-active' : ''}`}
          onClick={() => onPick(t.id)}
          aria-pressed={value === t.id}
        >
          <span className="build-design-frame" aria-hidden="true">
            <span className="build-design-scale">
              {renderTemplate(t.id, { portfolio: portfolio as DesignPortfolio, accent, font })}
            </span>
          </span>
          <span className="build-design-name">{t.name}</span>
          <span className="build-design-note">{t.note}</span>
        </button>
      ))}
    </div>
  )
}
