import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useMutation } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
    TrendingUp, ChevronDown, CheckCircle2, AlertCircle,
    MessageSquare, X, RefreshCw, Star, Award, Crown,
    Medal, Zap, Calendar, Send, Users, Mail,
    Briefcase, GraduationCap, Code2, Info, FileText, Sparkles, Check, UserCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { rankingApi } from '../api/rankingApi'
import { jobsApi } from '../../jobs/api/jobsApi'
import { interviewApi } from '../../interviews/api/interviewApi'
import { useAuthStore } from '../../../shared/store/authStore'
import { useRobotStore } from '../../../shared/store/robotStore'
import Pagination from '../../../shared/components/Pagination'

/* ── Radial score ring ── */
function ScoreRing({ score, size = 56 }) {
    const color   = score > 75 ? '#10b981' : score > 50 ? '#2563eb' : '#f59e0b'
    const radius  = (size - 8) / 2
    const circ    = 2 * Math.PI * radius
    const dash    = (score / 100) * circ
    return (
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="var(--bg-tertiary)" strokeWidth={5} />
                <motion.circle
                    cx={size/2} cy={size/2} r={radius} fill="none"
                    stroke={color} strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    initial={{ strokeDashoffset: circ }}
                    animate={{ strokeDashoffset: circ - dash }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                />
            </svg>
            <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: size * 0.2, fontWeight: 800, color,
            }}>
                {score.toFixed(0)}
            </div>
        </div>
    )
}

const AVATAR_TONES = [
    { bg: 'var(--brand-soft)',  color: 'var(--brand)',  border: 'var(--brand-border)' },
    { bg: 'var(--violet-soft)', color: 'var(--violet)', border: 'var(--violet-border)' },
    { bg: 'var(--teal-soft)',   color: 'var(--teal)',   border: 'var(--teal-border)' },
]

/* ── Linear score bar ── */
function ScoreBar({ score }) {
    const color = score >= 75 ? 'var(--emerald)' : score >= 45 ? 'var(--amber)' : 'var(--rose)'
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 84, height: 6, background: 'var(--bg-tertiary)', borderRadius: 99, overflow: 'hidden' }}>
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    style={{ height: '100%', background: color, borderRadius: 99 }}
                />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color, minWidth: 40, fontVariantNumeric: 'tabular-nums' }}>{score.toFixed(1)}%</span>
        </div>
    )
}

/* ── Rank badge ── */
function RankBadge({ rank }) {
    if (rank === 0) return <Crown size={16} style={{ color: '#f59e0b' }} />
    if (rank === 1) return <Medal size={16} style={{ color: '#94a3b8' }} />
    if (rank === 2) return <Medal size={16} style={{ color: '#92400e' }} />
    return <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>#{rank + 1}</span>
}
/* ── Section Icon & Formatting Helpers ── */
const getSectionIcon = (title = '') => {
    const t = title.toLowerCase()
    if (t.includes('profile') || t.includes('overview')) return UserCheck
    if (t.includes('education')) return GraduationCap
    if (t.includes('experience') || t.includes('internship') || t.includes('work')) return Briefcase
    if (t.includes('project')) return Code2
    if (t.includes('certif') || t.includes('achiev') || t.includes('award')) return Award
    return Sparkles
}

const formatSectionHeading = (title = '') => {
    const clean = title.trim()
    if (!clean) return 'Summary'
    // Convert ALL CAPS to clean Title Case while keeping acronyms like AI/ML
    if (clean === clean.toUpperCase()) {
        return clean
            .toLowerCase()
            .replace(/\b\w/g, c => c.toUpperCase())
            .replace(/\bAi\b/g, 'AI')
            .replace(/\bMl\b/g, 'ML')
            .replace(/\bQa\b/g, 'QA')
    }
    return clean
}

/* Convert inline bullet characters (•) into proper Markdown list lines so ReactMarkdown renders clean lists */
const normalizeReportMarkdown = (text = '') => {
    if (!text) return ''
    return text
        .replace(/\r\n/g, '\n')
        // Turn inline "Responsibilities: • Item 1 • Item 2" into proper newline bullets
        .replace(/\s*•\s+/g, '\n- ')
        // Ensure numbered items starting mid-paragraph get a newline
        .replace(/([^\n])\s+(\d+\.\s+[A-Z])/g, '$1\n$2')
        .trim()
}

const REPORT_MD_COMPONENTS = {
    h1: ({ children }) => <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: '20px 0 8px', paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>{children}</h2>,
    h2: ({ children }) => <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', margin: '18px 0 8px', paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>{children}</h3>,
    h3: ({ children }) => <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--brand)', margin: '18px 0 8px', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</h4>,
    p:  ({ children }) => <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, margin: '6px 0' }}>{children}</p>,
    ul: ({ children }) => <ul style={{ paddingLeft: 20, margin: '6px 0 10px', display: 'flex', flexDirection: 'column', gap: 5, listStyleType: 'disc' }}>{children}</ul>,
    ol: ({ children }) => <ol style={{ paddingLeft: 20, margin: '6px 0 10px', display: 'flex', flexDirection: 'column', gap: 6, listStyleType: 'decimal' }}>{children}</ol>,
    li: ({ children }) => <li style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{children}</li>,
    strong: ({ children }) => <strong style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{children}</strong>,
}

/* ── Formatter for Structured AI / Assessment Summary Cards ── */
const renderSummary = (text) => {
    if (!text) return null
    if (!text.includes('###')) {
        return (
            <div style={{
                background: 'var(--bg-secondary)', borderRadius: 12,
                border: '1px solid var(--border)', padding: '16px 18px',
            }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={REPORT_MD_COMPONENTS}>
                    {normalizeReportMarkdown(text)}
                </ReactMarkdown>
            </div>
        )
    }

    const parts = text.split('###').filter(p => p.trim() !== '')
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {parts.map((part, index) => {
                const match = part.match(/^\s*(.*?)(?:\(Confidence:\s*(\d+)%\))?\s*\n([\s\S]*)/i)
                let title = part.trim()
                let conf = null
                let content = ''

                if (match) {
                    title = match[1].trim()
                    conf = match[2]
                    content = match[3]?.trim() || ''
                } else {
                    const fallback = part.match(/^\s*([A-Z\s&]+)\s*([\s\S]*)/)
                    if (fallback) {
                        title = fallback[1].trim()
                        content = fallback[2]?.trim() || ''
                    }
                }

                if (!content && !conf) {
                    content = title
                    title = 'Overall Candidate Profile'
                }

                const Icon = getSectionIcon(title)
                const heading = formatSectionHeading(title)

                return (
                    <div key={index} style={{
                        background: 'var(--bg-primary)',
                        borderRadius: 12,
                        border: '1px solid var(--border)',
                        padding: '16px 18px',
                        boxShadow: 'var(--shadow-sm)',
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            marginBottom: 10,
                            paddingBottom: 10,
                            borderBottom: '1px solid var(--border)',
                        }}>
                            <div style={{
                                fontWeight: 600,
                                fontSize: 15,
                                color: 'var(--text-primary)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 9,
                            }}>
                                <div style={{
                                    width: 28, height: 28, borderRadius: 8,
                                    background: 'var(--brand-soft)', border: '1px solid var(--brand-border)',
                                    color: 'var(--brand)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                }}>
                                    <Icon size={14} strokeWidth={1.75} />
                                </div>
                                <span>{heading}</span>
                            </div>
                            {conf && parseInt(conf, 10) > 0 && (
                                <span style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    padding: '3px 9px',
                                    borderRadius: 99,
                                    background: parseInt(conf, 10) >= 85 ? 'var(--emerald-soft)' : 'var(--brand-soft)',
                                    color: parseInt(conf, 10) >= 85 ? 'var(--emerald)' : 'var(--brand)',
                                    border: `1px solid ${parseInt(conf, 10) >= 85 ? 'var(--emerald-border)' : 'var(--brand-border)'}`,
                                    flexShrink: 0,
                                }}>
                                    {conf}% Confidence
                                </span>
                            )}
                        </div>
                        <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={REPORT_MD_COMPONENTS}>
                                {normalizeReportMarkdown(content)}
                            </ReactMarkdown>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

/* ── Candidate Evaluation Modal (Enterprise AI Candidate Intelligence Workspace) ── */
function CandidateDrawer({ candidate, onClose, jobId, jobTitle, onRefetch }) {
    const navigate = useNavigate()
    const { setContext } = useRobotStore()
    const [currentCandidate, setCurrentCandidate] = useState(candidate)
    const [tab, setTab]                           = useState('summary')
    const [showSingleInvite, setShowSingle]       = useState(false)
    const [isRescreening, setIsRescreening]       = useState(false)
    const [showStatusInfo, setShowStatusInfo]     = useState(false)

    useEffect(() => {
        setCurrentCandidate(candidate)
        setShowStatusInfo(false)
    }, [candidate])

    useEffect(() => {
        if (currentCandidate) setContext({ jobId, resumeId: currentCandidate.resumeId })
    }, [currentCandidate, jobId])

    if (!currentCandidate) return null

    const handleRescreen = async () => {
        try {
            setIsRescreening(true)
            toast.loading('Running AI evaluation...', { id: 'rescreen-toast' })
            const res = await rankingApi.triggerScreen(jobId, currentCandidate.resumeId)
            if (res?.data) {
                setCurrentCandidate(res.data)
                if (onRefetch) onRefetch()
                toast.success('AI evaluation completed', { id: 'rescreen-toast' })
            }
        } catch (err) {
            toast.error('AI evaluation is temporarily unavailable. Please try again shortly.', { id: 'rescreen-toast' })
        } finally {
            setIsRescreening(false)
        }
    }

    const strengths = typeof currentCandidate.strengths === 'string'
        ? currentCandidate.strengths.replace('Matched strengths: ', '').replace('Matched skills: ', '').split(',').map(s => s.trim()).filter(Boolean)
        : []
    const gaps = typeof currentCandidate.skillGaps === 'string'
        ? currentCandidate.skillGaps.replace('Missing skills: ', '').replace('Missing skills:', '').split(',').map(s => s.trim()).filter(Boolean)
        : []
    const bonusSkills = typeof currentCandidate.extraSkills === 'string'
        ? currentCandidate.extraSkills.split(',').map(s => s.trim()).filter(Boolean)
        : Array.isArray(currentCandidate.extraSkills)
            ? currentCandidate.extraSkills.filter(Boolean)
            : []

    const score        = currentCandidate.matchScore || 0
    const confidence   = ((currentCandidate.confidenceScore || 0) * 100).toFixed(0)
    const initials     = (currentCandidate.candidateName || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    const isAiScreened = currentCandidate.aiScreened === true || currentCandidate.aiScreened === 'true'
    const semanticPct  = currentCandidate.semanticScore != null
        ? (currentCandidate.semanticScore * 100).toFixed(0)
        : null

    return (
    <>
        <motion.div
            initial={{ scale: 0.96, opacity: 0, x: '-50%', y: '-50%' }}
            animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
            exit={{ scale: 0.96, opacity: 0, x: '-50%', y: '-50%' }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="candidate-eval-modal"
            style={{
                position: 'fixed', top: '50%', left: '50%',
                width: 'min(1160px, 90vw)', height: 'min(860px, 90vh)', maxHeight: '90vh',
                background: 'var(--bg-primary)',
                borderRadius: 20, border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-xl)',
                zIndex: 50, display: 'flex', flexDirection: 'column', overflow: 'hidden',
            }}
        >
            {/* ── Top Profile Header & Performance Overview ── */}
            <div style={{
                padding: '22px 28px 18px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--bg-secondary)',
                display: 'flex', flexDirection: 'column', gap: 18, flexShrink: 0,
            }}>
                {/* Row 1: Identity (Left) + Actions (Right) */}
                <div style={{
                    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                    gap: 16, flexWrap: 'wrap',
                }}>
                    {/* LEFT: Avatar + Name + Email + Assessment Status */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0, flex: '1 1 300px' }}>
                        <div style={{
                            width: 60, height: 60, borderRadius: '50%', flexShrink: 0,
                            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                            border: '2px solid var(--brand-border)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 6px 18px rgba(37, 99, 235, 0.25)',
                            fontSize: 20, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em',
                        }}>
                            {initials}
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                            <h2 style={{
                                fontWeight: 700, fontSize: 22, color: 'var(--text-primary)',
                                letterSpacing: '-0.02em', lineHeight: 1.2, marginBottom: 3,
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>
                                {currentCandidate.candidateName}
                            </h2>
                            <div style={{
                                fontSize: 14, color: 'var(--text-muted)', fontWeight: 400,
                                marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>
                                {currentCandidate.candidateEmail}
                            </div>

                            {/* Assessment Status Badge + Optional Semantic Pill */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <div style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 6,
                                    padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600,
                                    background: isAiScreened ? 'var(--emerald-soft)' : 'var(--amber-soft)',
                                    color:      isAiScreened ? 'var(--emerald)'      : 'var(--amber)',
                                    border: `1px solid ${isAiScreened ? 'var(--emerald-border)' : 'var(--amber-border)'}`,
                                }}>
                                    <span style={{
                                        width: 7, height: 7, borderRadius: '50%',
                                        background: isAiScreened ? 'var(--emerald)' : 'var(--amber)',
                                        flexShrink: 0,
                                    }} />
                                    <span>{isAiScreened ? 'AI Screened' : 'Rule-Based Assessment'}</span>
                                    {!isAiScreened && (
                                        <button
                                            type="button"
                                            onClick={() => setShowStatusInfo(v => !v)}
                                            aria-label="Assessment method details"
                                            title="AI evaluation was temporarily unavailable. This assessment uses the available rule-based scoring method."
                                            style={{
                                                background: 'none', border: 'none', padding: 0, marginLeft: 2,
                                                cursor: 'pointer', color: 'inherit', display: 'inline-flex', alignItems: 'center',
                                            }}
                                        >
                                            <Info size={13} />
                                        </button>
                                    )}
                                </div>

                                {isAiScreened && semanticPct !== null && (
                                    <div style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 5,
                                        padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600,
                                        background: 'var(--brand-soft)',
                                        color: 'var(--brand)',
                                        border: '1px solid var(--brand-border)',
                                    }}>
                                        <Zap size={11} /> Semantic Similarity: {semanticPct}%
                                    </div>
                                )}
                            </div>

                            {/* Expandable Assessment Tooltip Explanation */}
                            <AnimatePresence>
                                {!isAiScreened && showStatusInfo && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -4 }}
                                        style={{
                                            marginTop: 8, padding: '8px 12px', borderRadius: 8,
                                            background: 'var(--bg-primary)', border: '1px solid var(--amber-border)',
                                            fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: 460,
                                        }}
                                    >
                                        AI evaluation was temporarily unavailable. This assessment uses the available rule-based scoring method.
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    {/* RIGHT: Chat About + Send Invite + Close */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                        <button
                            type="button"
                            onClick={() => navigate(`/chat?jobId=${jobId}&resumeId=${currentCandidate.resumeId}`)}
                            className="btn-secondary"
                            style={{ height: 38, padding: '0 14px', fontSize: 13.5, fontWeight: 600, background: 'var(--bg-primary)' }}
                        >
                            <MessageSquare size={15} /> Chat about
                        </button>
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setShowSingle(true)}
                            className="btn-primary"
                            style={{ height: 38, padding: '0 16px', fontSize: 13.5, fontWeight: 600 }}
                        >
                            <Mail size={15} /> Send Invite
                        </motion.button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn-ghost"
                            aria-label="Close candidate evaluation"
                            style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-primary)' }}
                        >
                            <X size={16} strokeWidth={1.75} />
                        </button>
                    </div>
                </div>

                {/* Row 2: 3 Prominent Performance Overview Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
                    {[
                        {
                            label: 'Match Score',
                            value: `${score.toFixed(1)}%`,
                            color: 'var(--emerald)',
                            bg: 'var(--emerald-soft)',
                            border: 'var(--emerald-border)',
                        },
                        {
                            label: 'Rank',
                            value: `#${currentCandidate.candidateRank || '—'}`,
                            color: 'var(--text-primary)',
                            bg: 'var(--bg-primary)',
                            border: 'var(--border)',
                        },
                        {
                            label: 'Confidence',
                            value: `${confidence}%`,
                            color: 'var(--violet)',
                            bg: 'var(--violet-soft)',
                            border: 'var(--violet-border)',
                        },
                    ].map((m, i) => (
                        <motion.div
                            key={m.label}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: i * 0.04 }}
                            style={{
                                background: m.bg,
                                borderRadius: 12,
                                border: `1px solid ${m.border}`,
                                padding: '14px 16px',
                                textAlign: 'center',
                            }}
                        >
                            <div style={{
                                fontSize: 28, fontWeight: 700, color: m.color,
                                lineHeight: 1.1, marginBottom: 4, fontVariantNumeric: 'tabular-nums',
                                letterSpacing: '-0.02em',
                            }}>
                                {m.value}
                            </div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                                {m.label}
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* ── Modern Tab Navigation ── */}
            <div style={{
                display: 'flex',
                borderBottom: '1px solid var(--border)',
                background: 'var(--bg-primary)',
                overflowX: 'auto',
                flexShrink: 0,
            }}>
                {[
                    ['summary', 'Summary'],
                    ['skills', 'Skills'],
                    ['checklist', 'Match Checklist'],
                    ['report', 'Full Report'],
                ].map(([k, l]) => {
                    const active = tab === k
                    return (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTab(k)}
                            style={{
                                flex: '1 0 auto',
                                minWidth: 110,
                                padding: '13px 16px',
                                fontSize: 13.5,
                                fontWeight: active ? 600 : 500,
                                border: 'none',
                                background: 'none',
                                cursor: 'pointer',
                                color: active ? 'var(--brand)' : 'var(--text-muted)',
                                borderBottom: `2px solid ${active ? 'var(--brand)' : 'transparent'}`,
                                transition: 'color 150ms ease, border-color 150ms ease',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {l}
                        </button>
                    )
                })}
            </div>

            {/* ── Tab Content Area ── */}
            <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '24px 28px' }}>
                <AnimatePresence mode="wait">
                    <motion.div
                        key={tab}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                    >
                        {/* 1. SUMMARY TAB */}
                        {tab === 'summary' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                                {/* Honest Rule-Based Assessment Notice (No raw provider/token/countdown details) */}
                                {!isAiScreened && (
                                    <div style={{
                                        borderRadius: 12,
                                        background: 'var(--amber-soft)',
                                        border: '1px solid var(--amber-border)',
                                        padding: '14px 18px',
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        gap: 14, flexWrap: 'wrap',
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0, flex: '1 1 260px' }}>
                                            <div style={{
                                                width: 34, height: 34, borderRadius: 9,
                                                background: 'var(--bg-primary)', border: '1px solid var(--amber-border)',
                                                color: 'var(--amber)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                            }}>
                                                <AlertCircle size={17} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                                                    Rule-Based Assessment
                                                </div>
                                                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.5 }}>
                                                    AI evaluation was temporarily unavailable. This assessment uses the available rule-based scoring method.
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleRescreen}
                                            disabled={isRescreening}
                                            className="btn-primary"
                                            style={{ height: 36, padding: '0 14px', fontSize: 13, flexShrink: 0 }}
                                        >
                                            {isRescreening ? (
                                                <><RefreshCw size={14} className="animate-spin" /> Evaluating...</>
                                            ) : (
                                                <><Sparkles size={14} /> Run AI Evaluation</>
                                            )}
                                        </button>
                                    </div>
                                )}

                                {/* Structured Candidate Intelligence Cards */}
                                {currentCandidate.structuredSummary && (
                                    <div>
                                        {renderSummary(currentCandidate.structuredSummary)}
                                    </div>
                                )}

                                {/* Strengths & Gaps Quick Overview */}
                                {(strengths.length > 0 || gaps.length > 0) && (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                                        {strengths.length > 0 && (
                                            <div style={{
                                                background: 'var(--bg-primary)', borderRadius: 12,
                                                border: '1px solid var(--border)', padding: '16px 18px',
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                                                    <CheckCircle2 size={15} style={{ color: 'var(--emerald)' }} />
                                                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                                                        Core Strengths ({strengths.length})
                                                    </span>
                                                </div>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                                    {strengths.map((s, i) => (
                                                        <span key={i} style={{
                                                            fontSize: 12.5, padding: '4px 10px', borderRadius: 7,
                                                            background: 'var(--emerald-soft)', color: 'var(--emerald)',
                                                            border: '1px solid var(--emerald-border)', fontWeight: 500,
                                                        }}>
                                                            {s}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {gaps.length > 0 && (
                                            <div style={{
                                                background: 'var(--bg-primary)', borderRadius: 12,
                                                border: '1px solid var(--border)', padding: '16px 18px',
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                                                    <AlertCircle size={15} style={{ color: 'var(--rose)' }} />
                                                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                                                        Important Skill Gaps ({gaps.length})
                                                    </span>
                                                </div>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                                    {gaps.map((g, i) => (
                                                        <span key={i} style={{
                                                            fontSize: 12.5, padding: '4px 10px', borderRadius: 7,
                                                            background: 'var(--rose-soft)', color: 'var(--rose)',
                                                            border: '1px solid var(--rose-border)', fontWeight: 500,
                                                        }}>
                                                            {g}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 2. SKILLS TAB */}
                        {tab === 'skills' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                                {/* Overall Match Progress Bar */}
                                <div style={{
                                    background: 'var(--bg-secondary)', borderRadius: 12,
                                    border: '1px solid var(--border)', padding: '16px 18px',
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                        <span style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 600 }}>Overall Role Skill Match</span>
                                        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--emerald)', fontVariantNumeric: 'tabular-nums' }}>
                                            {score.toFixed(1)}%
                                        </span>
                                    </div>
                                    <div style={{ height: 8, background: 'var(--bg-tertiary)', borderRadius: 99, overflow: 'hidden' }}>
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                                            style={{ height: '100%', background: 'var(--emerald)', borderRadius: 99 }}
                                        />
                                    </div>
                                </div>

                                {/* Matched Skills */}
                                <div style={{
                                    background: 'var(--bg-primary)', borderRadius: 12,
                                    border: '1px solid var(--border)', padding: '18px 20px',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                        <CheckCircle2 size={16} style={{ color: 'var(--emerald)' }} />
                                        <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                                            Matched Skills ({strengths.length})
                                        </h3>
                                    </div>
                                    {strengths.length === 0 ? (
                                        <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>No matched skills recorded.</p>
                                    ) : (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                            {strengths.map((s, i) => (
                                                <motion.span
                                                    key={i}
                                                    whileHover={{ y: -1 }}
                                                    style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: 5,
                                                        fontSize: 12.5, padding: '5px 11px', borderRadius: 8,
                                                        background: 'var(--emerald-soft)', color: 'var(--emerald)',
                                                        border: '1px solid var(--emerald-border)', fontWeight: 600,
                                                    }}
                                                >
                                                    <Check size={12} strokeWidth={2.5} /> {s}
                                                </motion.span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Missing Skills / Gaps */}
                                <div style={{
                                    background: 'var(--bg-primary)', borderRadius: 12,
                                    border: '1px solid var(--border)', padding: '18px 20px',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                        <AlertCircle size={16} style={{ color: 'var(--rose)' }} />
                                        <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                                            Missing Skills / Gaps ({gaps.length})
                                        </h3>
                                    </div>
                                    {gaps.length === 0 ? (
                                        <p style={{ fontSize: 13.5, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                            No missing skills detected for this role.
                                        </p>
                                    ) : (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                            {gaps.map((g, i) => (
                                                <motion.span
                                                    key={i}
                                                    whileHover={{ y: -1 }}
                                                    style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: 5,
                                                        fontSize: 12.5, padding: '5px 11px', borderRadius: 8,
                                                        background: 'var(--rose-soft)', color: 'var(--rose)',
                                                        border: '1px solid var(--rose-border)', fontWeight: 600,
                                                    }}
                                                >
                                                    <X size={12} strokeWidth={2.5} /> {g}
                                                </motion.span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Additional / Bonus Skills (shown when actual data exists) */}
                                {bonusSkills.length > 0 && (
                                    <div style={{
                                        background: 'var(--bg-primary)', borderRadius: 12,
                                        border: '1px solid var(--border)', padding: '18px 20px',
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                            <Sparkles size={16} style={{ color: 'var(--violet)' }} />
                                            <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                                                Additional / Bonus Skills ({bonusSkills.length})
                                            </h3>
                                        </div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                            {bonusSkills.map((b, i) => (
                                                <motion.span
                                                    key={i}
                                                    whileHover={{ y: -1 }}
                                                    style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: 5,
                                                        fontSize: 12.5, padding: '5px 11px', borderRadius: 8,
                                                        background: 'var(--violet-soft)', color: 'var(--violet)',
                                                        border: '1px solid var(--violet-border)', fontWeight: 600,
                                                    }}
                                                >
                                                    {b}
                                                </motion.span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 3. MATCH CHECKLIST TAB (Responsive 2-col, zero horizontal clipping) */}
                        {tab === 'checklist' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%' }}>
                                <h3 style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                                    Job Description Requirements Evaluation
                                </h3>
                                {(() => {
                                    let checklist = []
                                    if (currentCandidate.requirementsChecklist) {
                                        try {
                                            const parsed = JSON.parse(currentCandidate.requirementsChecklist)
                                            if (Array.isArray(parsed)) {
                                                checklist = parsed
                                            } else if (parsed && typeof parsed === 'object') {
                                                const m = (parsed.matched || []).map(x => ({ requirement: x.required || x.skill || '', status: 'Matched' }))
                                                const g = (parsed.missing || []).map(x => ({ requirement: x.skill || x.required || '', status: 'Missing' }))
                                                checklist = [...m, ...g]
                                            }
                                        } catch (e) {
                                            console.error(e)
                                        }
                                    }
                                    if (checklist.length === 0) {
                                        return (
                                            <div className="card">
                                                <div className="empty-state" style={{ padding: '40px 24px' }}>
                                                    <div className="empty-state-title">Checklist data unavailable</div>
                                                    <p className="empty-state-desc" style={{ marginBottom: 0 }}>
                                                        Checklist data is not available for this screening report.
                                                    </p>
                                                </div>
                                            </div>
                                        )
                                    }
                                    const matched = checklist.filter(item => item.status === 'Matched')
                                    const missing = checklist.filter(item => item.status !== 'Matched')

                                    return (
                                        <div style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                                            gap: 20,
                                            width: '100%',
                                        }}>
                                            {/* LEFT: Matched Requirements */}
                                            <div style={{
                                                background: 'var(--bg-secondary)', borderRadius: 12,
                                                border: '1px solid var(--border)', padding: 16,
                                                display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0,
                                            }}>
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', gap: 7,
                                                    fontSize: 13.5, fontWeight: 600, color: 'var(--emerald)', marginBottom: 4,
                                                }}>
                                                    <CheckCircle2 size={16} /> Matched Requirements ({matched.length})
                                                </div>
                                                {matched.length === 0 ? (
                                                    <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                                        No matched requirements found.
                                                    </p>
                                                ) : (
                                                    matched.map((item, idx) => (
                                                        <div
                                                            key={idx}
                                                            style={{
                                                                padding: '10px 14px',
                                                                borderRadius: 10,
                                                                background: 'var(--emerald-soft)',
                                                                border: '1px solid var(--emerald-border)',
                                                                fontSize: 13.5,
                                                                color: 'var(--text-primary)',
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                gap: 10,
                                                                minWidth: 0,
                                                            }}
                                                        >
                                                            <Check size={15} strokeWidth={2.5} style={{ color: 'var(--emerald)', marginTop: 2, flexShrink: 0 }} />
                                                            <span style={{ fontWeight: 500, lineHeight: 1.45, wordBreak: 'break-word' }}>
                                                                {item.requirement}
                                                            </span>
                                                        </div>
                                                    ))
                                                )}
                                            </div>

                                            {/* RIGHT: Missing / Gaps */}
                                            <div style={{
                                                background: 'var(--bg-secondary)', borderRadius: 12,
                                                border: '1px solid var(--border)', padding: 16,
                                                display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0,
                                            }}>
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', gap: 7,
                                                    fontSize: 13.5, fontWeight: 600, color: 'var(--rose)', marginBottom: 4,
                                                }}>
                                                    <X size={16} strokeWidth={2.5} /> Missing / Gaps ({missing.length})
                                                </div>
                                                {missing.length === 0 ? (
                                                    <div style={{
                                                        padding: '24px 16px', borderRadius: 10,
                                                        background: 'var(--bg-primary)', border: '1px dashed var(--border)',
                                                        textAlign: 'center', fontSize: 13.5, color: 'var(--text-muted)',
                                                    }}>
                                                        No missing requirements detected.
                                                    </div>
                                                ) : (
                                                    missing.map((item, idx) => (
                                                        <div
                                                            key={idx}
                                                            style={{
                                                                padding: '10px 14px',
                                                                borderRadius: 10,
                                                                background: 'var(--rose-soft)',
                                                                border: '1px solid var(--rose-border)',
                                                                fontSize: 13.5,
                                                                color: 'var(--text-primary)',
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                gap: 10,
                                                                minWidth: 0,
                                                            }}
                                                        >
                                                            <X size={15} strokeWidth={2.5} style={{ color: 'var(--rose)', marginTop: 2, flexShrink: 0 }} />
                                                            <span style={{ fontWeight: 500, lineHeight: 1.45, wordBreak: 'break-word' }}>
                                                                {item.requirement}
                                                            </span>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    )
                                })()}
                            </div>
                        )}

                        {/* 4. FULL REPORT TAB (Properly Rendered Markdown Document) */}
                        {tab === 'report' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                                {/* Document Header Summary */}
                                <div style={{
                                    padding: '16px 20px', borderRadius: 12,
                                    background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                                    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12,
                                    fontSize: 13, color: 'var(--text-secondary)',
                                }}>
                                    <div>
                                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>CANDIDATE</div>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{currentCandidate.candidateName}</div>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>EMAIL</div>
                                        <div style={{ color: 'var(--text-primary)', wordBreak: 'break-all' }}>{currentCandidate.candidateEmail}</div>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>MATCH SCORE</div>
                                        <div style={{ fontWeight: 700, color: 'var(--emerald)' }}>{score.toFixed(1)}%</div>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>RANK &amp; CONFIDENCE</div>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                            #{currentCandidate.candidateRank || '—'} · <span style={{ color: 'var(--violet)' }}>{confidence}%</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Formatted Markdown Report Body */}
                                {currentCandidate.structuredSummary ? (
                                    <div style={{
                                        background: 'var(--bg-primary)', borderRadius: 12,
                                        border: '1px solid var(--border)', padding: '22px 26px',
                                        boxShadow: 'var(--shadow-sm)',
                                    }}>
                                        <div style={{
                                            display: 'flex', alignItems: 'center', gap: 8,
                                            paddingBottom: 12, marginBottom: 10, borderBottom: '1px solid var(--border)',
                                            fontSize: 13, fontWeight: 600, color: 'var(--text-muted)',
                                        }}>
                                            <FileText size={15} style={{ color: 'var(--brand)' }} />
                                            <span>Detailed Candidate Assessment Report</span>
                                        </div>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={REPORT_MD_COMPONENTS}>
                                            {normalizeReportMarkdown(currentCandidate.structuredSummary)}
                                        </ReactMarkdown>
                                    </div>
                                ) : (
                                    <p style={{ fontSize: 14, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                        No detailed report available for this candidate.
                                    </p>
                                )}
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </motion.div>

        {/* Single Invite Modal — opens above the drawer */}
        <AnimatePresence>
            {showSingleInvite && (
                <SingleInviteModal
                    candidate={currentCandidate}
                    jobTitle={jobTitle}
                    onClose={() => setShowSingle(false)}
                />
            )}
        </AnimatePresence>
    </>
    )
}

/* ── Single Candidate Invite Modal ── */
function SingleInviteModal({ candidate, jobTitle, onClose }) {
    const [interviewDate, setDate] = useState('')
    const [interviewTime, setTime] = useState('10:00')
    const [interviewMode, setMode] = useState('ONLINE')
    const [meetingLink, setLink]   = useState('')
    const [notes, setNotes]        = useState('')
    const [sent, setSent]          = useState(false)

    const sendMutation = useMutation({
        mutationFn: () => interviewApi.schedule({
            candidateEmail: candidate.candidateEmail,
            candidateName:  candidate.candidateName,
            jobTitle,
            interviewDate,
            interviewTime:  interviewTime + ':00',
            interviewMode,
            meetingLink:    (interviewMode === 'ONLINE' || interviewMode === 'HYBRID') ? meetingLink : null,
            notes,
            resumeId:       candidate.resumeId,
        }),
        onSuccess: () => setSent(true),
        onError:   () => toast.error('Failed to send invite. Please try again.'),
    })

    const hue         = candidate.candidateName?.charCodeAt(0) * 137.5 % 360 || 200
    const modeColors  = { ONLINE: '#6366f1', IN_PERSON: '#10b981', HYBRID: '#f59e0b' }
    const modeColor   = modeColors[interviewMode]

    return (
        <>
            <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 70, backdropFilter: 'blur(4px)' }}
                onClick={onClose}
            />
            <motion.div
                initial={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
                animate={{ scale: 1,    opacity: 1, x: '-50%', y: '-50%' }}
                exit={{   scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                style={{
                    position: 'fixed', top: '50%', left: '50%',
                    width: 'min(520px, 95vw)', maxHeight: '90vh',
                    background: 'var(--bg-primary)', borderRadius: 20,
                    border: '1px solid var(--border)', boxShadow: 'var(--shadow-xl)',
                    zIndex: 71, display: 'flex', flexDirection: 'column', overflow: 'hidden',
                }}
            >
                {/* Header */}
                <div style={{
                    padding: '18px 22px', borderBottom: '1px solid var(--border)',
                    background: 'var(--bg-tertiary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {/* Avatar */}
                        <div style={{
                            width: 40, height: 40, borderRadius: '50%',
                            background: 'var(--brand-soft)', border: '1px solid var(--border)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 15, fontWeight: 800, color: 'white',
                        }}>{(candidate.candidateName||'?').slice(0,2).toUpperCase()}</div>
                        <div>
                            <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>
                                {candidate.candidateName}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {candidate.candidateEmail} · {jobTitle}
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="btn-ghost" style={{ padding: 6 }}><X size={16}/></button>
                </div>

                {/* Body */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '22px' }}>
                    {!sent ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                            {/* Date & Time */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                                        📅 INTERVIEW DATE
                                    </label>
                                    <input
                                        type="date" value={interviewDate}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={e => setDate(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>🕐 TIME</label>
                                    <input
                                        type="time" value={interviewTime}
                                        onChange={e => setTime(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                            </div>

                            {/* Mode */}
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>INTERVIEW MODE</label>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    {[['ONLINE','💻 Online'],['IN_PERSON','🏢 In-Person'],['HYBRID','🔀 Hybrid']].map(([val, label]) => (
                                        <button key={val} onClick={() => setMode(val)}
                                            style={{
                                                flex: 1, padding: '9px 4px', borderRadius: 10, fontSize: 12, fontWeight: 700,
                                                cursor: 'pointer', transition: 'all 0.15s',
                                                border: interviewMode === val ? `2px solid ${modeColors[val]}` : '2px solid var(--border)',
                                                background: interviewMode === val ? `${modeColors[val]}15` : 'var(--bg-tertiary)',
                                                color: interviewMode === val ? modeColors[val] : 'var(--text-muted)',
                                            }}
                                        >{label}</button>
                                    ))}
                                </div>
                            </div>

                            {/* Meeting link */}
                            {(interviewMode === 'ONLINE' || interviewMode === 'HYBRID') && (
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>🔗 MEETING LINK (optional)</label>
                                    <input
                                        type="url" placeholder="https://meet.google.com/..."
                                        value={meetingLink} onChange={e => setLink(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                            )}

                            {/* Notes */}
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>📌 NOTES (optional)</label>
                                <textarea
                                    placeholder="e.g. Please bring your portfolio."
                                    value={notes} onChange={e => setNotes(e.target.value)}
                                    className="input" rows={2}
                                    style={{ width: '100%', resize: 'none', fontFamily: 'inherit' }}
                                />
                            </div>

                            {/* Email preview hint */}
                            <div style={{
                                padding: '12px 16px', borderRadius: 10,
                                background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)',
                                fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6,
                            }}>
                                ✉️ <strong>{candidate.candidateName}</strong> ko ek beautiful HTML email jaayega jisme
                                interview date, time, mode aur Confirm/Reschedule buttons honge.
                            </div>
                        </div>
                    ) : (
                        // Success state
                        <div style={{ textAlign: 'center', padding: '28px 0' }}>
                            <motion.div
                                initial={{ scale: 0 }} animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                                style={{
                                    width: 64, height: 64, borderRadius: '50%', margin: '0 auto 16px',
                                    background: 'linear-gradient(135deg,#10b981,#059669)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28,
                                }}
                            >✅</motion.div>
                            <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                                Invite Sent!
                            </h3>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                                Interview invitation email sent to<br/>
                                <strong style={{ color: '#10b981' }}>{candidate.candidateEmail}</strong>
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div style={{
                    padding: '14px 22px', borderTop: '1px solid var(--border)',
                    background: 'var(--bg-tertiary)', display: 'flex', justifyContent: 'flex-end', gap: 10,
                }}>
                    <button onClick={onClose} className="btn-secondary">Cancel</button>
                    {!sent && (
                        <button
                            onClick={() => {
                                if (!interviewDate) { toast.error('Please select a date'); return }
                                sendMutation.mutate()
                            }}
                            className="btn-primary"
                            disabled={sendMutation.isPending}
                            style={{ minWidth: 140 }}
                        >
                            {sendMutation.isPending
                                ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
                                : <><Send size={13} /> Send Interview Invite</>}
                        </button>
                    )}
                </div>
            </motion.div>
        </>
    )
}

/* ── Bulk Interview Invite Modal ── */
function BulkInviteModal({ ranked, jobTitle, onClose }) {
    const [topN, setTopN]             = useState(Math.min(3, ranked.length))
    const [interviewDate, setDate]    = useState('')
    const [interviewTime, setTime]    = useState('10:00')
    const [interviewMode, setMode]    = useState('ONLINE')
    const [meetingLink, setLink]      = useState('')
    const [notes, setNotes]           = useState('')
    const [step, setStep]             = useState(1)   // 1=config, 2=preview, 3=done
    const [schedules, setSchedules]   = useState({})  // { email: { date, time } }

    const shortlisted = ranked.slice(0, topN).filter(c => c.candidateEmail)
    const threshold   = ranked[topN - 1]?.matchScore?.toFixed(1) || '—'

    const sendMutation = useMutation({
        mutationFn: () => {
            const requests = shortlisted.map(c => ({
                candidateEmail: c.candidateEmail,
                candidateName:  c.candidateName,
                jobTitle,
                interviewDate:  schedules[c.candidateEmail]?.date || interviewDate,
                interviewTime:  (schedules[c.candidateEmail]?.time || interviewTime) + ':00',
                interviewMode,
                meetingLink:    (interviewMode === 'ONLINE' || interviewMode === 'HYBRID') ? meetingLink : null,
                notes,
                resumeId:       c.resumeId,
            }))
            return interviewApi.scheduleBulk(requests)
        },
        onSuccess: () => setStep(3),
        onError:   () => toast.error('Failed to send invites. Please try again.'),
    })

    const modeColors = { ONLINE: '#6366f1', IN_PERSON: '#10b981', HYBRID: '#f59e0b' }
    const modeColor  = modeColors[interviewMode]

    return (
        <>
            <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 60, backdropFilter: 'blur(4px)' }}
                onClick={onClose}
            />
            <motion.div
                initial={{ scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
                animate={{ scale: 1,    opacity: 1, x: '-50%', y: '-50%' }}
                exit={{   scale: 0.92, opacity: 0, x: '-50%', y: '-50%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                style={{
                    position: 'fixed', top: '50%', left: '50%',
                    width: 'min(640px, 95vw)', maxHeight: '90vh',
                    background: 'var(--bg-primary)', borderRadius: 20,
                    border: '1px solid var(--border)', boxShadow: 'var(--shadow-xl)',
                    zIndex: 61, display: 'flex', flexDirection: 'column', overflow: 'hidden',
                }}
            >
                {/* Modal Header */}
                <div style={{
                    padding: '20px 24px', borderBottom: '1px solid var(--border)',
                    background: 'var(--bg-tertiary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                            width: 40, height: 40, borderRadius: 12, background: 'var(--brand)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <Mail size={18} color="white" />
                        </div>
                        <div>
                            <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>Schedule Interview Invites</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Send professional email invitations to top candidates</div>
                        </div>
                    </div>
                    <button onClick={onClose} className="btn-ghost" style={{ padding: 6 }}><X size={16}/></button>
                </div>

                {/* Step indicator */}
                <div style={{ display: 'flex', padding: '14px 24px', gap: 8, borderBottom: '1px solid var(--border)', background: 'var(--bg-tertiary)' }}>
                    {['Configure', 'Preview', 'Done'].map((label, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                            <div style={{
                                width: 22, height: 22, borderRadius: '50%', fontSize: 11, fontWeight: 800,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: step > i ? 'var(--text-primary)' : step === i+1 ? 'rgba(99,102,241,0.15)' : 'var(--bg-tertiary)',
                                color: step > i ? 'white' : step === i+1 ? '#6366f1' : 'var(--text-muted)',
                                border: step === i+1 ? '2px solid #6366f1' : '2px solid transparent',
                            }}>{step > i+1 ? '✓' : i+1}</div>
                            <span style={{ fontSize: 12, fontWeight: 600, color: step === i+1 ? '#6366f1' : 'var(--text-muted)' }}>{label}</span>
                            {i < 2 && <div style={{ flex: 1, height: 1, background: step > i+1 ? '#6366f1' : 'var(--border)', marginLeft: 4 }} />}
                        </div>
                    ))}
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>

                    {/* STEP 1 — Configure */}
                    {step === 1 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                            {/* Top-N slider */}
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: 10 }}>
                                    <Users size={14} style={{ display:'inline', marginRight: 6 }} />
                                    Invite Top Candidates
                                </label>
                                <div style={{
                                    background: 'var(--bg-tertiary)',
                                    border: '1px solid rgba(99,102,241,0.2)', borderRadius: 14, padding: '16px 20px',
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Number of candidates:</span>
                                        <span style={{ fontSize: 28, fontWeight: 800, color: '#6366f1' }}>{topN}</span>
                                    </div>
                                    <input
                                        type="range" min={1} max={ranked.length}
                                        value={topN} onChange={e => setTopN(Number(e.target.value))}
                                        style={{ width: '100%', accentColor: '#6366f1' }}
                                    />
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                                        <span>1</span>
                                        <span style={{ color: '#6366f1', fontWeight: 700 }}>Min score: {threshold}%</span>
                                        <span>{ranked.length}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Date & Time */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                                        <Calendar size={12} style={{ display:'inline', marginRight: 4 }} />DEFAULT DATE
                                    </label>
                                    <input
                                        type="date" value={interviewDate}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={e => setDate(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>🕐 DEFAULT TIME</label>
                                    <input
                                        type="time" value={interviewTime}
                                        onChange={e => setTime(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                            </div>

                            {/* Mode */}
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>INTERVIEW MODE</label>
                                <div style={{ display: 'flex', gap: 10 }}>
                                    {[['ONLINE','💻 Online'],['IN_PERSON','🏢 In-Person'],['HYBRID','🔀 Hybrid']].map(([val, label]) => (
                                        <button
                                            key={val} onClick={() => setMode(val)}
                                            style={{
                                                flex: 1, padding: '10px 6px', borderRadius: 10, fontSize: 12, fontWeight: 700,
                                                cursor: 'pointer', transition: 'all 0.15s',
                                                border: interviewMode === val ? `2px solid ${modeColors[val]}` : '2px solid var(--border)',
                                                background: interviewMode === val ? `${modeColors[val]}15` : 'var(--bg-tertiary)',
                                                color: interviewMode === val ? modeColors[val] : 'var(--text-muted)',
                                            }}
                                        >{label}</button>
                                    ))}
                                </div>
                            </div>

                            {/* Meeting Link */}
                            {interviewMode === 'ONLINE' || interviewMode === 'HYBRID' ? (
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>🔗 MEETING LINK (optional)</label>
                                    <input
                                        type="url" placeholder="https://meet.google.com/..."
                                        value={meetingLink} onChange={e => setLink(e.target.value)}
                                        className="input" style={{ width: '100%' }}
                                    />
                                </div>
                            ) : null}

                            {/* Notes */}
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>📌 NOTES FOR CANDIDATES (optional)</label>
                                <textarea
                                    placeholder="e.g. Please bring your ID. Dress formally."
                                    value={notes} onChange={e => setNotes(e.target.value)}
                                    className="input" rows={2}
                                    style={{ width: '100%', resize: 'none', fontFamily: 'inherit' }}
                                />
                            </div>
                        </div>
                    )}

                    {/* STEP 2 — Preview */}
                    {step === 2 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div style={{
                                padding: '14px 16px', borderRadius: 12,
                                background: 'var(--bg-tertiary)',
                                border: '1px solid rgba(99,102,241,0.2)',
                                display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 4,
                            }}>
                                <div style={{ textAlign: 'center' }}>
                                    <div style={{ fontSize: 22, fontWeight: 800, color: '#6366f1' }}>{shortlisted.length}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>CANDIDATES</div>
                                </div>
                                <div style={{ textAlign: 'center' }}>
                                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>{interviewDate || 'Not set'}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>DEFAULT DATE</div>
                                </div>
                                <div style={{ textAlign: 'center' }}>
                                    <div style={{ fontSize: 14, fontWeight: 800, color: modeColor }}>
                                        {interviewMode === 'ONLINE' ? '💻' : interviewMode === 'IN_PERSON' ? '🏢' : '🔀'} {interviewMode.replace('_',' ')}
                                    </div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>MODE</div>
                                </div>
                            </div>

                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                                <span>CANDIDATES WHO WILL RECEIVE INVITES:</span>
                                <span>ADJUST INDIVIDUAL TIMES BELOW 👇</span>
                            </div>
                            {shortlisted.map((c, i) => {
                                const cDate = schedules[c.candidateEmail]?.date || interviewDate
                                const cTime = schedules[c.candidateEmail]?.time || interviewTime
                                
                                const updateSchedule = (field, val) => {
                                    setSchedules(prev => ({
                                        ...prev,
                                        [c.candidateEmail]: {
                                            date: prev[c.candidateEmail]?.date || interviewDate,
                                            time: prev[c.candidateEmail]?.time || interviewTime,
                                            [field]: val
                                        }
                                    }))
                                }

                                return (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 12,
                                    padding: '12px 14px', borderRadius: 10,
                                    background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                                }}>
                                    <div style={{
                                        width: 34, height: 34, borderRadius: '50%', flexShrink: 0, fontSize: 13,
                                        background: 'var(--brand-soft)', border: '1px solid var(--border)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'white',
                                    }}>{(c.candidateName||'?').slice(0,2).toUpperCase()}</div>
                                    <div style={{ flex: 1, minWidth: 150 }}>
                                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{c.candidateName} <span style={{fontSize:10, color:'var(--text-muted)'}}>(#{i+1})</span></div>
                                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.candidateEmail}</div>
                                    </div>
                                    
                                    {/* Individual Pickers */}
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <input 
                                            type="date" 
                                            value={cDate} 
                                            min={new Date().toISOString().split('T')[0]}
                                            onChange={e => updateSchedule('date', e.target.value)}
                                            style={{ padding: '4px 8px', fontSize: 11, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                                        />
                                        <input 
                                            type="time" 
                                            value={cTime} 
                                            onChange={e => updateSchedule('time', e.target.value)}
                                            style={{ padding: '4px 8px', fontSize: 11, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                                        />
                                    </div>
                                </div>
                            )})}
                        </div>
                    )}

                    {/* STEP 3 — Done */}
                    {step === 3 && (
                        <div style={{ textAlign: 'center', padding: '32px 0' }}>
                            <motion.div
                                initial={{ scale: 0 }} animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                                style={{
                                    width: 72, height: 72, borderRadius: '50%', margin: '0 auto 20px',
                                    background: 'linear-gradient(135deg,#10b981,#059669)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32,
                                }}
                            >✅</motion.div>
                            <h3 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                                Invites Sent Successfully!
                            </h3>
                            <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                                <strong style={{ color: '#10b981' }}>{shortlisted.length} candidates</strong> have been sent
                                professional interview invitation emails.
                                <br/>They will receive a confirmation link in their inbox.
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer actions */}
                {step !== 3 && (
                    <div style={{
                        padding: '16px 24px', borderTop: '1px solid var(--border)',
                        display: 'flex', gap: 10, justifyContent: 'flex-end',
                        background: 'var(--bg-tertiary)',
                    }}>
                        {step === 2 && (
                            <button onClick={() => setStep(1)} className="btn-secondary">
                                ← Back
                            </button>
                        )}
                        {step === 1 && (
                            <button
                                onClick={() => {
                                    if (!interviewDate) { toast.error('Please select interview date'); return }
                                    if (shortlisted.length === 0) { toast.error('No candidates with email found'); return }
                                    setStep(2)
                                }}
                                className="btn-primary"
                            >
                                Preview Invites ({shortlisted.length}) →
                            </button>
                        )}
                        {step === 2 && (
                            <button
                                onClick={() => sendMutation.mutate()}
                                className="btn-primary"
                                disabled={sendMutation.isPending}
                                style={{ minWidth: 160 }}
                            >
                                {sendMutation.isPending
                                    ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
                                    : <><Send size={14} /> Send {shortlisted.length} Invites</>}
                            </button>
                        )}
                    </div>
                )}
                {step === 3 && (
                    <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--bg-tertiary)', textAlign: 'center' }}>
                        <button onClick={onClose} className="btn-primary">Close</button>
                    </div>
                )}
            </motion.div>
        </>
    )
}

export default function RankingPage() {
    const { jobId: paramJobId }           = useParams()
    const { recruiterId }                 = useAuthStore()
    const [selectedJobId, setSelectedJobId] = useState(paramJobId || '')
    const [selectedCandidate, setSelected]  = useState(null)
    const [showInviteModal, setShowInviteModal] = useState(false)
    const [page, setPage]                       = useState(1)
    const [pageSize, setPageSize]               = useState(10)

    const { data: jobsRes } = useQuery({
        queryKey: ['jobs', recruiterId],
        queryFn: () => jobsApi.getByRecruiter(recruiterId),
        enabled: !!recruiterId,
    })
    const jobs = jobsRes?.data || []

    useEffect(() => {
        if (!selectedJobId && jobs.length > 0) setSelectedJobId(jobs[0].id)
    }, [jobs])

    useEffect(() => {
        setPage(1)
    }, [selectedJobId])

    const { data: rankRes, isLoading, refetch } = useQuery({
        queryKey: ['ranking', selectedJobId],
        queryFn: () => rankingApi.getRanked(selectedJobId),
        enabled: !!selectedJobId,
    })

    const ranked      = rankRes?.data || []
    const selectedJob = jobs.find(j => j.id === selectedJobId)

    return (
        <div>
            {/* Page header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Rankings</h1>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                            {ranked.length} candidate{ranked.length !== 1 ? 's' : ''} ranked for{' '}
                            <strong style={{ color: 'var(--text-primary)' }}>{selectedJob?.title || '...'}</strong>
                        </span>
                        {selectedJob?.employmentType && (
                            <span style={{
                                fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 700,
                                background: selectedJob.employmentType.toLowerCase().includes('intern') ? 'rgba(245,158,11,0.1)' : 'rgba(139,92,246,0.1)',
                                color: selectedJob.employmentType.toLowerCase().includes('intern') ? '#f59e0b' : '#8b5cf6',
                                border: selectedJob.employmentType.toLowerCase().includes('intern') ? '1px solid rgba(245,158,11,0.25)' : '1px solid rgba(139,92,246,0.25)',
                            }}>
                                {selectedJob.employmentType}
                            </span>
                        )}
                        {selectedJob?.workMode && (
                            <span style={{
                                fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600,
                                background: 'rgba(37,99,235,0.08)', color: '#2563eb',
                                border: '1px solid rgba(37,99,235,0.2)',
                            }}>
                                {selectedJob.workMode}
                            </span>
                        )}
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    {ranked.length > 0 && (
                        <motion.button
                            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                            onClick={() => setShowInviteModal(true)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                padding: '9px 18px', borderRadius: 10, fontSize: 13, fontWeight: 700,
                                border: 'none', cursor: 'pointer',
                                background: 'var(--brand)',
                                color: 'white', boxShadow: '0 4px 14px rgba(99,102,241,0.4)',
                            }}
                        >
                            <Mail size={15} /> Schedule Interview Invites
                        </motion.button>
                    )}
                    <button onClick={() => refetch()} className="btn-secondary">
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>
            </div>

            {/* Job selector */}
            <div style={{ marginBottom: 24 }}>
                <label className="label">Select job position</label>
                <div style={{ position: 'relative', maxWidth: 440 }}>
                    <select
                        value={selectedJobId}
                        onChange={e => { setSelectedJobId(e.target.value); setSelected(null) }}
                        className="input"
                        style={{ paddingRight: 36, appearance: 'none', cursor: 'pointer' }}
                    >
                        <option value="">Select a job...</option>
                        {jobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
                    </select>
                    <ChevronDown size={14} style={{
                        position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                        pointerEvents: 'none', color: 'var(--text-muted)',
                    }} />
                </div>
            </div>

            {/* Top 3 podium — only if 3+ candidates */}
            {ranked.length >= 3 && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
                    {[1, 0, 2].map(pos => {
                        const c     = ranked[pos]
                        const score = c?.matchScore || 0
                        const isTop = pos === 0
                        const podium = pos === 0
                            ? { color: 'var(--amber)', bg: 'var(--amber-soft)', border: 'var(--amber-border)', label: '🥇 1ST' }
                            : pos === 1
                                ? { color: 'var(--text-secondary)', bg: 'var(--bg-secondary)', border: 'var(--border-strong)', label: '🥈 2ND' }
                                : { color: '#c2410c', bg: 'rgba(234,88,12,0.08)', border: 'rgba(234,88,12,0.28)', label: '🥉 3RD' }
                        const avatarTone = AVATAR_TONES[pos % AVATAR_TONES.length]
                        return (
                            <motion.div
                                key={pos}
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: pos === 0 ? 0.1 : pos === 1 ? 0 : 0.15 }}
                                className="card"
                                style={{
                                    padding: '20px 16px', textAlign: 'center', cursor: 'pointer',
                                    border: `1px solid ${podium.border}`,
                                    borderTop: isTop ? '3px solid var(--amber)' : `1px solid ${podium.border}`,
                                    background: podium.bg,
                                    marginTop: isTop ? 0 : 12,
                                }}
                                onClick={() => setSelected(c === selectedCandidate ? null : c)}
                                whileHover={{ y: -4, boxShadow: 'var(--shadow-md)' }}
                            >
                                <div style={{ fontSize: 11, fontWeight: 700, color: podium.color, marginBottom: 10, letterSpacing: '0.05em' }}>
                                    {podium.label}
                                </div>
                                <div style={{
                                    width: 44, height: 44, borderRadius: '50%', margin: '0 auto 10px',
                                    background: avatarTone.bg, border: `1px solid ${avatarTone.border}`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: 15, fontWeight: 700, color: avatarTone.color,
                                }}>
                                    {(c?.candidateName || '?').slice(0, 2).toUpperCase()}
                                </div>
                                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {c?.candidateName || 'Unknown'}
                                </div>
                                <div style={{ fontSize: 17, fontWeight: 800, color: podium.color, fontVariantNumeric: 'tabular-nums' }}>
                                    {score.toFixed(1)}%
                                </div>
                            </motion.div>
                        )
                    })}
                </div>
            )}

            {/* State: no job selected */}
            {!selectedJobId ? (
                <div style={{ textAlign: 'center', padding: '56px 0' }}>
                    <div style={{
                        width: 56, height: 56, borderRadius: 16, margin: '0 auto 16px',
                        background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                        <TrendingUp size={24} style={{ color: 'var(--text-faint)' }} />
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Select a job to view candidate rankings</p>
                </div>
            ) : isLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="card" style={{ padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center' }}>
                            <div className="skeleton" style={{ width: 34, height: 34, borderRadius: '50%' }} />
                            <div style={{ flex: 1 }}>
                                <div className="skeleton" style={{ height: 13, width: '30%', marginBottom: 6, borderRadius: 6 }} />
                                <div className="skeleton" style={{ height: 11, width: '20%', borderRadius: 6 }} />
                            </div>
                            <div className="skeleton" style={{ height: 6, width: 72, borderRadius: 99 }} />
                        </div>
                    ))}
                </div>
            ) : ranked.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state-icon" style={{ background: 'var(--amber-soft)', border: '1px solid var(--amber-border)' }}>
                            <Award size={24} style={{ color: 'var(--amber)' }} />
                        </div>
                        <h3 className="empty-state-title">No candidates ranked yet</h3>
                        <p className="empty-state-desc" style={{ marginBottom: 0 }}>
                            Upload resumes and they will be automatically screened and ranked by AI.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="card" style={{ overflow: 'hidden' }}>
                    {/* Table header */}
                    <div style={{
                        display: 'grid', gridTemplateColumns: '48px 2fr 2fr 160px 80px',
                        gap: 12, padding: '10px 16px',
                        borderBottom: '1px solid var(--border)', background: 'var(--bg-tertiary)',
                    }}>
                        {['#', 'Candidate', 'Email', 'Score', ''].map((h, i) => (
                            <span key={i} style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',  }}>{h}</span>
                        ))}
                    </div>

                    {ranked.slice((page - 1) * pageSize, page * pageSize).map((c, idx) => {
                        const globalIdx = (page - 1) * pageSize + idx
                        const score     = c.matchScore || 0
                        const isSelected = selectedCandidate?.resumeId === c.resumeId
                        const avatarTone = AVATAR_TONES[globalIdx % AVATAR_TONES.length]
                        return (
                            <motion.div
                                key={c.resumeId || idx}
                                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.03 }}
                                style={{
                                    display: 'grid', gridTemplateColumns: '48px 2fr 2fr 160px 80px',
                                    gap: 12, padding: '14px 16px',
                                    borderBottom: idx < pageSize - 1 ? '1px solid var(--border)' : 'none',
                                    alignItems: 'center', cursor: 'pointer',
                                    background: isSelected ? 'var(--brand-soft)' : 'transparent',
                                    transition: 'background 0.15s',
                                }}
                                onClick={() => setSelected(isSelected ? null : c)}
                                onMouseEnter={e => !isSelected && (e.currentTarget.style.background = 'var(--bg-secondary)')}
                                onMouseLeave={e => !isSelected && (e.currentTarget.style.background = 'transparent')}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <RankBadge rank={globalIdx} />
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div style={{
                                        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                                        background: avatarTone.bg, border: `1px solid ${avatarTone.border}`,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 12, fontWeight: 700, color: avatarTone.color,
                                    }}>
                                        {(c.candidateName || '?').slice(0, 2).toUpperCase()}
                                    </div>
                                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                                        {c.candidateName || 'Unknown'}
                                    </span>
                                </div>
                                <span style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {c.candidateEmail || '—'}
                                </span>
                                <ScoreBar score={score} />
                                <span style={{
                                    fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 20, textAlign: 'center',
                                    background: isSelected ? 'rgba(37,99,235,0.12)' : 'var(--bg-tertiary)',
                                    color: isSelected ? '#2563eb' : 'var(--text-muted)',
                                    border: isSelected ? '1px solid rgba(37,99,235,0.2)' : '1px solid var(--border)',
                                }}>
                                    {isSelected ? 'Open ↗' : 'Details'}
                                </span>
                            </motion.div>
                        )
                    })}
                </div>
            )}

            {ranked.length > 0 && (
                <Pagination
                    currentPage={page}
                    totalItems={ranked.length}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                    itemName="ranked candidates"
                />
            )}

            {/* Candidate drawer + overlay */}
            <AnimatePresence>
                {selectedCandidate && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)', zIndex: 49, backdropFilter: 'blur(2px)' }}
                            onClick={() => setSelected(null)}
                        />
                        <CandidateDrawer
                            candidate={selectedCandidate}
                            onClose={() => setSelected(null)}
                            jobId={selectedJobId}
                            jobTitle={selectedJob?.title || 'the position'}
                            onRefetch={refetch}
                        />
                    </>
                )}
            </AnimatePresence>

            {/* Bulk Interview Invite Modal */}
            <AnimatePresence>
                {showInviteModal && (
                    <BulkInviteModal
                        ranked={ranked}
                        jobTitle={selectedJob?.title || 'the position'}
                        onClose={() => setShowInviteModal(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    )
}