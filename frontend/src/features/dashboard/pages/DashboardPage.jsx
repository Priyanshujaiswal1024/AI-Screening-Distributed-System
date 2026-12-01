import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useQuery, useQueries } from '@tanstack/react-query'
import {
    Briefcase, ArrowRight, Plus, UploadCloud, TrendingUp, Clock, FileText, Sparkles,
} from 'lucide-react'
import { useAuthStore } from '../../../shared/store/authStore'
import { jobsApi } from '../../jobs/api/jobsApi'
import { resumesApi } from '../../resumes/api/resumesApi'
import { rankingApi } from '../../ranking/api/rankingApi'
import { settingsApi } from '../../settings/api/settngsApi'
import CandidateSplitModal from '../../../shared/components/CandidateSplitModal'

function toTitleCase(str) {
    if (!str) return 'Unknown'
    return String(str)
        .trim()
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
}

function getScoreColor(score) {
    if (score >= 70) return '#15803D'
    if (score < 40) return '#B91C1C'
    return 'var(--text-primary)'
}

function getTimeGreeting(date) {
    const h = date.getHours()
    if (h >= 5 && h < 12) return 'Good morning'
    if (h >= 12 && h < 17) return 'Good afternoon'
    if (h >= 17 && h < 21) return 'Good evening'
    return 'Good night'
}

const STATUS_DOT = {
    UPLOADED: { label: 'Uploaded', color: 'var(--brand)',   bg: 'var(--brand-soft)' },
    PARSED:   { label: 'Parsed',   color: 'var(--violet)',  bg: 'var(--violet-soft)' },
    SCREENED: { label: 'Screened', color: 'var(--emerald)', bg: 'var(--emerald-soft)' },
    FAILED:   { label: 'Failed',   color: 'var(--rose)',    bg: 'var(--rose-soft)' },
}

const AVATAR_TONES = [
    { bg: 'var(--brand-soft)',  color: 'var(--brand)' },
    { bg: 'var(--violet-soft)', color: 'var(--violet)' },
    { bg: 'var(--teal-soft)',   color: 'var(--teal)' },
    { bg: 'var(--emerald-soft)', color: 'var(--emerald)' },
]

/* ── Stat Card (Cobalt & Slate) ── */
function StatCard({ label, value, note, icon: Icon, accent = 'var(--brand)', iconBg = 'var(--brand-soft)' }) {
    return (
        <div className="card" style={{ padding: '20px 22px', borderTop: `3px solid ${accent}` }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-muted)', letterSpacing: '0.01em' }}>{label}</div>
                {Icon && (
                    <div style={{
                        width: 34, height: 34, borderRadius: 9,
                        background: iconBg, color: accent,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <Icon size={16} strokeWidth={1.75} />
                    </div>
                )}
            </div>
            <div className="stat-number">{value}</div>
            {note && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10, fontVariantNumeric: 'tabular-nums' }}>
                    {note}
                </div>
            )}
        </div>
    )
}

/* ── Quick Action ── */
function QuickAction({ icon: Icon, label, desc, to, accent = 'var(--brand)', iconBg = 'var(--brand-soft)' }) {
    const navigate = useNavigate()
    return (
        <button
            onClick={() => navigate(to)}
            className="card-hover"
            style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 16px', borderRadius: 12, cursor: 'pointer', width: '100%',
                background: 'var(--bg-primary)', border: '1px solid var(--border)',
                transition: 'all 150ms cubic-bezier(0.22, 1, 0.36, 1)',
                textAlign: 'left',
            }}
        >
            <div style={{
                width: 34, height: 34, borderRadius: 8,
                background: iconBg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
            }}>
                <Icon size={16} strokeWidth={1.75} style={{ color: accent }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>{label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>
            </div>
            <ArrowRight size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        </button>
    )
}

export default function DashboardPage() {
    const { recruiterId, userId, email, fullName } = useAuthStore()
    const navigate = useNavigate()
    const [now, setNow] = useState(() => new Date())

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30_000)
        return () => clearInterval(timer)
    }, [])

    const { data: profileRes } = useQuery({
        queryKey: ['profile', userId, email],
        queryFn: () => settingsApi.getProfileWithFallback(userId, email),
        enabled: !!(userId || email),
        retry: false,
    })

    const recruiterName = profileRes?.data?.fullName?.trim() || fullName?.trim() || email?.split('@')[0] || 'Recruiter'
    const greeting = getTimeGreeting(now)
    const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

    const { data: jobsRes } = useQuery({
        queryKey: ['jobs', recruiterId],
        queryFn: () => jobsApi.getByRecruiter(recruiterId),
        enabled: !!recruiterId,
    })
    const { data: resumesRes } = useQuery({
        queryKey: ['resumes', recruiterId],
        queryFn: () => resumesApi.getByRecruiter(recruiterId),
        enabled: !!recruiterId,
    })

    const jobs          = jobsRes?.data    || []
    const resumes       = resumesRes?.data || []
    const screenedCount = resumes.filter(r => r.status === 'SCREENED').length
    const parsedCount   = resumes.filter(r => ['PARSED', 'SCREENED'].includes(r.status)).length

    const [selectedResume, setSelectedResume] = useState(null)

    const rankingQueries = useQueries({
        queries: jobs.slice(0, 10).map((j) => ({
            queryKey: ['ranking', j.id],
            queryFn: () => rankingApi.getRanked(j.id),
            enabled: !!j.id,
            staleTime: 60_000,
        })),
    })

    const bestMatchByResumeId = useMemo(() => {
        const map = new Map()
        for (const q of rankingQueries) {
            const raw = q.data?.data
            const list = Array.isArray(raw) ? raw : (raw?.rankings || [])
            for (const c of list) {
                if (!c?.resumeId) continue
                const existing = map.get(c.resumeId)
                const score = Number(c.matchScore ?? 0)
                if (!existing || score > Number(existing.matchScore ?? 0)) {
                    map.set(c.resumeId, c)
                }
            }
        }
        return map
    }, [rankingQueries])

    const STATS = [
        { label: 'Active positions', value: jobs.length,    note: 'Open job descriptions',      icon: Briefcase, accent: 'var(--brand)',   iconBg: 'var(--brand-soft)' },
        { label: 'Total resumes',    value: resumes.length, note: `${screenedCount} screened`,  icon: FileText,  accent: 'var(--emerald)', iconBg: 'var(--emerald-soft)' },
        { label: 'Parsed & indexed', value: parsedCount,    note: 'Ready for semantic search',  icon: Sparkles,  accent: 'var(--violet)',  iconBg: 'var(--violet-soft)' },
    ]

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
            {/* Header */}
            <div className="page-header">
                <div>
                    <div style={{
                        display: 'inline-flex', alignItems: 'center', gap: 8,
                        fontSize: 12, fontWeight: 600, color: 'var(--brand)', marginBottom: 6,
                        letterSpacing: '0.01em',
                    }}>
                        <span>{greeting}</span>
                        <span style={{ color: 'var(--border-strong)' }}>·</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', fontWeight: 400 }}>
                            <Clock size={12} strokeWidth={1.5} />
                            {timeLabel}
                        </span>
                    </div>
                    <h1 className="page-title">Hi, {recruiterName}</h1>
                    <p className="page-subtitle">
                        Pipeline overview — active roles, ingested resumes, and screening status
                    </p>
                </div>
                <button onClick={() => navigate('/analytics')} className="btn-primary">
                    View analytics <ArrowRight size={15} strokeWidth={1.75} />
                </button>
            </div>

            {/* Stat cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
                {STATS.map(s => <StatCard key={s.label} {...s} />)}
            </div>

            {/* Main 2-column section */}
            <div className="dashboard-main-grid">

                {/* Recent Jobs */}
                <div className="card" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                        <div>
                            <div className="section-heading">Recent jobs</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                                {jobs.length} active position{jobs.length !== 1 ? 's' : ''}
                            </div>
                        </div>
                        <button
                            onClick={() => navigate('/jobs')}
                            className="btn-ghost"
                            style={{ fontSize: 12.5, padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                        >
                            View all <ArrowRight size={13} strokeWidth={1.5} />
                        </button>
                    </div>

                    {jobs.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '32px 0' }}>
                            <Briefcase size={24} strokeWidth={1.5} style={{ color: 'var(--text-muted)', margin: '0 auto 12px' }} />
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>No jobs posted yet</p>
                            <button onClick={() => navigate('/jobs')} className="btn-primary">
                                <Plus size={16} strokeWidth={1.5} /> Post first job
                            </button>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {jobs.slice(0, 5).map((job, idx) => (
                                <button
                                    key={job.id}
                                    onClick={() => navigate(`/ranking/${job.id}`)}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 12,
                                        height: 48, padding: '0 12px', borderRadius: 8,
                                        border: 'none',
                                        borderBottom: idx < Math.min(jobs.length, 5) - 1 ? '1px solid var(--border)' : 'none',
                                        background: 'transparent',
                                        width: '100%', textAlign: 'left', cursor: 'pointer',
                                        color: 'inherit',
                                        transition: 'background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)',
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'var(--brand-soft)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >
                                    <div style={{
                                        width: 28, height: 28, borderRadius: 7,
                                        background: 'var(--brand-soft)', color: 'var(--brand)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0,
                                    }}>
                                        <Briefcase size={14} strokeWidth={1.75} />
                                    </div>
                                    <span style={{
                                        flex: 1, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                    }}>
                                        {job.title}
                                    </span>
                                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                                        {job.minExperienceYears}y · {job.keySkills?.length || 0} skills
                                    </span>
                                    <ArrowRight size={14} strokeWidth={1.5} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Quick actions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>
                        Actions
                    </div>
                    <QuickAction icon={Plus}        label="Post a new job" desc="Create a job description"      to="/jobs"    accent="var(--brand)"   iconBg="var(--brand-soft)" />
                    <QuickAction icon={UploadCloud} label="Upload resumes" desc="Run the ingestion pipeline"    to="/resumes" accent="var(--violet)"  iconBg="var(--violet-soft)" />
                    <QuickAction icon={TrendingUp}  label="View rankings"  desc="Inspect candidate shortlists"  to="/ranking" accent="var(--teal)"    iconBg="var(--teal-soft)" />
                </div>
            </div>

            {/* Recent resumes */}
            {resumes.length > 0 && (
                <div className="card" style={{ marginTop: 24, padding: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                        <div>
                            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>Recent resumes</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                                {resumes.length} total
                            </div>
                        </div>
                        <button
                            onClick={() => navigate('/resumes')}
                            className="btn-ghost"
                            style={{ fontSize: 13, padding: '4px 8px' }}
                        >
                            View all <ArrowRight size={14} strokeWidth={1.5} />
                        </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
                        {resumes.slice(0, 8).map((r, idx) => {
                            const bestMatch = bestMatchByResumeId.get(r.id)
                            const score = bestMatch?.matchScore != null
                                ? Number(bestMatch.matchScore)
                                : (r.matchScore != null ? Number(r.matchScore) : null)
                            const tone = AVATAR_TONES[idx % AVATAR_TONES.length]
                            const initials = (r.candidateName || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
                            return (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => setSelectedResume(r)}
                                    style={{
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                                        padding: '10px 12px', borderRadius: 10,
                                        background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                                        width: '100%', textAlign: 'left', cursor: 'pointer',
                                        transition: 'background-color 150ms ease, border-color 150ms ease',
                                    }}
                                    onMouseEnter={e => {
                                        e.currentTarget.style.background = 'var(--bg-secondary)'
                                        e.currentTarget.style.borderColor = 'var(--border-strong)'
                                    }}
                                    onMouseLeave={e => {
                                        e.currentTarget.style.background = 'var(--bg-tertiary)'
                                        e.currentTarget.style.borderColor = 'var(--border)'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                        <div style={{
                                            width: 30, height: 30, borderRadius: '50%',
                                            background: tone.bg, color: tone.color,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 11, fontWeight: 600, flexShrink: 0,
                                        }}>
                                            {initials}
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{
                                                fontSize: 13, fontWeight: 600, color: 'var(--text-primary)',
                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            }}>
                                                {toTitleCase(r.candidateName)}
                                            </div>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {r.candidateEmail || 'No email'}
                                            </div>
                                        </div>
                                    </div>
                                    <span style={{
                                        fontSize: 13,
                                        fontWeight: 700,
                                        fontVariantNumeric: 'tabular-nums',
                                        color: score !== null ? getScoreColor(score) : 'var(--text-muted)',
                                        flexShrink: 0,
                                    }}>
                                        {score !== null ? `${score.toFixed(1)}%` : '—'}
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </div>
            )}

            <CandidateSplitModal
                open={!!selectedResume}
                onClose={() => setSelectedResume(null)}
                resume={selectedResume}
                candidate={selectedResume ? bestMatchByResumeId.get(selectedResume.id) : null}
                jobId={selectedResume ? bestMatchByResumeId.get(selectedResume.id)?.jobDescriptionId : ''}
                jobs={jobs}
            />
        </motion.div>
    )
}
