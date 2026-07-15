import type { CVData, ExperienceEntry, EducationEntry } from './types'
import { emptyCVData } from './types'

type SectionKey = 'summary' | 'experience' | 'education' | 'skills' | 'languages' | 'certifications' | null

const SECTION_KEYWORDS: Record<Exclude<SectionKey, null>, string[]> = {
  summary: ['resumen', 'resumen profesional', 'perfil', 'perfil profesional', 'summary', 'professional summary', 'profile'],
  experience: ['experiencia', 'experiencia laboral', 'trabajo', 'work experience', 'professional experience', 'experience'],
  education: ['educacion', 'educación', 'formacion', 'formación', 'formacion academica', 'formación académica', 'education'],
  skills: ['habilidades', 'competencias', 'skills'],
  languages: ['idiomas', 'languages'],
  certifications: ['certificaciones', 'certificados', 'certifications'],
}

function normalize(s: string): string {
  return s.toLowerCase().trim()
}

function matchSection(headerText: string): SectionKey {
  const norm = normalize(headerText)
  for (const [key, words] of Object.entries(SECTION_KEYWORDS)) {
    if (words.includes(norm)) return key as SectionKey
  }
  return null
}

function isBullet(line: string): boolean {
  return /^\s*[-*•]\s+/.test(line)
}

function stripBullet(line: string): string {
  return line.replace(/^\s*[-*•]\s+/, '').trim()
}

function looksLikeEmail(s: string): boolean {
  return /@/.test(s) && /\./.test(s)
}

function looksLikeLinkedin(s: string): boolean {
  return /linkedin/i.test(s) || /^\/|^@/.test(s)
}

function looksLikePhone(s: string): boolean {
  return !looksLikeEmail(s) && !looksLikeLinkedin(s) && (s.replace(/[^\d]/g, '').length >= 6)
}

function splitCommaList(text: string): string[] {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function parseMarkdownCV(input: string): CVData {
  const data: CVData = JSON.parse(JSON.stringify(emptyCVData)) as CVData
  const lines = input.replace(/\r\n/g, '\n').split('\n')

  let i = 0
  const skipBlank = () => {
    while (i < lines.length && !lines[i].trim()) i++
  }

  skipBlank()
  if (i < lines.length) {
    data.contact.fullName = lines[i].replace(/^#\s*/, '').trim()
    i++
  }

  skipBlank()
  if (i < lines.length && !/^#{1,3}\s/.test(lines[i].trim())) {
    data.contact.title = lines[i].trim()
    i++
  }

  skipBlank()
  if (i < lines.length && !/^#{1,3}\s/.test(lines[i].trim())) {
    const parts = lines[i]
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean)
    for (const part of parts) {
      if (looksLikeEmail(part)) data.contact.email = part
      else if (looksLikeLinkedin(part)) data.contact.linkedin = part
      else if (looksLikePhone(part)) data.contact.phone = part
      else if (!data.contact.location) data.contact.location = part
    }
    i++
  }

  let currentSection: SectionKey = null
  let currentExperience: ExperienceEntry | null = null
  let currentEducation: EducationEntry | null = null
  const skillsBuffer: string[] = []
  const languagesBuffer: string[] = []
  const summaryLines: string[] = []

  const flushExperience = () => {
    if (currentExperience) data.experience.push(currentExperience)
    currentExperience = null
  }
  const flushEducation = () => {
    if (currentEducation) data.education.push(currentEducation)
    currentEducation = null
  }

  for (; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue

    const h2 = trimmed.match(/^##\s+(.*)$/)
    const h3 = trimmed.match(/^###\s+(.*)$/)

    if (h2) {
      flushExperience()
      flushEducation()
      currentSection = matchSection(h2[1])
      continue
    }

    if (h3 && (currentSection === 'experience' || currentSection === 'education')) {
      if (currentSection === 'experience') {
        flushExperience()
        const [role = '', company = '', dateRange = ''] = h3[1].split('|').map((p) => p.trim())
        currentExperience = { role, company, dateRange, bullets: [] }
      } else {
        flushEducation()
        const [degree = '', institution = '', dateRange = ''] = h3[1].split('|').map((p) => p.trim())
        currentEducation = { degree, institution, dateRange, detail: '' }
      }
      continue
    }

    switch (currentSection) {
      case 'summary':
        summaryLines.push(trimmed)
        break
      case 'experience':
        if (currentExperience && isBullet(trimmed)) {
          currentExperience.bullets.push(stripBullet(trimmed))
        }
        break
      case 'education':
        if (currentEducation && !isBullet(trimmed)) {
          currentEducation.detail = currentEducation.detail ? `${currentEducation.detail} ${trimmed}` : trimmed
        }
        break
      case 'skills':
        skillsBuffer.push(...(isBullet(trimmed) ? [stripBullet(trimmed)] : splitCommaList(trimmed)))
        break
      case 'languages':
        languagesBuffer.push(...(isBullet(trimmed) ? [stripBullet(trimmed)] : splitCommaList(trimmed)))
        break
      case 'certifications':
        data.certifications.push(isBullet(trimmed) ? stripBullet(trimmed) : trimmed)
        break
      default:
        break
    }
  }

  flushExperience()
  flushEducation()

  data.summary = summaryLines.join(' ')
  data.skills = skillsBuffer
  data.languages = languagesBuffer

  return data
}

export const MARKDOWN_FORMAT_EXAMPLE = `# Francisco Vignardel
Software Developer

Buenos Aires, Argentina | vignardel.francisco@gmail.com | 11 3865-8887 | linkedin.com/in/franciscovignardel

## Resumen
Computer Engineering student with 3+ years of experience building enterprise software.
Focused on scalable architecture and reliable delivery in agile teams.

## Experiencia
### Software Developer | YPF S.A. / Circo Studio | Abril 2025 - Presente
- Developed enterprise SPFx applications with React and TypeScript.
- Implemented multi-role RBAC systems with granular permissions.

### Web Developer | Web Solutions | Nov 2022 - Abril 2025
- Developed full-stack web applications for SMEs using React and Django.

## Educación
### Computer Engineering | Universidad Nacional de la Matanza | 2028
En curso, 63% completado.

## Skills
TypeScript, React.js, Node.js, Docker, SQL

## Idiomas
Español (Nativo), Inglés (B1)

## Certificaciones
- Full-Stack Developer Certification
- Introduction to Web Development (Google)
`
