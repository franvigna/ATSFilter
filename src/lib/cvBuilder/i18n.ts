export type Language = 'es' | 'en'

export interface SectionLabels {
  summary: string
  experience: string
  education: string
  skills: string
  languages: string
  certifications: string
}

export const SECTION_LABELS: Record<Language, SectionLabels> = {
  en: {
    summary: 'PROFESSIONAL SUMMARY',
    experience: 'WORK EXPERIENCE',
    education: 'EDUCATION',
    skills: 'SKILLS',
    languages: 'LANGUAGES',
    certifications: 'CERTIFICATIONS',
  },
  es: {
    summary: 'RESUMEN PROFESIONAL',
    experience: 'EXPERIENCIA LABORAL',
    education: 'EDUCACIÓN',
    skills: 'HABILIDADES',
    languages: 'IDIOMAS',
    certifications: 'CERTIFICACIONES',
  },
}
