import type { ExtractedDocument } from './extract'
import { detectPdfColumns } from './extract'

export interface SectionCheck {
  key: string
  label: string
  found: boolean
  matchedLine?: string
}

export interface CheckItem {
  id: string
  label: string
  status: 'good' | 'warn' | 'bad'
  detail: string
}

export interface AnalysisResult {
  score: number
  wordCount: number
  bulletCount: number
  sentenceCount: number
  sections: SectionCheck[]
  sectionsFoundCount: number
  hasColumns: boolean
  hasTables: boolean
  readability: number
  fontVarietyWarning: boolean
  checks: CheckItem[]
  strengths: string[]
  improvements: string[]
}

const SECTION_PATTERNS: { key: string; label: string; patterns: RegExp[] }[] = [
  {
    key: 'contact',
    label: 'Datos de contacto',
    patterns: [/\b(email|correo|tel[eé]fono|linkedin|contacto)\b/i],
  },
  {
    key: 'summary',
    label: 'Resumen / Perfil',
    patterns: [/^\s*(\w+\s+)?(resumen( profesional)?|perfil( profesional)?|acerca de|sobre m[ií]|summary|profile)\s*:?\s*$/im],
  },
  {
    key: 'experience',
    label: 'Experiencia laboral',
    patterns: [/^\s*(\w+\s+)?(experiencia( laboral)?|trayectoria profesional|work experience|experience)\s*:?\s*$/im],
  },
  {
    key: 'education',
    label: 'Educación / Formación',
    patterns: [/^\s*(\w+\s+)?(educaci[oó]n|formaci[oó]n( acad[eé]mica)?|education)\s*:?\s*$/im],
  },
  {
    key: 'skills',
    label: 'Habilidades / Competencias',
    patterns: [/^\s*(\w+\s+)?(habilidades|competencias|skills|conocimientos t[eé]cnicos)\s*:?\s*$/im],
  },
]

function countBullets(text: string): number {
  return text
    .split('\n')
    .filter((line) => /^[\s]*[•◦‣▪●○\-*]\s+/.test(line)).length
}

function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+[.!?]+/g)
  return matches ? matches.length : Math.max(1, text.split('\n').filter(Boolean).length)
}

function estimateReadability(text: string, wordCount: number, sentenceCount: number): number {
  if (wordCount === 0) return 0
  const avgWordsPerSentence = wordCount / Math.max(1, sentenceCount)
  const longWords = (text.match(/\b\w{10,}\b/g) ?? []).length
  const longWordRatio = longWords / wordCount

  // Shorter sentences and fewer very long words -> higher score.
  let score = 100
  score -= Math.max(0, avgWordsPerSentence - 16) * 2
  score -= longWordRatio * 100
  return Math.round(Math.min(100, Math.max(0, score)))
}

export function analyzeDocument(doc: ExtractedDocument): AnalysisResult {
  const text = doc.text.trim()
  const words = text.split(/\s+/).filter(Boolean)
  const wordCount = words.length
  const bulletCount = Math.max(countBullets(text), doc.listItemCount ?? 0)
  const sentenceCount = countSentences(text)
  const readability = estimateReadability(text, wordCount, sentenceCount)

  const sections: SectionCheck[] = SECTION_PATTERNS.map(({ key, label, patterns }) => {
    for (const pattern of patterns) {
      const match = text.match(pattern)
      if (match) return { key, label, found: true, matchedLine: match[0].trim() }
    }
    return { key, label, found: false }
  })
  const sectionsFoundCount = sections.filter((s) => s.found).length

  const hasColumns = doc.fileType === 'pdf' ? detectPdfColumns(doc.pages) : false
  const hasTables = doc.hasTables

  const fontNames = new Set(doc.pages.flatMap((p) => p.items.map((i) => i.fontName)))
  const fontVarietyWarning = doc.fileType === 'pdf' && fontNames.size > 4

  const checks: CheckItem[] = []
  checks.push({
    id: 'words',
    label: `${wordCount} palabras detectadas`,
    status: wordCount >= 250 ? 'good' : wordCount >= 120 ? 'warn' : 'bad',
    detail:
      wordCount >= 250
        ? 'Buen volumen de texto para que el ATS extraiga información relevante.'
        : wordCount >= 120
          ? 'El CV es algo breve; sumar detalle de logros y responsabilidades puede ayudar.'
          : 'Muy poco texto extraído: revisá si el contenido está embebido en imágenes.',
  })
  checks.push({
    id: 'sections',
    label: `${sectionsFoundCount} de ${sections.length} secciones clave detectadas`,
    status: sectionsFoundCount === sections.length ? 'good' : sectionsFoundCount >= 3 ? 'warn' : 'bad',
    detail:
      sectionsFoundCount === sections.length
        ? 'El sistema reconoce todos los encabezados de sección esperados.'
        : 'Usá encabezados claros y estándar (ej. "Experiencia", "Educación", "Habilidades").',
  })
  checks.push({
    id: 'bullets',
    label: `${bulletCount} líneas con viñetas identificadas`,
    status: bulletCount >= 4 ? 'good' : bulletCount >= 1 ? 'warn' : 'bad',
    detail:
      bulletCount >= 4
        ? 'Buen uso de viñetas para listar logros y responsabilidades.'
        : 'Agregar viñetas (•, -) ayuda al ATS y al reclutador a escanear rápido tu experiencia.',
  })
  checks.push({
    id: 'columns',
    label: hasColumns ? 'Se detectó un posible diseño en columnas' : 'No se detectaron columnas complejas',
    status: hasColumns ? 'bad' : 'good',
    detail: hasColumns
      ? 'Los diseños en columnas suelen desordenar el texto cuando el ATS lo procesa. Usá un layout de una sola columna.'
      : 'El contenido parece fluir en una sola columna, ideal para el parseo del ATS.',
  })
  checks.push({
    id: 'tables',
    label: hasTables ? 'Se detectaron tablas' : 'No hay evidencia de tablas complejas',
    status: hasTables ? 'bad' : 'good',
    detail: hasTables
      ? 'Las tablas pueden hacer que el ATS lea el contenido fuera de orden o lo descarte.'
      : 'Buena señal: sin tablas que puedan confundir al sistema.',
  })
  if (doc.fileType === 'pdf') {
    checks.push({
      id: 'fonts',
      label: fontVarietyWarning ? `${fontNames.size} tipografías distintas detectadas` : 'Tipografía consistente',
      status: fontVarietyWarning ? 'warn' : 'good',
      detail: fontVarietyWarning
        ? 'Demasiadas fuentes distintas pueden indicar un diseño complejo. Usá 1-2 tipografías estándar (Arial, Calibri).'
        : 'El documento usa una tipografía consistente en todo el contenido.',
    })
  }
  checks.push({
    id: 'readability',
    label: `Legibilidad estimada: ${readability}/100`,
    status: readability >= 70 ? 'good' : readability >= 50 ? 'warn' : 'bad',
    detail:
      readability >= 70
        ? 'Oraciones claras y directas.'
        : 'Frases más cortas y directas mejoran la legibilidad tanto para el ATS como para el reclutador.',
  })

  const weights = {
    sections: 30,
    bullets: 15,
    columns: 15,
    tables: 15,
    words: 15,
    readability: 10,
  }
  let score = 0
  score += (sectionsFoundCount / sections.length) * weights.sections
  score += Math.min(1, bulletCount / 6) * weights.bullets
  score += (hasColumns ? 0 : 1) * weights.columns
  score += (hasTables ? 0 : 1) * weights.tables
  score += Math.min(1, wordCount / 300) * weights.words
  score += (readability / 100) * weights.readability

  const strengths = checks.filter((c) => c.status === 'good').map((c) => c.detail)
  const improvements = checks.filter((c) => c.status !== 'good').map((c) => c.detail)

  return {
    score: Math.round(score),
    wordCount,
    bulletCount,
    sentenceCount,
    sections,
    sectionsFoundCount,
    hasColumns,
    hasTables,
    readability,
    fontVarietyWarning,
    checks,
    strengths,
    improvements,
  }
}
