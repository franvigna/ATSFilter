import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import mammoth from 'mammoth'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export interface TextItem {
  str: string
  x: number
  y: number
  width: number
  height: number
  fontName: string
}

export interface PageLayout {
  width: number
  height: number
  items: TextItem[]
}

export interface ExtractedDocument {
  text: string
  pages: PageLayout[]
  hasTables: boolean
  fileType: 'pdf' | 'docx'
  listItemCount?: number
}

async function extractPdf(file: File): Promise<ExtractedDocument> {
  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise

  const pages: PageLayout[] = []
  const lines: string[] = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()

    const items: TextItem[] = content.items
      .filter((it): it is typeof it & { str: string } => 'str' in it && !!(it as { str?: string }).str?.trim())
      .map((it) => {
        const transform = (it as { transform: number[] }).transform
        return {
          str: (it as { str: string }).str,
          x: transform[4],
          y: transform[5],
          width: (it as { width: number }).width,
          height: (it as { height: number }).height,
          fontName: (it as { fontName: string }).fontName,
        }
      })

    pages.push({ width: viewport.width, height: viewport.height, items })

    // reconstruct reading-order lines by grouping items with similar y
    const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
    let currentY: number | null = null
    let currentLine: string[] = []
    for (const item of sorted) {
      if (currentY === null || Math.abs(item.y - currentY) > 3) {
        if (currentLine.length) lines.push(currentLine.join(' '))
        currentLine = [item.str]
        currentY = item.y
      } else {
        currentLine.push(item.str)
      }
    }
    if (currentLine.length) lines.push(currentLine.join(' '))
  }

  return {
    text: lines.join('\n'),
    pages,
    hasTables: detectPdfTables(pages),
    fileType: 'pdf',
  }
}

function detectPdfTables(pages: PageLayout[]): boolean {
  // Heuristic: many rows sharing 3+ distinct x "columns" repeated consistently suggests a table grid.
  for (const page of pages) {
    const byY = new Map<number, TextItem[]>()
    for (const item of page.items) {
      const key = Math.round(item.y / 4) * 4
      const arr = byY.get(key) ?? []
      arr.push(item)
      byY.set(key, arr)
    }
    let gridLikeRows = 0
    for (const row of byY.values()) {
      if (row.length >= 3) {
        const xs = row.map((r) => r.x).sort((a, b) => a - b)
        const gaps = xs.slice(1).map((x, i) => x - xs[i])
        const evenGaps = gaps.filter((g) => g > 20).length
        if (evenGaps >= 2) gridLikeRows++
      }
    }
    if (gridLikeRows >= 4) return true
  }
  return false
}

export function detectPdfColumns(pages: PageLayout[]): boolean {
  for (const page of pages) {
    const startXs = page.items.map((i) => i.x)
    if (startXs.length < 20) continue
    const midpoint = page.width / 2
    const left = startXs.filter((x) => x < midpoint - 20).length
    const right = startXs.filter((x) => x > midpoint + 20).length
    const total = startXs.length
    if (left / total > 0.25 && right / total > 0.25) return true
  }
  return false
}

async function extractDocx(file: File): Promise<ExtractedDocument> {
  const buffer = await file.arrayBuffer()
  const [{ value: text }, { value: html }] = await Promise.all([
    mammoth.extractRawText({ arrayBuffer: buffer }),
    mammoth.convertToHtml({ arrayBuffer: buffer }),
  ])

  const listItemCount = (html.match(/<li[\s>]/gi) ?? []).length

  return {
    text,
    pages: [],
    hasTables: /<table/i.test(html),
    fileType: 'docx',
    listItemCount,
  }
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return extractPdf(file)
  if (ext === 'docx') return extractDocx(file)
  throw new Error('Formato no soportado. Subí un archivo .pdf o .docx.')
}
