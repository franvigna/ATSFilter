import { useState } from 'react'
import type { CVData, ExperienceEntry, EducationEntry } from '../lib/cvBuilder/types'
import { emptyCVData } from '../lib/cvBuilder/types'
import { generateDocx } from '../lib/cvBuilder/generateDocx'
import { generatePdf } from '../lib/cvBuilder/generatePdf'
import { extractDocument } from '../lib/extract'
import { analyzeDocument, type AnalysisResult } from '../lib/analyze'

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
  const [data, setData] = useState<CVData>(emptyCVData)
  const [checking, setChecking] = useState(false)
  const [selfCheck, setSelfCheck] = useState<AnalysisResult | null>(null)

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
    const blob = await generateDocx(data)
    downloadBlob(blob, `${data.contact.fullName || 'cv'}.docx`)
    await runSelfCheck(blob, 'preview.docx')
  }

  const handleDownloadPdf = () => {
    const blob = generatePdf(data)
    downloadBlob(blob, `${data.contact.fullName || 'cv'}.pdf`)
  }

  return (
    <div className="cv-builder">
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
          Descargar .docx
        </button>
        <button type="button" className="primary-btn" onClick={handleDownloadPdf}>
          Descargar .pdf
        </button>
      </div>

      {checking && <p className="checking-note">Validando el .docx generado contra el analizador ATS…</p>}

      {selfCheck && !checking && (
        <div className="self-check">
          <h3>Auto-validación del .docx generado: {selfCheck.score}%</h3>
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
