export interface ContactInfo {
  fullName: string
  title: string
  location: string
  email: string
  phone: string
  linkedin: string
}

export interface ExperienceEntry {
  role: string
  company: string
  dateRange: string
  bullets: string[]
}

export interface EducationEntry {
  degree: string
  institution: string
  dateRange: string
  detail: string
}

export interface CVData {
  contact: ContactInfo
  summary: string
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[]
  languages: string[]
  certifications: string[]
}

export const emptyCVData: CVData = {
  contact: { fullName: '', title: '', location: '', email: '', phone: '', linkedin: '' },
  summary: '',
  experience: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
}
