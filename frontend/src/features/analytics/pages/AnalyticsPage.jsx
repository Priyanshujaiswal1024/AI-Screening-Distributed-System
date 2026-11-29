import React from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import {
    AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { useAuthStore } from '../../../shared/store/authStore'
import { jobsApi } from '../../jobs/api/jobsApi'
import { resumesApi } from '../../resumes/api/resumesApi'

const STATUS_META = {
    SCREENED: { label: 'Screened', dot: 'var(--emerald)' },
    PARSED:   { label: 'Parsed',   dot: 'var(--brand)' },
    UPLOADED: { label: 'Uploaded', dot: 'var(--amber)' },
    FAILED:   { label: 'Failed',   dot: 'var(--rose)' },
}

/* ── Custom telemetry tooltip ── */
function TelemetryTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null
    return (
        <div style={{
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            padding: '8px 12px',
            boxShadow: 'var(--shadow-md)',
            fontSize: 12,
        }}>
            {label && (
                <div style={{ fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>
                    {label}
                </div>
            )}
            {payload.map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                    <span>{p.name}:</span>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                        {p.value}
                    </span>
                </div>
            ))}
        </div>
    )
}

export default function AnalyticsPage() {
    const { recruiterId } = useAuthStore()

    const { data: jobsRes }    = useQuery({ queryKey: ['jobs',    recruiterId], queryFn: () => jobsApi.getByRecruiter(recruiterId),    enabled: !!recruiterId })
    const { data: resumesRes } = useQuery({ queryKey: ['resumes', recruiterId], queryFn: () => resumesApi.getByRecruiter(recruiterId), enabled: !!recruiterId })

    const jobs    = jobsRes?.data    || []
    const resumes = resumesRes?.data || []

    const totalResumes  = resumes.length
    const screenedCount = resumes.filter(r => r.status === 'SCREENED').length
    const parsedCount   = resumes.filter(r => ['PARSED', 'SCREENED'].includes(r.status)).length
    const parseRate     = totalResumes > 0 ? Math.round((parsedCount / totalResumes) * 100) : 0

    const statusCounts = ['SCREENED', 'PARSED', 'UPLOADED', 'FAILED'].map(s => ({
        key: s,
        label: STATUS_META[s].label,
        dot: STATUS_META[s].dot,
        value: resumes.filter(r => r.status === s).length,
    }))

    const resumesByJob = jobs
        .map(j => ({
            id: j.id,
            title: j.title,
            resumes: resumes.filter(r => r.jobId === j.id || r.jobDescriptionId === j.id).length,
        }))
        .sort((a, b) => b.resumes - a.resumes)
        .slice(0, 6)
    const maxJobResumes = Math.max(1, ...resumesByJob.map(j => j.resumes))

    // Daily upload & screened throughput over the last 7 days
    const telemetryTrend = Array.from({ length: 7 }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - (6 - i))
        const dateStr = d.toISOString().split('T')[0]
        const dayResumes = resumes.filter(r => (r.createdAt || r.uploadedAt || '').startsWith(dateStr))
        return {
            date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
            uploaded: dayResumes.length,
            screened: dayResumes.filter(r => r.status === 'SCREENED').length,
        }
    })

    const STATS = [
        { label: 'Active positions', value: jobs.length,     note: 'Open job descriptions',              accent: 'var(--brand)' },
        { label: 'Resumes ingested', value: totalResumes,    note: `${screenedCount} AI screened`,       accent: 'var(--emerald)' },
        { label: 'Parse rate',       value: `${parseRate}%`, note: `${parsedCount} of ${totalResumes} indexed`, accent: 'var(--violet)' },
    ]

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
            {/* Page header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Analytics</h1>
                    <p className="page-subtitle">
                        Pipeline throughput and screening status across active roles
                    </p>
                </div>
                <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '6px 12px', borderRadius: 8,
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border)',
                    fontSize: 12, color: 'var(--text-secondary)',
                    fontVariantNumeric: 'tabular-nums',
                }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--emerald)' }} />
                    <span>Live telemetry</span>
                </div>
            </div>

            {/* Compact stat row — numbers only */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
                {STATS.map(s => (
                    <div key={s.label} className="card" style={{ padding: 20, borderTop: `3px solid ${s.accent}` }}>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                            {s.label}
                        </div>
                        <div className="stat-number">{s.value}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>
                            {s.note}
                        </div>
                    </div>
                ))}
            </div>

            {/* Primary Telemetry Moment + Secondary Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 16, alignItems: 'stretch' }}>

                {/* One bright telemetry chart moment */}
                <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
                        <div>
                            <h2 style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-primary)' }}>
                                Ingestion &amp; screening telemetry
                            </h2>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                                Daily resume uploads vs completed AI screenings over the last 7 days
                            </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: 'var(--text-secondary)' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ width: 10, height: 3, borderRadius: 2, background: '#2563eb', display: 'inline-block' }} />
                                Screened
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ width: 10, height: 3, borderRadius: 2, background: '#8b5cf6', display: 'inline-block' }} />
                                Uploaded
                            </span>
                        </div>
                    </div>

                    <div style={{ flex: 1, minHeight: 300 }}>
                        <ResponsiveContainer width="100%" height={300}>
                            <AreaChart data={telemetryTrend} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="telemetryAccentFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                                        <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="telemetryUploadFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.14} />
                                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}
                                    axisLine={false}
                                    tickLine={false}
                                    allowDecimals={false}
                                />
                                <Tooltip content={<TelemetryTooltip />} />
                                <Area
                                    type="monotone"
                                    dataKey="uploaded"
                                    name="Uploaded"
                                    stroke="#8b5cf6"
                                    strokeWidth={1.75}
                                    fill="url(#telemetryUploadFill)"
                                    dot={false}
                                    activeDot={{ r: 3.5, fill: '#8b5cf6' }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="screened"
                                    name="Screened"
                                    stroke="#2563eb"
                                    strokeWidth={2}
                                    fill="url(#telemetryAccentFill)"
                                    dot={{ r: 2.5, fill: '#2563eb', strokeWidth: 0 }}
                                    activeDot={{ r: 4, fill: '#2563eb' }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Secondary breakdown: quiet ranked list + status bars */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                    {/* Pipeline status breakdown */}
                    <div className="card" style={{ padding: 20 }}>
                        <h3 className="section-heading" style={{ marginBottom: 16 }}>
                            Pipeline status
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {statusCounts.map(s => {
                                const pct = totalResumes > 0 ? Math.round((s.value / totalResumes) * 100) : 0
                                return (
                                    <div key={s.key}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                                                <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot }} />
                                                {s.label}
                                            </span>
                                            <span style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
                                                {s.value}
                                            </span>
                                        </div>
                                        <div style={{ height: 5, borderRadius: 4, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                                            <div style={{ width: `${pct}%`, height: '100%', background: s.dot, borderRadius: 4 }} />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Candidates per job list */}
                    <div className="card" style={{ padding: 20, flex: 1 }}>
                        <h3 className="section-heading" style={{ marginBottom: 16 }}>
                            Candidates by role
                        </h3>
                        {resumesByJob.length === 0 ? (
                            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No resumes mapped to jobs yet</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {resumesByJob.map((j, idx) => {
                                    const widthPct = Math.round((j.resumes / maxJobResumes) * 100)
                                    const palette = ['#2563eb', '#8b5cf6', '#0d9488', '#10b981', '#f59e0b']
                                    const barColor = palette[idx % palette.length]
                                    return (
                                        <div key={j.id}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 13, marginBottom: 4 }}>
                                                <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {j.title}
                                                </span>
                                                <span style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', fontWeight: 500, flexShrink: 0 }}>
                                                    {j.resumes}
                                                </span>
                                            </div>
                                            <div style={{ height: 5, borderRadius: 4, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                                                <div style={{ width: `${widthPct}%`, height: '100%', background: barColor, borderRadius: 4 }} />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </motion.div>
    )
}
