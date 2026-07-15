import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx'
import type { CVData } from './types'
import { SECTION_LABELS, type Language } from './i18n'

const FONT = 'Calibri'

function heading(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 120, after: 40 },
    children: [new TextRun({ text, bold: true, font: FONT, size: 22 })],
  })
}

function bodyText(text: string, opts: { bold?: boolean; size?: number; italics?: boolean } = {}) {
  return new Paragraph({
    spacing: { after: 20 },
    children: [
      new TextRun({ text, font: FONT, bold: opts.bold, italics: opts.italics, size: opts.size ?? 20 }),
    ],
  })
}

function bulletText(text: string) {
  return new Paragraph({
    spacing: { after: 20 },
    indent: { left: 200 },
    children: [new TextRun({ text: `- ${text}`, font: FONT, size: 20 })],
  })
}

export async function generateDocx(data: CVData, language: Language = 'en'): Promise<Blob> {
  const labels = SECTION_LABELS[language]
  const children: Paragraph[] = []

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.LEFT,
      spacing: { after: 20 },
      children: [new TextRun({ text: data.contact.fullName || 'Nombre Apellido', bold: true, font: FONT, size: 28 })],
    }),
  )
  if (data.contact.title) {
    children.push(bodyText(data.contact.title.toUpperCase(), { bold: true }))
  }
  const contactLine = [data.contact.location, data.contact.email, data.contact.phone, data.contact.linkedin]
    .filter(Boolean)
    .join(' | ')
  if (contactLine) children.push(bodyText(contactLine, { size: 18 }))

  if (data.summary) {
    children.push(heading(labels.summary))
    children.push(bodyText(data.summary))
  }

  if (data.experience.length) {
    children.push(heading(labels.experience))
    for (const job of data.experience) {
      const titleLine = [job.role, job.company].filter(Boolean).join(' | ')
      if (titleLine) children.push(bodyText(titleLine, { bold: true }))
      if (job.dateRange) children.push(bodyText(job.dateRange, { italics: true }))
      for (const bullet of job.bullets.filter(Boolean)) {
        children.push(bulletText(bullet))
      }
    }
  }

  if (data.education.length) {
    children.push(heading(labels.education))
    for (const edu of data.education) {
      const line = [edu.degree, edu.institution, edu.dateRange].filter(Boolean).join(' | ')
      if (line) children.push(bodyText(line, { bold: true }))
      if (edu.detail) children.push(bodyText(edu.detail))
    }
  }

  if (data.skills.length) {
    children.push(heading(labels.skills))
    children.push(bodyText(data.skills.join(', ')))
  }

  if (data.languages.length) {
    children.push(heading(labels.languages))
    children.push(bodyText(data.languages.join(', ')))
  }

  if (data.certifications.length) {
    children.push(heading(labels.certifications))
    for (const cert of data.certifications.filter(Boolean)) {
      children.push(bulletText(cert))
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 20 },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 540, bottom: 540, left: 620, right: 620 },
          },
        },
        children,
      },
    ],
  })

  return Packer.toBlob(doc)
}
