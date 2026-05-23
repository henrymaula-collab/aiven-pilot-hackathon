'use client'
import { useState, useRef, useEffect } from 'react'
import { Icon, icons, SERVICE_ICON, AivenCrabby, AivibeGlyph, type IconData } from './icons'

type Scene = 'marketing' | 'signup' | 'landing' | 'upload' | 'scanning' | 'questions' | 'provisioning' | 'deployed'
type ProvState = 'queued' | 'provisioning' | 'ready'

interface DetectedStack {
  framework: string | null
  language: string | null
  databases: string[]
  services: string[]
  schemaCount: number
  fileCount: number
}

interface ServiceRec {
  type: string
  label: string
  migration?: string
}

interface ProvisionedService {
  type: string
  label: string
  serviceName: string
  serviceUri: string
  success: boolean
}

interface ChatMsg {
  id: number
  role: 'agent' | 'user'
  text: string
  chips?: string[]
  chipsLocked?: boolean
}

const DEMO_DETECTED: DetectedStack = {
  framework: 'Next.js 14', language: 'TypeScript',
  databases: ['Supabase (PostgreSQL)'], services: ['Redis'],
  schemaCount: 3, fileCount: 142,
}

const DEMO_RECS: ServiceRec[] = [
  { type: 'pg', label: 'PostgreSQL', migration: 'Migrating from Supabase' },
  { type: 'valkey', label: 'Valkey', migration: 'Migrating from Redis' },
]

const CHAT_QUESTIONS = [
  { text: "Where are most of your users?", chips: ["Europe", "North America", "APAC", "Global"] },
  { text: "What stage is this at?", chips: ["Prototype", "MVP with real users", "Production business"] },
  { text: "What matters most?", chips: ["Cheapest", "Balanced", "Rock-solid reliability"] },
]

function regionToCloud(r: string) {
  if (r === 'North America') return 'aws-us-east-1'
  if (r === 'APAC') return 'google-asia-east1'
  return 'google-europe-north1'
}

function regionToDisplay(r: string) {
  if (r === 'North America') return 'us-east-1'
  if (r === 'APAC') return 'asia-east1'
  return 'eu-north-1'
}

function priorityToPlan(p: string) {
  if (p === 'Rock-solid reliability') return 'business-4'
  if (p === 'Balanced') return 'startup-4'
  return 'hobbyist'
}

function priorityToCost(p: string, count: number) {
  if (p === 'Rock-solid reliability') return `€${count * 195}/mo`
  if (p === 'Balanced') return `€${count * 85}/mo`
  return '€0/mo'
}

function buildScanRows(det: DetectedStack): string[] {
  const rows: string[] = []
  rows.push('package.json found')
  if (det.framework) rows.push(`${det.framework} detected`)
  det.databases.forEach(db => {
    const name = db.replace(' (PostgreSQL)', '')
    rows.push(`${name} detected`)
    if (db.includes('Supabase')) rows.push('PostgreSQL inferred from Supabase')
    else if (db.includes('PostgreSQL') && !db.includes('Supabase')) rows.push('PostgreSQL schema found')
  })
  det.services.forEach(svc => rows.push(`${svc} detected`))
  if (det.schemaCount > 0) rows.push(`${det.schemaCount} schema file${det.schemaCount !== 1 ? 's' : ''} found`)
  rows.push('Infrastructure plan ready')
  return rows
}

function svcIcon(type: string): IconData {
  return SERVICE_ICON[type] ?? icons.cloud
}

export default function Home() {
  const [scene, setScene] = useState<Scene>('marketing')
  const [signupEmail, setSignupEmail] = useState('')
  const [detected, setDetected] = useState<DetectedStack | null>(null)
  const [recommendations, setRecommendations] = useState<ServiceRec[]>([])
  const [scanRows, setScanRows] = useState<string[]>([])

  // Upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [urlInput, setUrlInput] = useState('')
  const [activeMethod, setActiveMethod] = useState<'zip' | 'url' | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Chat
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([])
  const [answeredCount, setAnsweredCount] = useState(0)
  const [undoAvailable, setUndoAvailable] = useState(false)
  const [stackPanel, setStackPanel] = useState<{ database?: string; region?: string; tier?: string; cost?: string }>({})
  const [answers, setAnswers] = useState({ region: '', stage: '', priority: '' })
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const msgIdRef = useRef(0)
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // Provisioning
  const [deployed, setDeployed] = useState<ProvisionedService[] | null>(null)
  const [provStates, setProvStates] = useState<Record<string, ProvState>>({})

  // Migration
  const [migrationUrls, setMigrationUrls] = useState<Record<string, string>>({})
  const [migrationStatus, setMigrationStatus] = useState<Record<string, 'idle' | 'running' | 'done' | 'error'>>({})
  const [migrationErrors, setMigrationErrors] = useState<Record<string, string>>({})

  const [copied, setCopied] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Demo navigation — lets reviewers jump between scenes without running API calls.
  const [demoOpen, setDemoOpen] = useState(false)

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMsgs, undoAvailable])

  function nextId() { return ++msgIdRef.current }

  function reset() {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current)
    setScene('marketing')
    setSignupEmail('')
    setDetected(null); setRecommendations([]); setScanRows([])
    setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
    setChatMsgs([]); setAnsweredCount(0); setUndoAvailable(false)
    setStackPanel({}); setAnswers({ region: '', stage: '', priority: '' })
    setDeployed(null); setProvStates({})
    setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * Demo navigation — seeds each scene with realistic state so reviewers can
   * inspect every step without running real API calls or supplying secrets.
   * Logic for the live flow is untouched; this is additive only.
   * ───────────────────────────────────────────────────────────────────────── */
  function jumpToDemo(target: Scene) {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current)
    setDemoOpen(false)
    msgIdRef.current = 0

    // Common demo state seed
    const det = DEMO_DETECTED
    const recs = DEMO_RECS

    if (target === 'marketing') {
      reset()
      return
    }

    if (target === 'signup') {
      reset()
      setScene('signup')
      return
    }

    if (target === 'landing') {
      setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
      setChatMsgs([]); setAnsweredCount(0); setUndoAvailable(false)
      setStackPanel({}); setAnswers({ region: '', stage: '', priority: '' })
      setDeployed(null); setProvStates({})
      setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
      setDetected(null); setRecommendations([]); setScanRows([])
      setScene('landing')
      return
    }

    if (target === 'upload') {
      reset()
      setScene('upload')
      setActiveMethod('zip')
      setUrlInput('github.com/aiven/demo-app')
      return
    }

    if (target === 'scanning') {
      setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
      setChatMsgs([]); setAnsweredCount(0); setUndoAvailable(false)
      setStackPanel({}); setAnswers({ region: '', stage: '', priority: '' })
      setDeployed(null); setProvStates({})
      setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
      setDetected(det)
      setRecommendations(recs)
      setScanRows([
        'Reading project structure...',
        'Analyzing dependencies...',
        ...buildScanRows(det),
      ])
      setScene('scanning')
      return
    }

    if (target === 'questions') {
      setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
      setUndoAvailable(false)
      setDeployed(null); setProvStates({})
      setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
      setDetected(det)
      setRecommendations(recs)
      setScanRows(['package.json found', ...buildScanRows(det)])
      // Seed the chat with the opening exchange already played out
      let id = 0
      const seedMsgs: ChatMsg[] = [
        { id: ++id, role: 'agent', text: 'I found a Next.js 14, Supabase, Redis project. Three quick questions and I\'ll build your backend.' },
        { id: ++id, role: 'agent', text: CHAT_QUESTIONS[0].text, chips: CHAT_QUESTIONS[0].chips, chipsLocked: true },
        { id: ++id, role: 'user', text: 'Europe' },
        { id: ++id, role: 'agent', text: CHAT_QUESTIONS[1].text, chips: CHAT_QUESTIONS[1].chips },
      ]
      msgIdRef.current = id
      setChatMsgs(seedMsgs)
      setAnsweredCount(1)
      setAnswers({ region: 'Europe', stage: '', priority: '' })
      setStackPanel({ database: 'PostgreSQL', region: regionToDisplay('Europe') })
      setScene('questions')
      return
    }

    if (target === 'provisioning') {
      setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
      setChatMsgs([]); setAnsweredCount(3); setUndoAvailable(false)
      setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
      setDetected(det)
      setRecommendations(recs)
      setAnswers({ region: 'Europe', stage: 'MVP with real users', priority: 'Balanced' })
      setStackPanel({
        database: 'PostgreSQL',
        region: regionToDisplay('Europe'),
        tier: 'MVP with real users',
        cost: priorityToCost('Balanced', recs.length),
      })
      // Mid-provisioning snapshot: first ready, second still spinning
      setProvStates({ pg: 'ready', valkey: 'provisioning' })
      setDeployed(null)
      setScene('provisioning')
      return
    }

    if (target === 'deployed') {
      setSelectedFile(null); setUrlInput(''); setActiveMethod(null); setIsDragging(false)
      setChatMsgs([]); setAnsweredCount(3); setUndoAvailable(false)
      setMigrationUrls({}); setMigrationStatus({}); setMigrationErrors({})
      setDetected(det)
      setRecommendations(recs)
      setAnswers({ region: 'Europe', stage: 'MVP with real users', priority: 'Balanced' })
      setStackPanel({
        database: 'PostgreSQL',
        region: regionToDisplay('Europe'),
        tier: 'MVP with real users',
        cost: priorityToCost('Balanced', recs.length),
      })
      setProvStates({ pg: 'ready', valkey: 'ready' })
      setDeployed([
        {
          type: 'pg',
          label: 'PostgreSQL',
          serviceName: 'pg-demo-aivibe',
          serviceUri: 'postgresql://avnadmin:demo-pwd@pg-demo-aivibe.aivencloud.com:13456/defaultdb?sslmode=require',
          success: true,
        },
        {
          type: 'valkey',
          label: 'Valkey',
          serviceName: 'valkey-demo-aivibe',
          serviceUri: 'rediss://default:demo-pwd@valkey-demo-aivibe.aivencloud.com:13456',
          success: true,
        },
      ])
      setScene('deployed')
      return
    }
  }

  const DEMO_SCENES: { key: Scene; label: string }[] = [
    { key: 'marketing',    label: '1 · aiven.io' },
    { key: 'signup',       label: '2 · Sign up' },
    { key: 'landing',      label: '3 · Console — AiVibe' },
    { key: 'upload',       label: '4 · Upload' },
    { key: 'scanning',     label: '5 · Scanning' },
    { key: 'questions',    label: '6 · Questions' },
    { key: 'provisioning', label: '7 · Provisioning' },
    { key: 'deployed',     label: '8 · Deployed' },
  ]

  async function startScan(file: File | null) {
    setScene('scanning')
    setScanRows([])

    const warmUp = ['Reading project structure...', 'Analyzing dependencies...']
    warmUp.forEach((row, i) => {
      setTimeout(() => setScanRows(prev => [...prev, row]), i * 500 + 100)
    })

    let det = DEMO_DETECTED
    let recs = DEMO_RECS

    if (file) {
      const formData = new FormData()
      formData.append('file', file)
      try {
        const res = await fetch('/api/scan', { method: 'POST', body: formData })
        if (res.ok) {
          const data = await res.json()
          if (data.detected) { det = data.detected; recs = data.recommendations }
        }
      } catch {}
    }

    setDetected(det)
    setRecommendations(recs)

    const detRows = buildScanRows(det)
    const warmUpDone = warmUp.length * 500 + 400
    detRows.forEach((row, i) => {
      setTimeout(() => setScanRows(prev => [...prev, row]), warmUpDone + i * 500)
    })

    const totalDelay = Math.max(warmUpDone + detRows.length * 500 + 700, 6000)
    setTimeout(() => {
      setScene('questions')
      startChat(det, recs)
    }, totalDelay)
  }

  function startChat(det: DetectedStack, recs: ServiceRec[]) {
    msgIdRef.current = 0
    setChatMsgs([])
    setAnsweredCount(0)
    setUndoAvailable(false)
    setStackPanel({ database: 'PostgreSQL' })
    setAnswers({ region: '', stage: '', priority: '' })
    setRecommendations(recs)

    const techParts: string[] = []
    if (det.framework) techParts.push(det.framework)
    det.databases.slice(0, 1).forEach(d => techParts.push(d.replace(' (PostgreSQL)', '')))
    det.services.slice(0, 1).forEach(s => techParts.push(s))

    const opener = `I found a ${techParts.join(', ')} project. Three quick questions and I'll build your backend.`

    setTimeout(() => setChatMsgs([{ id: nextId(), role: 'agent', text: opener }]), 500)
    setTimeout(() => {
      setChatMsgs(prev => [...prev, {
        id: nextId(), role: 'agent',
        text: CHAT_QUESTIONS[0].text,
        chips: CHAT_QUESTIONS[0].chips,
      }])
    }, 1500)
  }

  function handleChip(chip: string, msgId: number, qIndex: number) {
    setChatMsgs(prev =>
      prev.map(m => m.id === msgId ? { ...m, chipsLocked: true } : m)
         .concat({ id: nextId(), role: 'user', text: chip })
    )

    const keys = ['region', 'stage', 'priority'] as const
    setAnswers(a => ({ ...a, [keys[qIndex]]: chip }))
    setAnsweredCount(qIndex + 1)

    const count = recommendations.length || DEMO_RECS.length
    if (qIndex === 0) setStackPanel(p => ({ ...p, region: regionToDisplay(chip) }))
    if (qIndex === 1) setStackPanel(p => ({ ...p, tier: chip }))
    if (qIndex === 2) setStackPanel(p => ({ ...p, cost: priorityToCost(chip, count) }))

    setUndoAvailable(true)

    const timer = setTimeout(() => {
      setUndoAvailable(false)
      if (qIndex < 2) {
        setChatMsgs(prev => [...prev, {
          id: nextId(), role: 'agent',
          text: CHAT_QUESTIONS[qIndex + 1].text,
          chips: CHAT_QUESTIONS[qIndex + 1].chips,
        }])
      } else {
        setChatMsgs(prev => [...prev, { id: nextId(), role: 'agent', text: "Got it. Building your stack now." }])
        setTimeout(deploy, 1500)
      }
    }, 800)

    undoTimerRef.current = timer
  }

  function handleUndo() {
    if (!undoAvailable) return
    if (undoTimerRef.current) { clearTimeout(undoTimerRef.current); undoTimerRef.current = null }

    setChatMsgs(prev => {
      const msgs = [...prev]
      msgs.pop()
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].chips) { msgs[i] = { ...msgs[i], chipsLocked: false }; break }
      }
      return msgs
    })

    const keys = ['region', 'stage', 'priority'] as const
    setAnswers(a => ({ ...a, [keys[answeredCount - 1]]: '' }))
    if (answeredCount === 1) setStackPanel(p => { const n = { ...p }; delete n.region; return n })
    if (answeredCount === 2) setStackPanel(p => { const n = { ...p }; delete n.tier; return n })
    if (answeredCount === 3) setStackPanel(p => { const n = { ...p }; delete n.cost; return n })
    setAnsweredCount(c => c - 1)
    setUndoAvailable(false)
  }

  async function deploy() {
    const services = recommendations.length > 0 ? recommendations : DEMO_RECS
    const cloud = regionToCloud(answers.region)
    const plan = priorityToPlan(answers.priority)

    setScene('provisioning')

    const init: Record<string, ProvState> = {}
    services.forEach(s => { init[s.type] = 'queued' })
    setProvStates(init)

    services.forEach((s, i) => {
      setTimeout(() => setProvStates(prev => ({ ...prev, [s.type]: 'provisioning' })), i * 800 + 500)
    })

    const provStart = Date.now()
    try {
      const res = await fetch('/api/provision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services, cloud, plan }),
      })
      const data = await res.json()
      setDeployed(data.services)
    } catch {
      setDeployed([])
    }

    const elapsed = Date.now() - provStart
    const wait = Math.max(0, services.length * 800 + 1200 - elapsed)

    setTimeout(() => {
      services.forEach((s, i) => {
        setTimeout(() => setProvStates(prev => ({ ...prev, [s.type]: 'ready' })), i * 500)
      })
      setTimeout(() => {
        setScene('deployed')
        window.open('https://console.aiven.io', '_blank')
      }, services.length * 500 + 600)
    }, wait)
  }

  async function startMigration(svc: ProvisionedService) {
    const sourceUrl = migrationUrls[svc.serviceName]
    if (!sourceUrl) return
    setMigrationStatus(prev => ({ ...prev, [svc.serviceName]: 'running' }))
    try {
      const res = await fetch('/api/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceName: svc.serviceName, serviceType: svc.type, sourceUrl }),
      })
      const data = await res.json()
      if (data.success) {
        setMigrationStatus(prev => ({ ...prev, [svc.serviceName]: 'done' }))
      } else {
        setMigrationStatus(prev => ({ ...prev, [svc.serviceName]: 'error' }))
        setMigrationErrors(prev => ({ ...prev, [svc.serviceName]: data.error }))
      }
    } catch {
      setMigrationStatus(prev => ({ ...prev, [svc.serviceName]: 'error' }))
      setMigrationErrors(prev => ({ ...prev, [svc.serviceName]: 'Network error — try again' }))
    }
  }

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * Console header — pixel-mirror of console.aiven.io top bar:
   *   left:  Crabby + Home | Projects ▾ | Tools ▾ | Billing | Admin
   *   right: My Organization + office icon + ▾ | help | profile | DEMO
   * The DEMO pill is the only addition (review-only; clearly marked).
   * ───────────────────────────────────────────────────────────────────────── */
  const HEADER_NAV: { label: string; hasMenu?: boolean; active?: boolean }[] = [
    { label: 'Home' },
    { label: 'Projects', hasMenu: true, active: true },
    { label: 'Tools', hasMenu: true },
    { label: 'Billing' },
    { label: 'Admin' },
  ]

  const header = (
    <header className="border-b border-[#2a2d36] bg-[#05080f] flex-shrink-0">
      <div className="pl-3 pr-6 h-14 flex items-center justify-between gap-6">
        <div className="flex items-center gap-1">
          <span className="w-14 h-14 grid place-items-center text-white">
            <AivenCrabby size={32} />
          </span>
          <nav className="flex items-center gap-0.5 ml-2">
            {HEADER_NAV.map(item => (
              <button
                key={item.label}
                className={`inline-flex items-center gap-1.5 text-[14px] h-9 px-3 rounded-md transition-colors ${
                  item.active
                    ? 'bg-[#1c1f26] text-white'
                    : 'text-[#b4b4bb] hover:text-white hover:bg-[#16181d]'
                }`}
              >
                {item.label}
                {item.hasMenu && <Icon icon={icons.chevronDown} size={12} />}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1">
          <button className="inline-flex items-center gap-2 text-[14px] text-white hover:bg-[#16181d] transition-colors h-9 px-3 rounded-md whitespace-nowrap">
            <span>My Organization</span>
            <Icon icon={icons.office} size={16} className="text-[#9696a0]" />
            <Icon icon={icons.chevronDown} size={12} className="text-[#9696a0]" />
          </button>
          <span className="w-px h-6 bg-[#2a2d36] mx-1.5" aria-hidden="true" />
          <button
            aria-label="Help"
            className="w-9 h-9 grid place-items-center rounded-md text-[#b4b4bb] hover:text-white hover:bg-[#16181d] transition-colors"
          >
            <Icon icon={icons.help} size={20} />
          </button>
          <button
            aria-label="Account"
            className="w-9 h-9 grid place-items-center rounded-md text-[#b4b4bb] hover:text-white hover:bg-[#16181d] transition-colors"
          >
            <Icon icon={icons.person} size={20} />
          </button>
          <div className="relative ml-2">
            <button
              onClick={() => setDemoOpen(o => !o)}
              aria-haspopup="menu"
              aria-expanded={demoOpen}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2ed0cd] border border-[#2ed0cd]/30 hover:border-[#2ed0cd]/60 hover:bg-[#2ed0cd]/[0.08] transition-colors px-3 h-9 rounded-full uppercase tracking-wider"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#2ed0cd] animate-pulse" />
              Demo
              <Icon icon={icons.chevronDown} size={12} />
            </button>
            {demoOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setDemoOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 bg-[#16181d] border border-[#2a2d36] rounded-xl shadow-[0_8px_16px_rgba(0,0,0,0.36),0_4px_8px_rgba(0,0,0,0.24)] p-1.5 z-20"
                >
                  <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#5a5b6a] font-medium">
                    Jump to scene
                  </div>
                  {DEMO_SCENES.map(s => {
                    const active = s.key === scene
                    return (
                      <button
                        key={s.key}
                        onClick={() => jumpToDemo(s.key)}
                        role="menuitem"
                        className={`w-full flex items-center justify-between text-left text-[13px] px-3 h-9 rounded-lg transition-colors ${
                          active
                            ? 'bg-[#2ed0cd]/[0.08] text-[#2ed0cd]'
                            : 'text-[#b4b4bb] hover:bg-[#1c1f26] hover:text-white'
                        }`}
                      >
                        <span>{s.label}</span>
                        {active && <Icon icon={icons.tick} size={12} />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )

  /* ─────────────────────────────────────────────────────────────────────────
   * Console sidebar — vertical icon column matching console.aiven.io.
   * Functional only for AiVibe (item #3, teal active); other items are
   * cosmetic to make the embed feel native. Bottom row: settings + collapse.
   * ───────────────────────────────────────────────────────────────────────── */
  type SidebarItem = { icon?: IconData; glyph?: 'aivibe'; label: string; active?: boolean }
  const SIDEBAR_TOP: SidebarItem[] = [
    { icon: icons.folderClose, label: 'Projects' },
    { icon: icons.badge,       label: 'Services' },
    { glyph: 'aivibe',         label: 'AiVibe',   active: true },
    { icon: icons.codeBlock,   label: 'Integrations' },
    { icon: icons.cloud,       label: 'Clouds' },
    { icon: icons.list,        label: 'Logs' },
    { icon: icons.people,      label: 'Members' },
    { icon: icons.flash,       label: 'Events' },
  ]

  const sidebar = (
    <aside className="w-14 flex-shrink-0 bg-[#05080f] border-r border-[#2a2d36] flex flex-col items-center py-3">
      <div className="flex flex-col gap-1">
        {SIDEBAR_TOP.map(item => (
          <button
            key={item.label}
            aria-label={item.label}
            title={item.label}
            className={`relative w-10 h-10 grid place-items-center rounded-lg transition-colors ${
              item.active
                ? 'bg-[#2ed0cd]/[0.10] text-[#2ed0cd]'
                : 'text-[#9696a0] hover:text-white hover:bg-[#16181d]'
            }`}
          >
            {item.active && (
              <span
                aria-hidden="true"
                className="absolute -left-3 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r bg-[#2ed0cd]"
              />
            )}
            {item.glyph === 'aivibe'
              ? <AivibeGlyph size={20} />
              : <Icon icon={item.icon!} size={20} />}
          </button>
        ))}
      </div>
      <div className="mt-4 mb-1 w-8 h-px bg-[#2a2d36]" />
      <button
        aria-label="Settings"
        title="Settings"
        className="w-10 h-10 grid place-items-center rounded-lg text-[#9696a0] hover:text-white hover:bg-[#16181d] transition-colors"
      >
        <Icon icon={icons.cog} size={20} />
      </button>
      <div className="flex-1" />
      <button
        aria-label="Collapse sidebar"
        title="Collapse sidebar"
        className="w-10 h-10 grid place-items-center rounded-lg text-[#9696a0] hover:text-white hover:bg-[#16181d] transition-colors"
      >
        <Icon icon={icons.chevronLeft} size={18} />
      </button>
    </aside>
  )

  /* Breadcrumb sits at the top of the content column on every scene. */
  const breadcrumb = (
    <div className="px-8 pt-6 pb-2 text-[14px] flex items-center gap-2 flex-shrink-0">
      <button className="text-[#2ed0cd] hover:underline">My Organization</button>
      <span className="text-[#5a5b6a]">/</span>
      <button className="text-[#2ed0cd] hover:underline">duudin14-97de</button>
      <span className="text-[#5a5b6a]">/</span>
      <span className="text-white">AiVibe</span>
    </div>
  )

  const shellClass = "min-h-screen bg-[#05080f] text-white flex flex-col font-sans"

  /* Floating demo menu — drops onto marketing/signup scenes (which don't use
   * the console header). Same dropdown content as the in-header one. */
  const floatingDemoMenu = (
    <div className="fixed top-4 right-4 z-50">
      <div className="relative">
        <button
          onClick={() => setDemoOpen(o => !o)}
          aria-haspopup="menu"
          aria-expanded={demoOpen}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2ed0cd] bg-[#05080f]/90 backdrop-blur border border-[#2ed0cd]/50 hover:border-[#2ed0cd] hover:bg-[#2ed0cd]/[0.10] transition-colors px-3 h-9 rounded-full uppercase tracking-wider shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#2ed0cd] animate-pulse" />
          Demo
          <Icon icon={icons.chevronDown} size={12} />
        </button>
        {demoOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setDemoOpen(false)} aria-hidden="true" />
            <div role="menu" className="absolute right-0 mt-2 w-56 bg-[#16181d] border border-[#2a2d36] rounded-xl shadow-[0_8px_16px_rgba(0,0,0,0.36),0_4px_8px_rgba(0,0,0,0.24)] p-1.5 z-20">
              <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#5a5b6a] font-medium">
                Jump to scene
              </div>
              {DEMO_SCENES.map(s => {
                const active = s.key === scene
                return (
                  <button
                    key={s.key}
                    onClick={() => jumpToDemo(s.key)}
                    role="menuitem"
                    className={`w-full flex items-center justify-between text-left text-[13px] px-3 h-9 rounded-lg transition-colors ${
                      active
                        ? 'bg-[#2ed0cd]/[0.08] text-[#2ed0cd]'
                        : 'text-[#b4b4bb] hover:bg-[#1c1f26] hover:text-white'
                    }`}
                  >
                    <span>{s.label}</span>
                    {active && <Icon icon={icons.tick} size={12} />}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )

  function shell(content: React.ReactNode) {
    return (
      <div className={shellClass}>
        {header}
        <div className="flex-1 flex min-h-0">
          {sidebar}
          <main className="flex-1 min-w-0 flex flex-col overflow-auto">
            {breadcrumb}
            {content}
          </main>
        </div>
      </div>
    )
  }

  // ── MARKETING (aiven.io home replica) ────────────────────────────────────────
  if (scene === 'marketing') {
    const NAV = ['Products', 'Solutions', 'Developers', 'Pricing', 'Blog']
    const LOGO_STRIP = [
      'Priceline', 'Decathlon', 'Wolt', 'Sophos', 'WalkMe',
      'Kroo Bank', 'Fiverr', 'La Redoute', 'StockX', 'Dojo', 'Claroty',
    ]
    return (
      <div className="min-h-screen bg-[#05080f] text-white font-sans">
        {floatingDemoMenu}

        {/* Developer tier banner */}
        <div className="border-b border-white/10">
          <div className="max-w-[1400px] mx-auto px-8 h-12 flex items-center gap-3 text-[14px]">
            <span className="text-[#5ffa74] font-medium tracking-wider">DEVELOPER TIER</span>
            <span className="text-white/90">
              Aiven for PostgreSQL &amp; MySQL $5/mo: 99.99% availability, no surprises, no hidden fees.
            </span>
            <a href="#" className="inline-flex items-center gap-1 text-[#5ffa74] hover:underline ml-auto">
              <Icon icon={icons.arrowRight} size={14} />
              <span>Learn more</span>
            </a>
            <button aria-label="Close banner" className="ml-2 text-white/60 hover:text-white">
              <Icon icon={icons.cross} size={14} />
            </button>
          </div>
        </div>

        {/* Top nav */}
        <header className="border-b border-white/5">
          <div className="max-w-[1400px] mx-auto px-8 h-20 flex items-center justify-between gap-8">
            <div className="flex items-center gap-12">
              <a href="#" aria-label="Aiven" className="inline-flex">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/aiven-logo-white.svg" alt="Aiven" className="h-9 w-auto" />
              </a>
              <nav className="hidden lg:flex items-center gap-1">
                {NAV.map(label => {
                  const hasMenu = ['Products', 'Solutions', 'Developers'].includes(label)
                  return (
                    <button key={label} className="inline-flex items-center gap-1 text-[15px] text-white/90 hover:text-white transition-colors px-4 h-9 rounded-md">
                      {label}
                      {hasMenu && <Icon icon={icons.chevronDown} size={12} />}
                    </button>
                  )
                })}
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <button aria-label="Account" className="w-9 h-9 grid place-items-center text-white/80 hover:text-white">
                <Icon icon={icons.person} size={20} />
              </button>
              <button aria-label="Search" className="w-9 h-9 grid place-items-center text-white/80 hover:text-white">
                <Icon icon={icons.search} size={18} />
              </button>
              <button className="hidden sm:inline-flex items-center text-[15px] text-white border border-white hover:bg-white hover:text-[#05080f] transition-colors h-11 px-5 rounded-full font-medium">
                Book a demo
              </button>
              <button
                onClick={() => setScene('signup')}
                className="inline-flex items-center text-[15px] bg-white hover:bg-[#ededf0] text-[#05080f] h-11 px-5 rounded-full font-medium transition-colors"
              >
                Get building
              </button>
            </div>
          </div>
        </header>

        {/* Hero */}
        <section className="max-w-[1400px] mx-auto px-8 pt-16 pb-12 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <h1
              className="text-white font-extrabold uppercase tracking-[-0.02em] leading-[0.95] text-[64px] md:text-[88px]"
              style={{ fontFamily: 'var(--font-funnel-display), Inter, ui-sans-serif, system-ui, sans-serif' }}
            >
              <span
                style={{
                  backgroundImage: 'linear-gradient(to top, #6f64ff 75%, transparent 75%)',
                  backgroundSize: '100% 85%',
                  backgroundRepeat: 'no-repeat',
                  paddingInline: '0.05em',
                }}
              >
                Open source
              </span>{' '}
              data infra-structure, made simple.
            </h1>
            <p className="mt-8 text-[18px] leading-relaxed text-white/80 max-w-xl">
              Get production-ready Kafka, PostgreSQL, ClickHouse, OpenSearch, and more — on any cloud, in minutes, with no infra ops required — all backed by Aiven&apos;s 99.99% SLA.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button className="inline-flex items-center text-[16px] text-white border border-white hover:bg-white hover:text-[#05080f] transition-colors h-12 px-7 rounded-full font-medium">
                Book a demo
              </button>
              <button
                onClick={() => setScene('signup')}
                className="inline-flex items-center text-[16px] bg-[#5ffa74] hover:bg-[#8dff9c] text-[#05080f] h-12 px-7 rounded-full font-medium transition-colors"
              >
                Get building
              </button>
            </div>
          </div>
          <div className="hidden lg:flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aiven-hero.svg" alt="" aria-hidden="true" className="w-full max-w-[680px] h-auto" />
          </div>
        </section>

        {/* Logo strip */}
        <section className="border-t border-white/5 py-10">
          <div className="max-w-[1400px] mx-auto px-8 overflow-hidden">
            <div className="flex flex-wrap items-center justify-around gap-x-12 gap-y-6 opacity-70">
              {LOGO_STRIP.map(name => (
                <span key={name} className="text-white/60 font-semibold tracking-tight text-[18px] uppercase">
                  {name}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    )
  }

  // ── SIGNUP (console.aiven.io/signup replica) ─────────────────────────────────
  if (scene === 'signup') {
    const proceed = () => setScene('landing')
    return (
      <div className="min-h-screen bg-white text-[#2d2e30] font-sans">
        {floatingDemoMenu}

        {/* Crab mark top-left */}
        <header className="px-8 py-6">
          <span className="inline-block text-[#05080f]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aiven-crab-mark.svg" alt="Aiven" className="w-12 h-auto" />
          </span>
        </header>

        <main className="max-w-[1280px] mx-auto px-8 pt-8 pb-16 grid lg:grid-cols-2 gap-16">
          {/* Left: info column */}
          <div className="space-y-10 pt-12">
            <div className="space-y-6">
              <h2 className="text-[28px] font-semibold leading-tight tracking-tight">
                Explore Aiven&apos;s data and AI platform
              </h2>
              <p className="text-[16px] text-[#2d2e30]/80 leading-relaxed max-w-md">
                Setup popular open source technologies like Apache Kafka®, PostgreSQL®, OpenSearch®, ClickHouse® and more in minutes.
              </p>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold mb-5">No credit card required.</h3>
              <ul className="space-y-3 text-[15px]">
                {[
                  'Easy setup via web interface, CLI or Terraform',
                  'Integrates with your existing tech stack',
                  'Transparent and predictable pricing',
                  '24/7 technical support',
                ].map(item => (
                  <li key={item} className="flex items-center gap-3">
                    <span className="text-[#00807c] flex-shrink-0">
                      <Icon icon={icons.tick} size={18} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[16px] font-semibold mb-5">
                Available across all major cloud providers, including:
              </h3>
              <div className="flex items-center gap-10 flex-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/cloud-aws.svg" alt="AWS" className="h-10 w-auto" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/cloud-azure.svg" alt="Microsoft Azure" className="h-10 w-auto" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/cloud-google.svg" alt="Google Cloud" className="h-10 w-auto" />
              </div>
            </div>
          </div>

          {/* Right: signup card */}
          <div>
            <div className="border border-[#e5e7eb] rounded-xl p-8 space-y-5 max-w-md">
              <h1 className="text-[22px] font-semibold leading-snug">
                Create your free Aiven account and get $300 in free credits
              </h1>

              <div className="text-[14px] text-[#2d2e30]/80">
                Already have an account?{' '}
                <a href="#" className="text-[#00807c] hover:underline font-medium">Log in</a>
              </div>

              <button
                onClick={proceed}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#1f2021] hover:bg-[#2d2e30] text-white text-[14px] font-medium h-9 rounded-full transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
                </svg>
                Sign up with GitHub
              </button>

              <button
                onClick={proceed}
                className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-[#f5f7f7] text-[#00807c] text-[14px] font-medium h-9 rounded-full border border-[#00807c] transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                  <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.61z"/>
                  <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.92-2.27c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18z"/>
                  <path fill="#FBBC05" d="M3.97 10.7a5.41 5.41 0 0 1 0-3.4V4.97H.96a9 9 0 0 0 0 8.06l3.01-2.33z"/>
                  <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.34l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.97l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>
                </svg>
                Sign up with Google
              </button>

              <button
                onClick={proceed}
                className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-[#f5f7f7] text-[#00807c] text-[14px] font-medium h-9 rounded-full border border-[#00807c] transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <rect x="0" y="0" width="7" height="7" fill="#F25022"/>
                  <rect x="9" y="0" width="7" height="7" fill="#7FBA00"/>
                  <rect x="0" y="9" width="7" height="7" fill="#00A4EF"/>
                  <rect x="9" y="9" width="7" height="7" fill="#FFB900"/>
                </svg>
                Sign up with Microsoft
              </button>

              <form
                onSubmit={(e) => { e.preventDefault(); proceed() }}
                className="space-y-3"
              >
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-[#f5f7f7] text-[#00807c] text-[14px] font-medium h-9 rounded-full border border-[#00807c] transition-colors"
                >
                  <span aria-hidden="true">✉</span>
                  Continue with email
                </button>
                <label className="block">
                  <span className="sr-only">Email</span>
                  <input
                    type="email"
                    value={signupEmail}
                    onChange={e => setSignupEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full bg-white border border-[#d1d5db] focus:border-[#00807c] focus:ring-2 focus:ring-[#00807c]/20 rounded-md px-3 h-10 text-[14px] outline-none transition-colors"
                  />
                </label>
              </form>

              <div className="text-[14px]">
                Have a promo code?{' '}
                <button className="text-[#00807c] hover:underline font-medium inline-flex items-center gap-1">
                  Redeem here
                  <Icon icon={icons.chevronDown} size={12} />
                </button>
              </div>

              <p className="text-[12px] text-[#2d2e30]/70 leading-relaxed pt-2">
                By signing up you are agreeing to the Aiven{' '}
                <a href="#" className="text-[#00807c] hover:underline">Terms of Service</a> and{' '}
                <a href="#" className="text-[#00807c] hover:underline">Privacy Policy</a>
              </p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // ── LANDING ──────────────────────────────────────────────────────────────────
  if (scene === 'landing') return shell(
    <>
      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="max-w-xl w-full text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-3 h-7 rounded-full border border-[#2a2d36] bg-[#16181d] text-[12px] text-[#b4b4bb]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2ed0cd] animate-pulse" />
            Powered by Aiven
          </div>
          <h1 className="text-[56px] leading-[1.08] font-bold tracking-tight">
            From your repo to a<br />
            <span className="text-[#2ed0cd]">production backend</span><br />
            in 90 seconds.
          </h1>
          <p className="text-[#b4b4bb] text-[17px] leading-relaxed max-w-md mx-auto">
            Connect your project. We&apos;ll provision the right Aiven services for it.
          </p>
          <div className="space-y-4 pt-2">
            <button
              onClick={() => setScene('upload')}
              className="inline-flex items-center gap-2 bg-white hover:bg-[#ededf0] text-[#05080f] font-medium px-7 h-12 rounded-full text-[15px] transition-colors shadow-[0_4px_8px_rgba(0,0,0,0.32),0_2px_4px_rgba(0,0,0,0.24)]"
            >
              Start
              <Icon icon={icons.arrowRight} size={16} />
            </button>
            <div className="text-[#787885] text-[13px]">We never read your secrets.</div>
          </div>
        </div>
      </div>
    </>
  )

  // ── UPLOAD ───────────────────────────────────────────────────────────────────
  if (scene === 'upload') {
    const canContinue = activeMethod !== null
    return shell(
      <>
        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-lg w-full">
            <div className="mb-6">
              <div className="text-[12px] text-[#2ed0cd] mb-2">Step 1 of 3</div>
              <h2 className="text-[28px] font-bold leading-tight tracking-tight">Connect your project</h2>
              <p className="text-[#9696a0] text-[14px] mt-1">Choose one method to continue.</p>
            </div>

            <div className="bg-[#16181d] border border-[#2a2d36] rounded-xl p-5 space-y-4">
              <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => {
                  e.preventDefault(); setIsDragging(false)
                  const file = e.dataTransfer.files[0]
                  if (file) { setSelectedFile(file); setActiveMethod('zip'); setUrlInput('') }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all select-none ${
                  activeMethod === 'zip' ? 'border-[#2ed0cd] bg-[#2ed0cd]/[0.06]'
                  : isDragging ? 'border-[#7ce4d2] bg-[#2ed0cd]/[0.04]'
                  : 'border-[#3a3d48] hover:border-[#4a4b57] bg-[#05080f]'
                }`}
              >
                <div className="flex justify-center mb-3">
                  <div className={`w-12 h-12 rounded-full grid place-items-center ${
                    activeMethod === 'zip' ? 'bg-[#2ed0cd]/10 text-[#2ed0cd]' : 'bg-[#1c1f26] text-[#9696a0]'
                  }`}>
                    <Icon icon={icons.cloudUpload} size={22} />
                  </div>
                </div>
                {activeMethod === 'zip' && selectedFile ? (
                  <div className="text-[14px]">
                    <span className="text-[#2ed0cd] font-medium">{selectedFile.name}</span>
                    <span className="text-[#5a5b6a]"> selected</span>
                  </div>
                ) : (
                  <>
                    <div className="font-semibold text-[15px] text-white">{isDragging ? 'Drop it' : 'Upload ZIP'}</div>
                    <div className="text-[#787885] text-[13px] mt-1">Drag &amp; drop or click to browse</div>
                  </>
                )}
              </div>
              <input ref={fileInputRef} type="file" accept=".zip" className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) { setSelectedFile(f); setActiveMethod('zip'); setUrlInput('') }
                }}
              />

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#2a2d36]" />
                <span className="text-[#5a5b6a] text-[11px] uppercase tracking-wider">or</span>
                <div className="flex-1 h-px bg-[#2a2d36]" />
              </div>

              <button
                disabled={activeMethod === 'zip'}
                className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 h-11 text-[14px] transition-colors border ${
                  activeMethod === 'zip'
                    ? 'border-[#2a2d36] text-[#4a4b57] cursor-not-allowed'
                    : 'border-[#3a3d48] hover:border-[#4a4b57] text-[#b4b4bb] hover:text-white bg-[#05080f] hover:bg-[#16181d]'
                }`}
              >
                <Icon icon={icons.gitRepo} size={16} />
                Connect GitHub
                <span className="text-[10px] uppercase tracking-wider text-[#5a5b6a] ml-1">coming soon</span>
              </button>

              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5a5b6a] pointer-events-none">
                  <Icon icon={icons.link} size={16} />
                </div>
                <input
                  value={urlInput}
                  onChange={e => {
                    setUrlInput(e.target.value)
                    if (e.target.value.trim()) { setActiveMethod('url'); setSelectedFile(null) }
                    else if (activeMethod === 'url') setActiveMethod(null)
                  }}
                  disabled={activeMethod === 'zip'}
                  placeholder="Paste a deployment URL (Vercel, Netlify, …)"
                  className={`w-full pl-9 pr-4 h-11 text-[13px] rounded-lg outline-none transition-colors placeholder:text-[#5a5b6a] border ${
                    activeMethod === 'zip' ? 'border-[#2a2d36] bg-[#05080f] text-[#4a4b57] cursor-not-allowed'
                    : activeMethod === 'url' ? 'border-[#2ed0cd] bg-[#05080f] text-white'
                    : 'border-[#3a3d48] focus:border-[#5a5b6a] bg-[#05080f] text-white'
                  }`}
                />
              </div>
            </div>

            <p className="text-[#5a5b6a] text-[12px] text-center mt-4 flex items-center justify-center gap-1.5">
              <Icon icon={icons.infoSign} size={12} />
              We ignore .env files and any detected secrets.
            </p>

            <button
              onClick={canContinue ? () => startScan(selectedFile) : undefined}
              disabled={!canContinue}
              className={`mt-6 w-full inline-flex items-center justify-center gap-2 h-12 rounded-full font-medium text-[15px] transition-all ${
                canContinue
                  ? 'bg-white hover:bg-[#ededf0] text-[#05080f]'
                  : 'bg-[#1c1f26] text-[#4a4b57] cursor-not-allowed'
              }`}
            >
              Continue
              <Icon icon={icons.arrowRight} size={16} />
            </button>
          </div>
        </div>
      </>
    )
  }

  // ── SCANNING ─────────────────────────────────────────────────────────────────
  if (scene === 'scanning') return shell(
    <>
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 mb-3 px-2.5 h-6 rounded-full bg-[#2ed0cd]/10 border border-[#2ed0cd]/30">
              <Icon icon={icons.refresh} size={11} className="text-[#2ed0cd] animate-spin" />
              <span className="text-[#2ed0cd] text-[11px] font-medium uppercase tracking-wider">Scanning</span>
            </div>
            <h2 className="text-[28px] font-bold leading-tight tracking-tight">Analyzing your project</h2>
          </div>
          <div className="bg-[#16181d] border border-[#2a2d36] rounded-xl p-5 space-y-2.5 font-mono text-[13px] min-h-[220px]">
            {scanRows.map((row, i) => (
              <div key={i} className="flex items-center gap-2.5 text-[#b4b4bb] scan-row">
                <Icon icon={icons.tickCircle} size={14} className="text-[#2ed0cd]" />
                <span>{row}</span>
              </div>
            ))}
            {scanRows.length === 0 && (
              <div className="flex items-center gap-2.5 text-[#5a5b6a]">
                <Icon icon={icons.refresh} size={14} className="animate-spin" />
                <span>Reading files…</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )

  // ── QUESTIONS (chat) ─────────────────────────────────────────────────────────
  if (scene === 'questions') {
    const recs = recommendations.length > 0 ? recommendations : DEMO_RECS
    return shell(
      <>
        <div className="flex-1 flex overflow-hidden">

          {/* Left: chat thread */}
          <div className="flex-1 overflow-y-auto px-8 py-6 space-y-4 min-w-0">
            <div className="max-w-2xl mx-auto space-y-4">
              {chatMsgs.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-md flex flex-col gap-2">
                    <div className={`px-4 py-3 text-[14px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#2ed0cd] text-[#05080f] font-medium rounded-2xl rounded-br-md'
                        : 'bg-[#16181d] border border-[#2a2d36] text-white rounded-2xl rounded-bl-md'
                    }`}>
                      {msg.text}
                    </div>
                    {msg.role === 'agent' && msg.chips && !msg.chipsLocked && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.chips.map(chip => (
                          <button key={chip}
                            onClick={() => {
                              const qi = CHAT_QUESTIONS.findIndex(q => q.text === msg.text)
                              handleChip(chip, msg.id, qi)
                            }}
                            className="px-3 h-8 bg-[#16181d] hover:bg-[#2ed0cd] hover:text-[#05080f] text-[#b4b4bb] rounded-full text-[13px] transition-all border border-[#3a3d48] hover:border-[#2ed0cd]"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {undoAvailable && (
                <div className="flex justify-start">
                  <button onClick={handleUndo}
                    className="inline-flex items-center gap-1.5 text-[#787885] hover:text-[#b4b4bb] text-[12px] transition-colors">
                    <Icon icon={icons.arrowLeft} size={12} />
                    Undo last answer
                  </button>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>
          </div>

          {/* Right: Your stack */}
          <aside className="w-80 border-l border-[#2a2d36] bg-[#05080f] hidden lg:flex flex-col flex-shrink-0">
            <div className="px-6 py-5 border-b border-[#2a2d36]">
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#787885] font-semibold">Your stack</div>
              <div className="text-[15px] font-semibold text-white mt-1">Configuration</div>
            </div>

            <div className="px-6 py-2 text-[13px]">
              {[
                { label: 'Database', value: stackPanel.database },
                { label: 'Region', value: stackPanel.region, pending: !stackPanel.region },
                { label: 'Tier', value: stackPanel.tier, pending: !stackPanel.tier && !!stackPanel.region },
                { label: 'Cost', value: stackPanel.cost, pending: !stackPanel.cost && !!stackPanel.tier },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between py-3 border-b border-[#2a2d36]/60 last:border-b-0">
                  <span className="text-[#787885]">{row.label}</span>
                  {row.value
                    ? <span className="text-white font-medium">{row.value}</span>
                    : row.pending
                    ? <span className="w-1.5 h-1.5 rounded-full bg-[#5a5b6a] animate-pulse" />
                    : <span className="text-[#4a4b57]">—</span>
                  }
                </div>
              ))}
            </div>

            <div className="px-6 pt-5 pb-6 mt-2 border-t border-[#2a2d36]">
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#787885] font-semibold mb-3">Services</div>
              <div className="space-y-2">
                {recs.map(svc => (
                  <div key={svc.type} className="bg-[#16181d] border border-[#2a2d36] rounded-lg p-3">
                    <div className="flex items-center gap-2.5 text-[14px]">
                      <span className="w-7 h-7 rounded-md bg-[#1c1f26] grid place-items-center text-[#2ed0cd]">
                        <Icon icon={svcIcon(svc.type)} size={14} />
                      </span>
                      <span className="text-white font-medium">{svc.label}</span>
                    </div>
                    {svc.migration && (
                      <div className="text-[11px] text-[#787885] pl-9 mt-1">{svc.migration}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </>
    )
  }

  // ── PROVISIONING ─────────────────────────────────────────────────────────────
  if (scene === 'provisioning') {
    const services = recommendations.length > 0 ? recommendations : DEMO_RECS
    const readyCount = Object.values(provStates).filter(s => s === 'ready').length
    return shell(
      <>
        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-md w-full space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="inline-flex items-center gap-2 px-2.5 h-6 rounded-full bg-[#2ed0cd]/10 border border-[#2ed0cd]/30">
                  <Icon icon={icons.refresh} size={11} className="text-[#2ed0cd] animate-spin" />
                  <span className="text-[#2ed0cd] text-[11px] font-medium uppercase tracking-wider">Provisioning</span>
                </div>
                <span className="text-[#787885] text-[12px] font-mono">
                  {readyCount} of {services.length} ready
                </span>
              </div>
              <h2 className="text-[28px] font-bold leading-tight tracking-tight">Setting up your backend</h2>
              <p className="text-[#9696a0] text-[14px] mt-1">
                Aiven committed capacity · <span className="text-[#b4b4bb] font-mono">{answers.region ? regionToDisplay(answers.region) : 'eu-north-1'}</span>
              </p>
            </div>

            <div className="space-y-2.5">
              {services.map(svc => {
                const state = provStates[svc.type] ?? 'queued'
                return (
                  <div key={svc.type} className="bg-[#16181d] border border-[#2a2d36] rounded-xl px-4 py-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-lg bg-[#1c1f26] grid place-items-center text-[#2ed0cd]">
                        <Icon icon={svcIcon(svc.type)} size={16} />
                      </span>
                      <div>
                        <div className="font-medium text-[14px]">
                          {svc.label} <span className="text-[#5a5b6a]">·</span> <span className="text-[#9696a0] font-mono text-[12px]">{answers.region ? regionToDisplay(answers.region) : 'eu-north-1'}</span>
                        </div>
                        {svc.migration && <div className="text-[12px] text-[#787885] mt-0.5">{svc.migration}</div>}
                      </div>
                    </div>
                    <div className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 h-6 rounded-full font-medium transition-all ${
                      state === 'ready' ? 'bg-[#2ed0cd]/12 text-[#2ed0cd] border border-[#2ed0cd]/30'
                      : state === 'provisioning' ? 'bg-[#02a8f3]/12 text-[#02a8f3] border border-[#02a8f3]/30'
                      : 'bg-[#1c1f26] text-[#787885] border border-[#2a2d36]'
                    }`}>
                      {state === 'ready' && <Icon icon={icons.tick} size={11} />}
                      {state === 'provisioning' && <Icon icon={icons.refresh} size={11} className="animate-spin" />}
                      {state === 'queued' && <span className="w-1.5 h-1.5 rounded-full bg-[#5a5b6a]" />}
                      {state === 'ready' ? 'Ready' : state === 'provisioning' ? 'Provisioning' : 'Queued'}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </>
    )
  }

  // ── DEPLOYED ─────────────────────────────────────────────────────────────────
  return shell(
    <>
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-xl w-full space-y-5">
          {/* Success banner — Aiven Banner kind:success */}
          <div className="bg-[#2ed0cd]/[0.08] border border-[#2ed0cd]/30 rounded-xl px-5 py-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-[#2ed0cd]/15 grid place-items-center text-[#2ed0cd] flex-shrink-0 mt-0.5">
              <Icon icon={icons.tickCircle} size={18} />
            </div>
            <div>
              <div className="text-white font-semibold text-[15px]">Your stack is ready</div>
              <div className="text-[#b4b4bb] text-[13px] mt-0.5">Here are your connection details.</div>
            </div>
          </div>

          <div className="space-y-3">
            {(deployed ?? []).map((svc, i) => (
              <div key={i} className="bg-[#16181d] border border-[#2a2d36] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-md bg-[#1c1f26] grid place-items-center text-[#2ed0cd]">
                      <Icon icon={svcIcon(svc.type)} size={15} />
                    </span>
                    <span className="font-semibold text-[15px]">{svc.label}</span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 h-6 rounded-full font-medium ${
                    svc.success
                      ? 'bg-[#2ed0cd]/12 text-[#2ed0cd] border border-[#2ed0cd]/30'
                      : 'bg-[#1c1f26] text-[#9696a0] border border-[#2a2d36]'
                  }`}>
                    {svc.success ? <Icon icon={icons.tick} size={10} /> : <Icon icon={icons.refresh} size={10} className="animate-spin" />}
                    {svc.success ? 'Live' : 'Starting up'}
                  </span>
                </div>
                <div className="bg-[#05080f] border border-[#2a2d36] rounded-lg p-3 flex items-start gap-2">
                  <code className="text-[#2ed0cd] font-mono text-[12px] break-all flex-1 leading-relaxed">{svc.serviceUri}</code>
                  <button
                    onClick={() => copyToClipboard(svc.serviceUri, svc.serviceName)}
                    className="inline-flex items-center gap-1 text-[#9696a0] hover:text-white transition-colors text-[12px] flex-shrink-0 px-2 h-7 rounded-md hover:bg-[#1c1f26]"
                  >
                    {copied === svc.serviceName ? (
                      <>
                        <Icon icon={icons.tick} size={12} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Icon icon={icons.duplicate} size={12} />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(deployed ?? []).some(s => ['pg', 'valkey', 'mysql'].includes(s.type)) && (
            <div className="bg-[#16181d] border border-[#2a2d36] rounded-xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-[14px]">Migrate existing data</div>
                <div className="text-[#9696a0] text-[12px] mt-0.5">
                  Paste your source connection string — Aiven moves your data across directly.
                </div>
              </div>
              {(deployed ?? []).filter(s => ['pg', 'valkey', 'mysql'].includes(s.type)).map(svc => {
                const status = migrationStatus[svc.serviceName] ?? 'idle'
                const placeholder = svc.type === 'pg' ? 'postgresql://user:pass@host:5432/dbname'
                  : svc.type === 'valkey' ? 'redis://:password@host:6379'
                  : 'mysql://user:pass@host:3306/dbname'
                return (
                  <div key={svc.serviceName} className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] text-[#9696a0]">
                      <Icon icon={svcIcon(svc.type)} size={12} className="text-[#2ed0cd]" />
                      <span>{svc.label}</span>
                    </div>
                    {status === 'done' ? (
                      <div className="flex items-center gap-1.5 text-[#2ed0cd] text-[13px]">
                        <Icon icon={icons.tickCircle} size={14} />
                        Migration started — data is moving to Aiven
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <input
                            value={migrationUrls[svc.serviceName] ?? ''}
                            onChange={e => setMigrationUrls(prev => ({ ...prev, [svc.serviceName]: e.target.value }))}
                            placeholder={placeholder}
                            className="flex-1 bg-[#05080f] border border-[#3a3d48] focus:border-[#2ed0cd] rounded-lg px-3 h-10 text-[12px] font-mono text-white placeholder:text-[#4a4b57] outline-none transition-colors"
                          />
                          <button
                            onClick={() => startMigration(svc)}
                            disabled={!migrationUrls[svc.serviceName]?.trim() || status === 'running'}
                            className="bg-white hover:bg-[#ededf0] disabled:opacity-40 disabled:cursor-not-allowed text-[#05080f] font-medium px-4 rounded-full text-[13px] transition-colors flex-shrink-0 inline-flex items-center gap-1.5"
                          >
                            {status === 'running' ? (
                              <>
                                <Icon icon={icons.refresh} size={12} className="animate-spin" />
                                Starting
                              </>
                            ) : (
                              <>
                                Migrate
                                <Icon icon={icons.arrowRight} size={12} />
                              </>
                            )}
                          </button>
                        </div>
                        {status === 'error' && (
                          <div className="flex items-center gap-1.5 text-[#e70000] text-[12px]">
                            <Icon icon={icons.warningSign} size={12} />
                            {migrationErrors[svc.serviceName] ?? 'Migration failed — check your connection string'}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <a
            href="https://console.aiven.io"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-[#16181d] hover:bg-[#1c1f26] border border-[#2a2d36] text-white font-medium h-12 rounded-full transition-colors text-[14px]"
          >
            <Icon icon={icons.console} size={16} />
            Open Aiven Console
            <Icon icon={icons.arrowRight} size={14} />
          </a>

          <div className="flex flex-wrap gap-2 text-[11px]">
            {[
              'Managed by Aiven',
              'Auto-scaling',
              'GDPR compliant',
              '99.99% uptime SLA',
            ].map(tag => (
              <span key={tag} className="inline-flex items-center gap-1 bg-[#16181d] border border-[#2a2d36] rounded-full px-2.5 h-6 text-[#b4b4bb]">
                <Icon icon={icons.tick} size={10} className="text-[#2ed0cd]" />
                {tag}
              </span>
            ))}
          </div>

          <div className="text-[#5a5b6a] text-[12px] flex items-center gap-1.5">
            <Icon icon={icons.infoSign} size={12} />
            Services take 2–3 minutes to fully initialize. Aiven console opened in a new tab.
          </div>

          <button
            onClick={reset}
            className="inline-flex items-center gap-1.5 text-[#787885] hover:text-[#b4b4bb] text-[12px] transition-colors"
          >
            <Icon icon={icons.arrowLeft} size={12} />
            Start over
          </button>
        </div>
      </div>
    </>
  )
}
