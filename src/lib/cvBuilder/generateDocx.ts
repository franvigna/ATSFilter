import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx'
import type { CVData } from './types'

const FONT = 'Calibri'

function heading(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, font: FONT, size: 24 })],
  })
}

function bodyText(text: string, opts: { bold?: boolean; size?: number; italics?: boolean } = {}) {
  return new Paragraph({
    spacing: { after: 80 },
    children: [
      new TextRun({ text, font: FONT, bold: opts.bold, italics: opts.italics, size: opts.size ?? 22 }),
    ],
  })
}

function bulletText(text: string) {
  return new Paragraph({
    spacing: { after: 60 },
    children: [new TextRun({ text: `- ${text}`, font: FONT, size: 22 })],
  })
}

export async function generateDocx(data: CVData): Promise<Blob> {
  const children: Paragraph[] = []

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [new TextRun({ text: data.contact.fullName || 'Nombre Apellido', bold: true, font: FONT, size: 32 })],
    }),
  )
  if (data.contact.title) {
    children.push(bodyText(data.contact.title.toUpperCase(), { bold: true }))
  }
  const contactLine = [data.contact.location, data.contact.email, data.contact.phone, data.contact.linkedin]
    .filter(Boolean)
    .join(' | ')
  if (contactLine) children.push(bodyText(contactLine))

  if (data.summary) {
    children.push(heading('PROFESSIONAL SUMMARY'))
    children.push(bodyText(data.summary))
  }

  if (data.experience.length) {
    children.push(heading('WORK EXPERIENCE'))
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
    children.push(heading('EDUCATION'))
    for (const edu of data.education) {
      const line = [edu.degree, edu.institution, edu.dateRange].filter(Boolean).join(' | ')
      if (line) children.push(bodyText(line, { bold: true }))
      if (edu.detail) children.push(bodyText(edu.detail))
    }
  }

  if (data.skills.length) {
    children.push(heading('SKILLS'))
    children.push(bodyText(data.skills.join(', ')))
  }

  if (data.languages.length) {
    children.push(heading('LANGUAGES'))
    children.push(bodyText(data.languages.join(', ')))
  }

  if (data.certifications.length) {
    children.push(heading('CERTIFICATIONS'))
    for (const cert of data.certifications.filter(Boolean)) {
      children.push(bulletText(cert))
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22 },
        },
      },
    },
    sections: [{ children }],
  })

  return Packer.toBlob(doc)
}
