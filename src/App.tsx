import { useCallback, useState } from 'react'
import { extractDocument } from './lib/extract'
import { analyzeDocument, type AnalysisResult } from './lib/analyze'
import { CvBuilder } from './components/CvBuilder'
import './App.css'

type Status = 'idle' | 'loading' | 'error' | 'done'
type Mode = 'check' | 'build'

function ScoreRing({ score }: { score: number }) {
  const color = score >= 75 ? '#2ecc71' : score >= 50 ? '#f5a623' : '#e74c3c'
  return (
    <div className="score-ring" style={{ ['--score' as string]: `${score}`, ['--color' as string]: color }}>
      <span className="score-value">{score}%</span>
    </div>
  )
}

function StatusDot({ status }: { status: 'good' | 'warn' | 'bad' }) {
  const icon = status === 'good' ? '✅' : status === 'warn' ? '⚠️' : '❌'
  return <span className="status-dot">{icon}</span>
}

function App() {
  const [mode, setMode] = useState<Mode>('check')
  const [status, setStatus] = useState<Status>('idle')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<AnalysisResult | null>(null)

  const handleFile = useCallback(async (file: File) => {
    setStatus('loading')
    setError('')
    setFileName(file.name)
    try {
      const doc = await extractDocument(file)
      const analysis = analyzeDocument(doc)
      setResult(analysis)
      setStatus('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo procesar el archivo.')
      setStatus('error')
    }
  }, [])

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const reset = () => {
    setStatus('idle')
    setResult(null)
    setFileName('')
    setError('')
  }

  return (
    <div className="app">
      <header className="hero">
        <h1>ATS Check</h1>
        <p>Subí tu CV (PDF o Word) y revisá si pasa los filtros ATS, o creá uno nuevo a prueba de ATS.</p>
        <p className="privacy-note">🔒 Todo se procesa localmente en tu navegador. Nada se sube a ningún servidor.</p>
      </header>

      <div className="mode-tabs">
        <button className={mode === 'check' ? 'tab active' : 'tab'} onClick={() => setMode('check')}>
          Verificar CV
        </button>
        <button className={mode === 'build' ? 'tab active' : 'tab'} onClick={() => setMode('build')}>
          Crear CV
        </button>
      </div>

      {mode === 'build' && <CvBuilder />}

      {mode === 'check' && status !== 'done' && (
        <div
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx"
            onChange={onInputChange}
            hidden
          />
          <label htmlFor="file-input" className="dropzone-label">
            {status === 'loading' ? (
              <span>Analizando {fileName}…</span>
            ) : (
              <>
                <span className="dropzone-icon">📄</span>
                <span>Arrastrá tu CV acá o hacé click para elegir un archivo</span>
                <span className="dropzone-hint">Formatos aceptados: .pdf, .docx</span>
              </>
            )}
          </label>
        </div>
      )}

      {mode === 'check' && status === 'error' && <p className="error-text">{error}</p>}

      {mode === 'check' && status === 'done' && result && (
        <div className="results">
          <div className="results-header">
            <div>
              <h2>{fileName}</h2>
              <p className="results-subtitle">Compatibilidad ATS estimada</p>
            </div>
            <ScoreRing score={result.score} />
          </div>

          <div className="checks-grid">
            {result.checks.map((check) => (
              <div key={check.id} className={`check-card check-${check.status}`}>
                <div className="check-title">
                  <StatusDot status={check.status} />
                  <span>{check.label}</span>
                </div>
                <p>{check.detail}</p>
              </div>
            ))}
          </div>

          <div className="sections-panel">
            <h3>Secciones detectadas</h3>
            <ul>
              {result.sections.map((section) => (
                <li key={section.key} className={section.found ? 'found' : 'missing'}>
                  {section.found ? '✅' : '❌'} {section.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="feedback-columns">
            <div className="feedback-block">
              <h3>Lo que está funcionando</h3>
              {result.strengths.length ? (
                <ul>
                  {result.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p>Todavía no detectamos fortalezas claras en el análisis.</p>
              )}
            </div>
            <div className="feedback-block">
              <h3>Qué necesita atención</h3>
              {result.improvements.length ? (
                <ul>
                  {result.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p>No encontramos problemas relevantes. ¡Buen trabajo!</p>
              )}
            </div>
          </div>

          <button className="reset-btn" onClick={reset}>
            Analizar otro CV
          </button>
        </div>
      )}
    </div>
  )
}

export default App
