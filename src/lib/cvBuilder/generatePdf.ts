import { jsPDF } from 'jspdf'
import type { CVData } from './types'
import { SECTION_LABELS, type Language } from './i18n'

const MARGIN = 32
const PAGE_WIDTH = 612 // Letter, points
const PAGE_HEIGHT = 792
const MAX_WIDTH = PAGE_WIDTH - MARGIN * 2
const FONT = 'helvetica'

class PdfCursor {
  doc: jsPDF
  y = MARGIN

  constructor(doc: jsPDF) {
    this.doc = doc
  }

  private ensureSpace(lineHeight: number) {
    if (this.y + lineHeight > PAGE_HEIGHT - MARGIN) {
      this.doc.addPage()
      this.y = MARGIN
    }
  }

  writeLines(text: string, opts: { bold?: boolean; italic?: boolean; size?: number; gapAfter?: number } = {}) {
    const size = opts.size ?? 10
    const style = opts.bold ? 'bold' : opts.italic ? 'italic' : 'normal'
    this.doc.setFont(FONT, style)
    this.doc.setFontSize(size)
    const lines: string[] = this.doc.splitTextToSize(text, MAX_WIDTH)
    const lineHeight = size * 1.15
    for (const line of lines) {
      this.ensureSpace(lineHeight)
      this.doc.text(line, MARGIN, this.y)
      this.y += lineHeight
    }
    this.y += opts.gapAfter ?? 2
  }

  heading(text: string) {
    this.ensureSpace(16)
    this.y += 3
    this.writeLines(text, { bold: true, size: 11.5, gapAfter: 3 })
  }
}

export function generatePdf(data: CVData, language: Language = 'en'): Blob {
  const labels = SECTION_LABELS[language]
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const cursor = new PdfCursor(doc)

  cursor.writeLines(data.contact.fullName || 'Nombre Apellido', { bold: true, size: 17, gapAfter: 1 })
  if (data.contact.title) cursor.writeLines(data.contact.title.toUpperCase(), { bold: true, size: 11, gapAfter: 2 })
  const contactLine = [data.contact.location, data.contact.email, data.contact.phone, data.contact.linkedin]
    .filter(Boolean)
    .join(' | ')
  if (contactLine) cursor.writeLines(contactLine, { size: 9.5, gapAfter: 5 })

  if (data.summary) {
    cursor.heading(labels.summary)
    cursor.writeLines(data.summary)
  }

  if (data.experience.length) {
    cursor.heading(labels.experience)
    for (const job of data.experience) {
      const titleLine = [job.role, job.company].filter(Boolean).join(' | ')
      if (titleLine) cursor.writeLines(titleLine, { bold: true, gapAfter: 0 })
      if (job.dateRange) cursor.writeLines(job.dateRange, { italic: true, size: 9.5, gapAfter: 1 })
      for (const bullet of job.bullets.filter(Boolean)) {
        cursor.writeLines(`- ${bullet}`, { gapAfter: 1 })
      }
      cursor.y += 3
    }
  }

  if (data.education.length) {
    cursor.heading(labels.education)
    for (const edu of data.education) {
      const line = [edu.degree, edu.institution, edu.dateRange].filter(Boolean).join(' | ')
      if (line) cursor.writeLines(line, { bold: true, gapAfter: 0 })
      if (edu.detail) cursor.writeLines(edu.detail, { gapAfter: 2 })
    }
  }

  if (data.skills.length) {
    cursor.heading(labels.skills)
    cursor.writeLines(data.skills.join(', '))
  }

  if (data.languages.length) {
    cursor.heading(labels.languages)
    cursor.writeLines(data.languages.join(', '))
  }

  if (data.certifications.length) {
    cursor.heading(labels.certifications)
    for (const cert of data.certifications.filter(Boolean)) {
      cursor.writeLines(`- ${cert}`, { gapAfter: 1 })
    }
  }

  return doc.output('blob')
}
