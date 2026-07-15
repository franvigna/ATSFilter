import { useState } from 'react'
import type { CVData, ExperienceEntry, EducationEntry } from '../lib/cvBuilder/types'
import { emptyCVData } from '../lib/cvBuilder/types'
import { generateDocx } from '../lib/cvBuilder/generateDocx'
import { generatePdf } from '../lib/cvBuilder/generatePdf'
import { parseMarkdownCV, MARKDOWN_FORMAT_EXAMPLE } from '../lib/cvBuilder/parseMarkdown'
import type { Language } from '../lib/cvBuilder/i18n'
import { extractDocument } from '../lib/extract'
import { analyzeDocument, type AnalysisResult } from '../lib/analyze'

type InputMode = 'form' | 'markdown'

const LANGUAGE_LABELS: Record<Language, string> = { es: 'Español', en: 'English' }

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

function splitCommas(text: string): string[] {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

const emptyExperience: ExperienceEntry = { role: '', company: '', dateRange: '', bullets: [] }
const emptyEducation: EducationEntry = { degree: '', institution: '', dateRange: '', detail: '' }

export function CvBuilder() {
  const [inputMode, setInputMode] = useState<InputMode>('form')
  const [activeLang, setActiveLang] = useState<Language>('es')
  const [markdownText, setMarkdownText] = useState<Record<Language, string>>({ es: '', en: '' })
  const [markdownError, setMarkdownError] = useState('')
  const [dataByLang, setDataByLang] = useState<Record<Language, CVData>>({
    es: emptyCVData,
    en: emptyCVData,
  })
  const [checking, setChecking] = useState(false)
  const [selfCheck, setSelfCheck] = useState<AnalysisResult | null>(null)

  const data = dataByLang[activeLang]

  const setData = (updater: (d: CVData) => CVData) => {
    setDataByLang((prev) => ({ ...prev, [activeLang]: updater(prev[activeLang]) }))
  }

  const switchLanguage = (lang: Language) => {
    setActiveLang(lang)
    setSelfCheck(null)
    setMarkdownError('')
  }

  const handleParseMarkdown = () => {
    setMarkdownError('')
    const text = markdownText[activeLang]
    if (!text.trim()) {
      setMarkdownError('Pegá tu CV en el formato indicado antes de cargarlo.')
      return
    }
    try {
      const parsed = parseMarkdownCV(text)
      if (!parsed.contact.fullName) {
        setMarkdownError('No pude detectar el nombre. Revisá que la primera línea sea "# Nombre Apellido".')
        return
      }
      setDataByLang((prev) => ({ ...prev, [activeLang]: parsed }))
      setSelfCheck(null)
    } catch {
      setMarkdownError('No pude interpretar el texto. Revisá el formato de ejemplo.')
    }
  }

  const updateContact = (field: keyof CVData['contact'], value: string) => {
    setData((d) => ({ ...d, contact: { ...d.contact, [field]: value } }))
  }

  const updateExperience = (index: number, patch: Partial<ExperienceEntry>) => {
    setData((d) => ({
      ...d,
      experience: d.experience.map((job, i) => (i === index ? { ...job, ...patch } : job)),
    }))
  }

  const updateEducation = (index: number, patch: Partial<EducationEntry>) => {
    setData((d) => ({
      ...d,
      education: d.education.map((edu, i) => (i === index ? { ...edu, ...patch } : edu)),
    }))
  }

  const runSelfCheck = async (blob: Blob, filename: string) => {
    setChecking(true)
    try {
      const file = new File([blob], filename, { type: blob.type })
      const doc = await extractDocument(file)
      setSelfCheck(analyzeDocument(doc))
    } finally {
      setChecking(false)
    }
  }

  const handleDownloadDocx = async () => {
    const blob = await generateDocx(data, activeLang)
    downloadBlob(blob, `${data.contact.fullName || 'cv'}_${activeLang.toUpperCase()}.docx`)
    await runSelfCheck(blob, 'preview.docx')
  }

  const handleDownloadPdf = () => {
    const blob = generatePdf(data, activeLang)
    downloadBlob(blob, `${data.contact.fullName || 'cv'}_${activeLang.toUpperCase()}.pdf`)
  }

  return (
    <div className="cv-builder">
      <div className="input-mode-tabs">
        {(['es', 'en'] as Language[]).map((lang) => (
          <button key={lang} className={activeLang === lang ? 'tab active' : 'tab'} onClick={() => switchLanguage(lang)}>
            {LANGUAGE_LABELS[lang]}
          </button>
        ))}
      </div>
      <p className="lang-hint">
        Cada idioma tiene su propio contenido, independiente del otro. Completá esta versión y descargala; después cambiá de
        idioma para cargar y descargar la otra por separado.
      </p>

      <div className="input-mode-tabs">
        <button className={inputMode === 'form' ? 'tab active' : 'tab'} onClick={() => setInputMode('form')}>
          Formulario
        </button>
        <button className={inputMode === 'markdown' ? 'tab active' : 'tab'} onClick={() => setInputMode('markdown')}>
          Texto / Markdown
        </button>
      </div>

      {inputMode === 'markdown' && (
        <section className="builder-section">
          <h3>Pegá tu CV en {LANGUAGE_LABELS[activeLang]}, en el formato definido</h3>
          <textarea
            rows={14}
            className="markdown-input"
            placeholder="Pegá acá tu CV siguiendo el formato de ejemplo (ver abajo)."
            value={markdownText[activeLang]}
            onChange={(e) => setMarkdownText((prev) => ({ ...prev, [activeLang]: e.target.value }))}
          />
          <button type="button" className="primary-btn" onClick={handleParseMarkdown}>
            Cargar CV ({LANGUAGE_LABELS[activeLang]})
          </button>
          {markdownError && <p className="error-text">{markdownError}</p>}

          <details className="format-spec">
            <summary>Ver formato válido (obligatorio para que se interprete bien)</summary>
            <ul>
              <li><code># Nombre Apellido</code> en la primera línea.</li>
              <li>Segunda línea: tu título profesional (sin "#").</li>
              <li>Tercera línea: contacto separado por <code>|</code> — ubicación, email, teléfono, linkedin, en cualquier orden (se detectan automáticamente).</li>
              <li><code>## Resumen</code>, <code>## Experiencia</code>, <code>## Educación</code>, <code>## Skills</code>, <code>## Idiomas</code>, <code>## Certificaciones</code> como headers de sección (acepta variantes en inglés: Summary, Work Experience, Education, Skills, Languages, Certifications).</li>
              <li>Dentro de <code>## Experiencia</code>: cada puesto empieza con <code>### Puesto | Empresa | Fechas</code>, seguido de líneas con <code>-</code> para cada viñeta.</li>
              <li>Dentro de <code>## Educación</code>: cada título empieza con <code>### Título | Institución | Fecha</code>, seguido opcionalmente de una línea de detalle.</li>
              <li><code>## Skills</code> e <code>## Idiomas</code>: lista separada por comas, o una por línea con <code>-</code>.</li>
              <li><code>## Certificaciones</code>: una por línea con <code>-</code>.</li>
            </ul>
            <pre className="format-example">{MARKDOWN_FORMAT_EXAMPLE}</pre>
          </details>
        </section>
      )}

      <section className="builder-section">
        <h3>Datos de contacto</h3>
        <div className="form-grid">
          <input placeholder="Nombre y apellido" value={data.contact.fullName} onChange={(e) => updateContact('fullName', e.target.value)} />
          <input placeholder="Título profesional (ej. Software Developer)" value={data.contact.title} onChange={(e) => updateContact('title', e.target.value)} />
          <input placeholder="Ubicación" value={data.contact.location} onChange={(e) => updateContact('location', e.target.value)} />
          <input placeholder="Email" value={data.contact.email} onChange={(e) => updateContact('email', e.target.value)} />
          <input placeholder="Teléfono" value={data.contact.phone} onChange={(e) => updateContact('phone', e.target.value)} />
          <input placeholder="LinkedIn" value={data.contact.linkedin} onChange={(e) => updateContact('linkedin', e.target.value)} />
        </div>
      </section>

      <section className="builder-section">
        <h3>Resumen profesional</h3>
        <textarea
          rows={4}
          placeholder="3-4 oraciones cortas resumiendo tu perfil."
          value={data.summary}
          onChange={(e) => setData((d) => ({ ...d, summary: e.target.value }))}
        />
      </section>

      <section className="builder-section">
        <div className="section-header-row">
          <h3>Experiencia laboral</h3>
          <button type="button" onClick={() => setData((d) => ({ ...d, experience: [...d.experience, { ...emptyExperience }] }))}>
            + Agregar puesto
          </button>
        </div>
        {data.experience.map((job, i) => (
          <div key={i} className="entry-card">
            <div className="form-grid">
              <input placeholder="Puesto" value={job.role} onChange={(e) => updateExperience(i, { role: e.target.value })} />
              <input placeholder="Empresa" value={job.company} onChange={(e) => updateExperience(i, { company: e.target.value })} />
              <input placeholder="Fechas (ej. Abril 2025 - Presente)" value={job.dateRange} onChange={(e) => updateExperience(i, { dateRange: e.target.value })} />
            </div>
            <textarea
              rows={4}
              placeholder="Un logro/responsabilidad por línea. Cada línea se convierte en una viñeta."
              value={job.bullets.join('\n')}
              onChange={(e) => updateExperience(i, { bullets: splitLines(e.target.value) })}
            />
            <button type="button" className="remove-btn" onClick={() => setData((d) => ({ ...d, experience: d.experience.filter((_, idx) => idx !== i) }))}>
              Eliminar puesto
            </button>
          </div>
        ))}
      </section>

      <section className="builder-section">
        <div className="section-header-row">
          <h3>Educación</h3>
          <button type="button" onClick={() => setData((d) => ({ ...d, education: [...d.education, { ...emptyEducation }] }))}>
            + Agregar estudio
          </button>
        </div>
        {data.education.map((edu, i) => (
          <div key={i} className="entry-card">
            <div className="form-grid">
              <input placeholder="Título/Carrera" value={edu.degree} onChange={(e) => updateEducation(i, { degree: e.target.value })} />
              <input placeholder="Institución" value={edu.institution} onChange={(e) => updateEducation(i, { institution: e.target.value })} />
              <input placeholder="Fecha" value={edu.dateRange} onChange={(e) => updateEducation(i, { dateRange: e.target.value })} />
            </div>
            <input placeholder="Detalle (opcional)" value={edu.detail} onChange={(e) => updateEducation(i, { detail: e.target.value })} />
            <button type="button" className="remove-btn" onClick={() => setData((d) => ({ ...d, education: d.education.filter((_, idx) => idx !== i) }))}>
              Eliminar estudio
            </button>
          </div>
        ))}
      </section>

      <section className="builder-section">
        <h3>Habilidades</h3>
        <textarea
          rows={2}
          placeholder="Separadas por coma: TypeScript, React, Node.js..."
          value={data.skills.join(', ')}
          onChange={(e) => setData((d) => ({ ...d, skills: splitCommas(e.target.value) }))}
        />
      </section>

      <section className="builder-section">
        <h3>Idiomas</h3>
        <textarea
          rows={2}
          placeholder="Separados por coma: Español (Nativo), Inglés (B1)..."
          value={data.languages.join(', ')}
          onChange={(e) => setData((d) => ({ ...d, languages: splitCommas(e.target.value) }))}
        />
      </section>

      <section className="builder-section">
        <h3>Certificaciones</h3>
        <textarea
          rows={3}
          placeholder="Una por línea."
          value={data.certifications.join('\n')}
          onChange={(e) => setData((d) => ({ ...d, certifications: splitLines(e.target.value) }))}
        />
      </section>

      <div className="builder-actions">
        <button type="button" className="primary-btn" onClick={handleDownloadDocx} disabled={checking}>
          Descargar .docx ({LANGUAGE_LABELS[activeLang]})
        </button>
        <button type="button" className="primary-btn" onClick={handleDownloadPdf}>
          Descargar .pdf ({LANGUAGE_LABELS[activeLang]})
        </button>
      </div>

      {checking && <p className="checking-note">Validando el .docx generado contra el analizador ATS…</p>}

      {selfCheck && !checking && (
        <div className="self-check">
          <h3>Auto-validación del .docx generado ({LANGUAGE_LABELS[activeLang]}): {selfCheck.score}%</h3>
          <ul>
            {selfCheck.checks.map((c) => (
              <li key={c.id}>
                {c.status === 'good' ? '✅' : c.status === 'warn' ? '⚠️' : '❌'} {c.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
