import jsPDF from 'jspdf'
import type { CVData } from './types'

const MARGIN = 50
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
    const size = opts.size ?? 11
    const style = opts.bold ? 'bold' : opts.italic ? 'italic' : 'normal'
    this.doc.setFont(FONT, style)
    this.doc.setFontSize(size)
    const lines: string[] = this.doc.splitTextToSize(text, MAX_WIDTH)
    const lineHeight = size * 1.3
    for (const line of lines) {
      this.ensureSpace(lineHeight)
      this.doc.text(line, MARGIN, this.y)
      this.y += lineHeight
    }
    this.y += opts.gapAfter ?? 4
  }

  heading(text: string) {
    this.ensureSpace(24)
    this.y += 6
    this.writeLines(text, { bold: true, size: 13, gapAfter: 6 })
  }
}

export function generatePdf(data: CVData): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const cursor = new PdfCursor(doc)

  cursor.writeLines(data.contact.fullName || 'Nombre Apellido', { bold: true, size: 20, gapAfter: 2 })
  if (data.contact.title) cursor.writeLines(data.contact.title.toUpperCase(), { bold: true, size: 12, gapAfter: 4 })
  const contactLine = [data.contact.location, data.contact.email, data.contact.phone, data.contact.linkedin]
    .filter(Boolean)
    .join(' | ')
  if (contactLine) cursor.writeLines(contactLine, { size: 10, gapAfter: 10 })

  if (data.summary) {
    cursor.heading('PROFESSIONAL SUMMARY')
    cursor.writeLines(data.summary)
  }

  if (data.experience.length) {
    cursor.heading('WORK EXPERIENCE')
    for (const job of data.experience) {
      const titleLine = [job.role, job.company].filter(Boolean).join(' | ')
      if (titleLine) cursor.writeLines(titleLine, { bold: true, gapAfter: 1 })
      if (job.dateRange) cursor.writeLines(job.dateRange, { italic: true, size: 10, gapAfter: 3 })
      for (const bullet of job.bullets.filter(Boolean)) {
        cursor.writeLines(`- ${bullet}`, { gapAfter: 2 })
      }
    }
  }

  if (data.education.length) {
    cursor.heading('EDUCATION')
    for (const edu of data.education) {
      const line = [edu.degree, edu.institution, edu.dateRange].filter(Boolean).join(' | ')
      if (line) cursor.writeLines(line, { bold: true, gapAfter: 1 })
      if (edu.detail) cursor.writeLines(edu.detail)
    }
  }

  if (data.skills.length) {
    cursor.heading('SKILLS')
    cursor.writeLines(data.skills.join(', '))
  }

  if (data.languages.length) {
    cursor.heading('LANGUAGES')
    cursor.writeLines(data.languages.join(', '))
  }

  if (data.certifications.length) {
    cursor.heading('CERTIFICATIONS')
    for (const cert of data.certifications.filter(Boolean)) {
      cursor.writeLines(`- ${cert}`, { gapAfter: 2 })
    }
  }

  return doc.output('blob')
}
