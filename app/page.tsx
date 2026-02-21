'use client'

import React, { useState, useCallback, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  FiSearch,
  FiTrendingUp,
  FiTrendingDown,
  FiArrowRight,
  FiX,
  FiPlus,
  FiMenu,
  FiAlertTriangle,
  FiClock,
  FiBookOpen,
  FiRefreshCw,
  FiChevronLeft,
  FiTag,
  FiZap,
  FiLayers,
  FiExternalLink,
  FiChevronRight,
} from 'react-icons/fi'

// ---- Constants ----
const AGENT_ID = '699961d233bee1a8dbeac339'
const STORAGE_KEY = 'ui-dev-digest-history'

const SUGGESTED_TOPICS = [
  'React', 'Vue', 'Angular', 'Svelte', 'Next.js',
  'Vite', 'Tailwind CSS', 'TypeScript', 'Astro', 'Remix',
]

// ---- Types ----
interface DigestData {
  id: string
  digest_title: string
  key_takeaways: Array<{ takeaway: string; priority: string }>
  whats_new: Array<{
    framework: string
    title: string
    version: string
    category: string
    date: string
    description: string
    breaking_changes: boolean
    source_url: string
  }>
  trend_highlights: Array<{
    trend_name: string
    direction: string
    analysis: string
  }>
  generated_date: string
  topics: string[]
}

// ---- Sample Data ----
const SAMPLE_DIGEST: DigestData = {
  id: 'sample-001',
  digest_title: 'Weekly UI Dev Digest: React, Vite & Tailwind CSS',
  key_takeaways: [
    { takeaway: 'React 19 stable release introduces Actions, useOptimistic, and the new use() hook for simplified async patterns.', priority: 'high' },
    { takeaway: 'Vite 6 brings Environment API and significant cold start improvements across all frameworks.', priority: 'high' },
    { takeaway: 'Tailwind CSS v4.0 beta introduces a Rust-based engine with 10x faster builds and CSS-first configuration.', priority: 'medium' },
    { takeaway: 'TypeScript 5.7 adds improved type narrowing and new satisfies operator enhancements.', priority: 'low' },
  ],
  whats_new: [
    {
      framework: 'React',
      title: 'React 19 Stable Release',
      version: '19.0.0',
      category: 'Major Release',
      date: '2025-02-10',
      description: 'React 19 is now stable with Actions for form handling, useOptimistic for optimistic UI, the use() hook for reading resources in render, and Server Components as a first-class feature.',
      breaking_changes: true,
      source_url: 'https://react.dev/blog/2025/02/10/react-19',
    },
    {
      framework: 'Vite',
      title: 'Vite 6.0 Released',
      version: '6.0.0',
      category: 'Major Release',
      date: '2025-02-05',
      description: 'Vite 6 introduces the new Environment API, allowing better SSR and multi-environment builds. Cold start times improved by 40% with smarter dependency pre-bundling.',
      breaking_changes: true,
      source_url: 'https://vitejs.dev/blog/announcing-vite6',
    },
    {
      framework: 'Tailwind CSS',
      title: 'Tailwind CSS v4.0 Beta',
      version: '4.0.0-beta.1',
      category: 'Beta Release',
      date: '2025-02-12',
      description: 'The new Oxide engine written in Rust delivers 10x build performance. Configuration moves from JavaScript to CSS with @theme directives.',
      breaking_changes: false,
      source_url: 'https://tailwindcss.com/blog/tailwindcss-v4-beta',
    },
  ],
  trend_highlights: [
    { trend_name: 'Server Components Adoption', direction: 'up', analysis: 'Server Components are seeing rapid adoption across Next.js, Remix, and now SolidStart. The pattern of rendering on the server with zero JS shipped to the client is becoming a standard approach for content-heavy applications.' },
    { trend_name: 'Build Tool Convergence', direction: 'up', analysis: 'Vite has become the de facto build tool for new projects. Even frameworks that previously used custom tooling (like Angular with Webpack) are migrating to Vite-based architectures for faster development cycles.' },
    { trend_name: 'jQuery Usage', direction: 'down', analysis: 'Legacy jQuery usage continues to decline as native browser APIs and modern frameworks cover the same use cases with better performance and developer experience.' },
  ],
  generated_date: '2025-02-15T10:30:00Z',
  topics: ['React', 'Vite', 'Tailwind CSS'],
}

// ---- Parse response ----
function parseDigestResponse(result: AIAgentResponse, topics: string[]): DigestData | null {
  if (!result.success) return null

  let data: any = result.response?.result

  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }

  if (data?.response) data = data.response
  if (data?.result) data = data.result

  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    digest_title: data?.digest_title || 'Research Digest',
    key_takeaways: Array.isArray(data?.key_takeaways) ? data.key_takeaways : [],
    whats_new: Array.isArray(data?.whats_new) ? data.whats_new : [],
    trend_highlights: Array.isArray(data?.trend_highlights) ? data.trend_highlights : [],
    generated_date: data?.generated_date || new Date().toISOString(),
    topics,
  }
}

// ---- Markdown renderer ----
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ---- Priority helpers ----
function getPriorityColor(priority: string): string {
  const p = (priority || '').toLowerCase()
  if (p === 'high') return 'bg-destructive/20 text-destructive border-destructive/30'
  if (p === 'medium') return 'bg-[hsl(31,100%,65%)]/20 text-[hsl(31,100%,65%)] border-[hsl(31,100%,65%)]/30'
  return 'bg-accent/20 text-accent border-accent/30'
}

function getTrendIcon(direction: string) {
  const d = (direction || '').toLowerCase()
  if (d === 'up') return <FiTrendingUp className="w-5 h-5 text-accent" />
  if (d === 'down') return <FiTrendingDown className="w-5 h-5 text-destructive" />
  return <FiArrowRight className="w-5 h-5 text-muted-foreground" />
}

function getTrendColor(direction: string): string {
  const d = (direction || '').toLowerCase()
  if (d === 'up') return 'text-accent'
  if (d === 'down') return 'text-destructive'
  return 'text-muted-foreground'
}

// ---- ErrorBoundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Sub-components ----

function DigestSkeleton() {
  return (
    <div className="space-y-6 p-1">
      <div className="space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <Separator />
      <div className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-5/6" />
      </div>
      <Separator />
      <div className="space-y-3">
        <Skeleton className="h-5 w-44" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      </div>
      <Separator />
      <div className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}

function TopicChip({ topic, onRemove }: { topic: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/15 text-primary border border-primary/25 text-sm font-medium transition-all duration-200 hover:bg-primary/25">
      <FiTag className="w-3 h-3" />
      {topic}
      <button
        onClick={onRemove}
        className="ml-0.5 p-0.5 rounded-full hover:bg-primary/30 transition-colors"
        aria-label={`Remove ${topic}`}
      >
        <FiX className="w-3 h-3" />
      </button>
    </span>
  )
}

function SidebarDigestItem({
  digest,
  isActive,
  onClick,
}: {
  digest: DigestData
  isActive: boolean
  onClick: () => void
}) {
  const dateStr = digest.generated_date
    ? new Date(digest.generated_date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : ''
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-[0.875rem] transition-all duration-200 border ${isActive ? 'bg-primary/15 border-primary/30 shadow-lg shadow-primary/10' : 'bg-card border-transparent hover:bg-secondary hover:border-border'}`}
    >
      <p className="text-sm font-semibold truncate text-foreground">{digest.digest_title || 'Untitled Digest'}</p>
      <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
        <FiClock className="w-3 h-3" />
        <span>{dateStr}</span>
      </div>
      <div className="flex flex-wrap gap-1 mt-2">
        {Array.isArray(digest.topics) && digest.topics.slice(0, 3).map((t) => (
          <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{t}</span>
        ))}
        {Array.isArray(digest.topics) && digest.topics.length > 3 && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">+{digest.topics.length - 3}</span>
        )}
      </div>
    </button>
  )
}

function KeyTakeawaysSection({ takeaways }: { takeaways: Array<{ takeaway: string; priority: string }> }) {
  const items = Array.isArray(takeaways) ? takeaways : []
  if (items.length === 0) return null
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <FiZap className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-bold">Key Takeaways</h3>
      </div>
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-3 p-3 rounded-[0.875rem] bg-secondary/50 border border-border/50">
            <Badge className={`mt-0.5 shrink-0 text-[10px] uppercase tracking-wider ${getPriorityColor(item.priority)}`}>
              {item.priority || 'info'}
            </Badge>
            <p className="text-sm leading-relaxed">{item.takeaway || ''}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function WhatsNewSection({ items }: { items: DigestData['whats_new'] }) {
  const list = Array.isArray(items) ? items : []
  if (list.length === 0) return null
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <FiLayers className="w-5 h-5 text-[hsl(191,97%,70%)]" />
        <h3 className="text-lg font-bold">What's New This Week</h3>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {list.map((item, i) => (
          <Card key={i} className="border-border/60 shadow-lg shadow-black/20 overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wider">{item.framework || 'Unknown'}</Badge>
                    {item.version && (
                      <Badge variant="outline" className="text-[10px] font-mono">{item.version}</Badge>
                    )}
                    {item.breaking_changes && (
                      <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-[10px] gap-1">
                        <FiAlertTriangle className="w-3 h-3" />
                        Breaking
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-base">{item.title || 'Update'}</CardTitle>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {item.category && <span className="flex items-center gap-1"><FiTag className="w-3 h-3" />{item.category}</span>}
                {item.date && <span className="flex items-center gap-1"><FiClock className="w-3 h-3" />{item.date}</span>}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="text-sm text-muted-foreground leading-relaxed">
                {renderMarkdown(item.description || '')}
              </div>
              {item.source_url && (
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs text-primary hover:underline"
                >
                  View Source <FiExternalLink className="w-3 h-3" />
                </a>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function TrendHighlightsSection({ trends }: { trends: DigestData['trend_highlights'] }) {
  const list = Array.isArray(trends) ? trends : []
  if (list.length === 0) return null
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <FiTrendingUp className="w-5 h-5 text-[hsl(326,100%,68%)]" />
        <h3 className="text-lg font-bold">Trend Highlights</h3>
      </div>
      <div className="space-y-3">
        {list.map((trend, i) => (
          <Card key={i} className="border-border/60 shadow-lg shadow-black/20">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 p-2 rounded-[0.875rem] bg-secondary">
                  {getTrendIcon(trend.direction)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold text-sm">{trend.trend_name || 'Trend'}</h4>
                    <span className={`text-xs font-medium uppercase tracking-wider ${getTrendColor(trend.direction)}`}>
                      {trend.direction || 'stable'}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground leading-relaxed">
                    {renderMarkdown(trend.analysis || '')}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function DigestDisplay({ digest }: { digest: DigestData }) {
  const dateStr = digest.generated_date
    ? new Date(digest.generated_date).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : ''

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{digest.digest_title || 'Research Digest'}</h2>
        <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
          <FiClock className="w-4 h-4" />
          <span>{dateStr}</span>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {Array.isArray(digest.topics) && digest.topics.map((t) => (
            <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
          ))}
        </div>
      </div>
      <Separator />
      <KeyTakeawaysSection takeaways={digest.key_takeaways} />
      <Separator />
      <WhatsNewSection items={digest.whats_new} />
      <Separator />
      <TrendHighlightsSection trends={digest.trend_highlights} />
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center px-8">
      <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center mb-6">
        <FiBookOpen className="w-10 h-10 text-primary" />
      </div>
      <h3 className="text-xl font-bold mb-2">Add your frameworks to get started</h3>
      <p className="text-muted-foreground text-sm max-w-md leading-relaxed">
        Enter the UI frameworks and tools you want to track above, then generate a digest.
        The Research Coordinator will compile the latest updates, releases, and trends into a structured report.
      </p>
      <div className="flex items-center gap-2 mt-6 text-xs text-muted-foreground">
        <FiSearch className="w-3.5 h-3.5" />
        <span>Try: React, Next.js, Tailwind CSS, Vite</span>
      </div>
    </div>
  )
}

function AgentStatusPanel({ activeAgentId, isGenerating }: { activeAgentId: string | null; isGenerating: boolean }) {
  const agents = [
    { id: AGENT_ID, name: 'Research Coordinator', role: 'Manager -- coordinates research and synthesis' },
    { id: 'sub-web-research', name: 'Web Research Agent', role: 'Finds latest framework updates and news' },
    { id: 'sub-report-synthesis', name: 'Report Synthesis Agent', role: 'Structures findings into a digest' },
  ]
  return (
    <Card className="border-border/60 shadow-lg shadow-black/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <FiLayers className="w-4 h-4 text-primary" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {agents.map((agent) => {
          const isActive = isGenerating && (activeAgentId === agent.id || agent.id.startsWith('sub-'))
          return (
            <div key={agent.id} className="flex items-center gap-2.5 text-xs">
              <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-accent animate-pulse' : 'bg-muted-foreground/40'}`} />
              <div className="flex-1 min-w-0">
                <span className="font-medium text-foreground">{agent.name}</span>
                <span className="text-muted-foreground ml-1.5">-- {agent.role}</span>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

// ---- Main Page ----
export default function Page() {
  const [topics, setTopics] = useState<string[]>([])
  const [inputValue, setInputValue] = useState('')
  const [currentDigest, setCurrentDigest] = useState<DigestData | null>(null)
  const [digestHistory, setDigestHistory] = useState<DigestData[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setDigestHistory(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save history to localStorage
  const saveHistory = useCallback((history: DigestData[]) => {
    setDigestHistory(history)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
    } catch {
      // ignore storage errors
    }
  }, [])

  // Toggle sample data
  useEffect(() => {
    if (showSampleData) {
      setCurrentDigest(SAMPLE_DIGEST)
      setTopics(SAMPLE_DIGEST.topics)
    } else {
      setCurrentDigest(null)
      setTopics([])
    }
  }, [showSampleData])

  // Add topic
  const addTopic = useCallback((topic: string) => {
    const trimmed = topic.trim()
    if (!trimmed) return
    setTopics((prev) => {
      if (prev.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return prev
      return [...prev, trimmed]
    })
    setInputValue('')
  }, [])

  // Remove topic
  const removeTopic = useCallback((topic: string) => {
    setTopics((prev) => prev.filter((t) => t !== topic))
  }, [])

  // Clear all topics
  const clearTopics = useCallback(() => {
    setTopics([])
  }, [])

  // Handle key down in input
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        addTopic(inputValue)
      }
    },
    [inputValue, addTopic]
  )

  // Generate digest
  const generateDigest = useCallback(async () => {
    if (topics.length === 0) return
    setIsGenerating(true)
    setError(null)
    setActiveAgentId(AGENT_ID)

    try {
      const message = `Generate a comprehensive weekly digest for the following UI frameworks and tools: ${topics.join(', ')}. Include key takeaways with priority levels, what's new this week (releases, updates, patches), and trend highlights with direction indicators.`
      const result = await callAIAgent(message, AGENT_ID)
      const digest = parseDigestResponse(result, [...topics])

      if (digest) {
        setCurrentDigest(digest)
        saveHistory([digest, ...digestHistory])
      } else {
        setError(result.error || result.response?.message || 'Failed to parse the research digest. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.')
    } finally {
      setIsGenerating(false)
      setActiveAgentId(null)
    }
  }, [topics, digestHistory, saveHistory])

  // Select a digest from history
  const selectDigest = useCallback((digest: DigestData) => {
    setCurrentDigest(digest)
    setTopics(Array.isArray(digest.topics) ? digest.topics : [])
    setShowSampleData(false)
  }, [])

  // Clear history
  const clearHistory = useCallback(() => {
    saveHistory([])
  }, [saveHistory])

  // Available suggestions (exclude already selected)
  const availableSuggestions = SUGGESTED_TOPICS.filter(
    (s) => !topics.some((t) => t.toLowerCase() === s.toLowerCase())
  )

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        {/* Top Header */}
        <header className="h-14 border-b border-border flex items-center justify-between px-4 shrink-0 bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen((p) => !p)}
              className="lg:hidden"
              aria-label="Toggle sidebar"
            >
              <FiMenu className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[0.875rem] bg-primary/20 flex items-center justify-center">
                <FiBookOpen className="w-4 h-4 text-primary" />
              </div>
              <h1 className="text-base font-bold tracking-tight">UI Dev Research Assistant</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <aside className={`${sidebarOpen ? 'w-72' : 'w-0'} shrink-0 border-r border-border bg-[hsl(231,18%,12%)] transition-all duration-300 overflow-hidden flex flex-col`}>
            <div className="p-4 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <FiClock className="w-4 h-4 text-muted-foreground" />
                  Digest History
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarOpen(false)}
                  className="w-7 h-7"
                  aria-label="Collapse sidebar"
                >
                  <FiChevronLeft className="w-4 h-4" />
                </Button>
              </div>
              {digestHistory.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>
            <ScrollArea className="flex-1 px-3 pb-3">
              {digestHistory.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <FiBookOpen className="w-8 h-8 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="text-xs text-muted-foreground">No digests yet</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">Generated digests will appear here</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {digestHistory.map((digest) => (
                    <SidebarDigestItem
                      key={digest.id}
                      digest={digest}
                      isActive={currentDigest?.id === digest.id}
                      onClick={() => selectDigest(digest)}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </aside>

          {/* Sidebar collapsed toggle */}
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 w-8 flex items-center justify-center border-r border-border bg-card/30 hover:bg-secondary transition-colors"
              aria-label="Open sidebar"
            >
              <FiChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          )}

          {/* Main Content */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* Topic Input Bar */}
            <div className="shrink-0 border-b border-border bg-card/50 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex-1 relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <Input
                    ref={inputRef}
                    placeholder="Add frameworks or tools (e.g., React, Vite)..."
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="pl-9 bg-secondary/50 border-border focus:border-primary"
                    disabled={isGenerating}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => addTopic(inputValue)}
                  disabled={!inputValue.trim() || isGenerating}
                  aria-label="Add topic"
                >
                  <FiPlus className="w-5 h-5" />
                </Button>
                <Button
                  onClick={generateDigest}
                  disabled={topics.length === 0 || isGenerating}
                  className="gap-2 shadow-lg shadow-primary/20"
                >
                  {isGenerating ? (
                    <>
                      <FiRefreshCw className="w-4 h-4 animate-spin" />
                      Researching...
                    </>
                  ) : (
                    <>
                      <FiSearch className="w-4 h-4" />
                      Generate Digest
                    </>
                  )}
                </Button>
              </div>

              {/* Topic chips */}
              {topics.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  {topics.map((topic) => (
                    <TopicChip key={topic} topic={topic} onRemove={() => removeTopic(topic)} />
                  ))}
                  <button
                    onClick={clearTopics}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors ml-1"
                  >
                    Clear All
                  </button>
                </div>
              )}

              {/* Suggestions */}
              {availableSuggestions.length > 0 && topics.length < 6 && !isGenerating && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-muted-foreground">Suggestions:</span>
                  {availableSuggestions.slice(0, 6).map((s) => (
                    <button
                      key={s}
                      onClick={() => addTopic(s)}
                      className="text-xs px-2.5 py-1 rounded-full bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground transition-all duration-200 border border-transparent hover:border-border"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Content Area */}
            <ScrollArea className="flex-1">
              <div className="p-6 max-w-4xl mx-auto w-full">
                {/* Error Banner */}
                {error && (
                  <div className="mb-6 p-4 rounded-[0.875rem] bg-destructive/10 border border-destructive/30 flex items-start gap-3">
                    <FiAlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-destructive">Research could not complete</p>
                      <p className="text-xs text-destructive/80 mt-1">{error}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={generateDigest}
                      disabled={topics.length === 0 || isGenerating}
                      className="shrink-0 text-destructive hover:text-destructive"
                    >
                      <FiRefreshCw className="w-3.5 h-3.5 mr-1.5" />
                      Retry
                    </Button>
                  </div>
                )}

                {/* Skeleton while generating */}
                {isGenerating && <DigestSkeleton />}

                {/* Digest content */}
                {!isGenerating && currentDigest && <DigestDisplay digest={currentDigest} />}

                {/* Empty state */}
                {!isGenerating && !currentDigest && !error && <EmptyState />}

                {/* Agent Status Panel */}
                <div className="mt-8">
                  <AgentStatusPanel activeAgentId={activeAgentId} isGenerating={isGenerating} />
                </div>
              </div>
            </ScrollArea>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
