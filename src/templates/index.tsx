import type { TemplateId } from '../../shared/portfolio'
import React from 'react'
import { Brutal } from './Brutal'
import { Editorial } from './Editorial'
import { Grid } from './Grid'
import { Minimal } from './Minimal'
import { Poster } from './Poster'

type RenderProps = {
  portfolio: {
    name: string
    headline: string
    location?: string
    bio: string
    skills: { group: string; items: string[] }[]
    projects: { name: string; summary: string; stack: string[]; link?: string }[]
    experience: { role: string; org: string; period: string; detail?: string }[]
    contact: {
      email?: string
      github?: string
      linkedin?: string
      website?: string
    }
    sections: {
      about: boolean
      skills: boolean
      projects: boolean
      experience: boolean
      contact: boolean
    }
  }
  accent: string
  font: string
}

const RENDERERS: Record<TemplateId, (props: RenderProps) => React.ReactElement> = {
  editorial: Editorial,
  grid: Grid,
  minimal: Minimal,
  brutalist: Brutal,
  poster: Poster,
}

export function renderTemplate(id: TemplateId, props: RenderProps): React.ReactElement {
  return RENDERERS[id](props)
}
