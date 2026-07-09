# ATS Check

Aplicación web (React + TypeScript + Vite) para revisar si tu CV pasa los filtros ATS antes de postularte a un trabajo.

Subís tu CV en PDF o Word (.docx) y la app analiza, **100% en el navegador** (nada se sube a ningún servidor):

- Secciones clave detectadas (contacto, resumen, experiencia, educación, habilidades)
- Cantidad de palabras y viñetas
- Uso de columnas o tablas complejas que puedan romper el parseo del ATS
- Consistencia tipográfica (PDF)
- Legibilidad estimada
- Un score general de compatibilidad ATS

## Requisitos

Node **22+** (pdfjs-dist requiere Node >= 22.13). Si usás `nvm-windows`:

```
nvm use 22.17.1
```

## Levantar el proyecto

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173` en el navegador.

## Build de producción

```bash
npm run build
npm run preview
```
