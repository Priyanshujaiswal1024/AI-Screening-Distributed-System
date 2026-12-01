import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar, Clock, Video, MapPin, Search, Filter, RefreshCw, Mail, XCircle, CheckCircle2, AlertCircle, Briefcase, Trash2, Archive } from 'lucide-react'
import toast from 'react-hot-toast'
import { interviewApi } from '../api/interviewApi'
import Pagination from '../../../shared/components/Pagination'

export default function InterviewsPage() {
    const [filter, setFilter] = useState('ALL')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(10)
    const qc = useQueryClient()

    React.useEffect(() => {
        setPage(1)
    }, [filter, search])

    const { data: interviews = [], isLoading, refetch } = useQuery({
        queryKey: ['myInterviews'],
        queryFn: async () => {
            const res = await interviewApi.getMyInterviews()
            return res.data
        }
    })

    const cancelMutation = useMutation({
        mutationFn: (id) => interviewApi.cancel(id),
        onSuccess: () => {
            qc.invalidateQueries(['myInterviews'])
            toast.success('Interview cancelled')
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Failed to cancel interview')
        }
    })

    const deletePermanentMutation = useMutation({
        mutationFn: (id) => interviewApi.deletePermanent(id),
        onSuccess: () => {
            qc.invalidateQueries(['myInterviews'])
            toast.success('Interview record removed')
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Failed to remove interview')
        }
    })

    const today = new Date().toISOString().split('T')[0]
    const processedInterviews = interviews.map(inv => {
        const isPast = inv.interviewDate && inv.interviewDate < today
        if (inv.status === 'PENDING' && isPast) {
            return { ...inv, status: 'NO_RESPONSE' }
        }
        return inv
    })

    const filtered = processedInterviews.filter(inv => {
        const matchStatus = filter === 'ALL' || inv.status === filter
        const matchSearch = (inv.candidateName || '').toLowerCase().includes(search.toLowerCase()) ||
                            (inv.jobTitle || '').toLowerCase().includes(search.toLowerCase())
        return matchStatus && matchSearch
    })

    const stats = {
        total: processedInterviews.length,
        pending: processedInterviews.filter(i => i.status === 'PENDING').length,
        confirmed: processedInterviews.filter(i => i.status === 'CONFIRMED').length,
        no_response: processedInterviews.filter(i => i.status === 'NO_RESPONSE').length,
    }

    const getStatusStyle = (status) => {
        switch (status) {
            case 'CONFIRMED':   return { dot: 'var(--emerald)', label: 'Confirmed' }
            case 'PENDING':     return { dot: 'var(--amber)',   label: 'Pending' }
            case 'NO_RESPONSE': return { dot: 'var(--rose)',    label: 'No response' }
            case 'CANCELLED':   return { dot: 'var(--text-muted)', label: 'Cancelled' }
            default:            return { dot: 'var(--text-muted)', label: status }
        }
    }

    return (
        <div>
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Interviews</h1>
                    <p className="page-subtitle">
                        Track and manage candidate interviews across active roles
                    </p>
                </div>
                <button onClick={() => refetch()} className="btn-secondary">
                    <RefreshCw size={15} strokeWidth={1.5} /> Refresh
                </button>
            </div>

            {/* Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
                {[
                    { label: 'Total invites',  val: stats.total,       accent: 'var(--brand)' },
                    { label: 'Confirmed',      val: stats.confirmed,   accent: 'var(--emerald)' },
                    { label: 'Pending reply',  val: stats.pending,     accent: 'var(--amber)' },
                    { label: 'No response',    val: stats.no_response, accent: 'var(--rose)' },
                ].map(s => (
                    <div key={s.label} className="card" style={{ padding: '20px 22px', borderTop: `3px solid ${s.accent}` }}>
                        <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-muted)', marginBottom: 12 }}>{s.label}</div>
                        <div className="stat-number">{s.val}</div>
                    </div>
                ))}
            </div>

            {/* Controls */}
            <div className="card" style={{
                display: 'flex', gap: 12, marginBottom: 20, padding: 12,
            }}>
                <div style={{ flex: 1, position: 'relative' }}>
                    <Search size={16} strokeWidth={1.5} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-muted)' }} />
                    <input
                        type="text"
                        placeholder="Search"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="input"
                        style={{ width: '100%', paddingLeft: 36, height: 36 }}
                    />
                </div>
                <select
                    value={filter}
                    onChange={e => setFilter(e.target.value)}
                    className="input"
                    style={{ width: 200, height: 36, padding: '0 12px' }}
                >
                    <option value="ALL">All statuses</option>
                    <option value="PENDING">Pending reply</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="NO_RESPONSE">No response</option>
                    <option value="CANCELLED">Cancelled</option>
                </select>
            </div>

            {/* List */}
            {isLoading ? (
                <div className="loading-state">
                    <RefreshCw size={18} className="animate-spin" style={{ color: 'var(--brand)' }} />
                    <span>Loading interviews...</span>
                </div>
            ) : filtered.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state-icon">
                            <Calendar size={24} style={{ color: 'var(--brand)' }} />
                        </div>
                        <div className="empty-state-title">No interviews found</div>
                        <p className="empty-state-desc">Try changing your filters or search query.</p>
                    </div>
                </div>
            ) : (
                <div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <AnimatePresence>
                            {filtered.slice((page - 1) * pageSize, page * pageSize).map(inv => {
                                const style = getStatusStyle(inv.status)

                                return (
                                    <div
                                        key={inv.id}
                                        className="card interview-row-card"
                                        style={{
                                            padding: '16px 20px',
                                            display: 'flex', alignItems: 'center', gap: 16,
                                        }}
                                    >
                                        {/* Avatar */}
                                        <div style={{
                                            width: 40, height: 40, borderRadius: 8, flexShrink: 0,
                                            background: 'var(--bg-tertiary)',
                                            border: '1px solid var(--border-strong)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 13, fontWeight: 500, color: 'var(--text-primary)'
                                        }}>
                                            {(inv.candidateName || '?').slice(0, 2).toUpperCase()}
                                        </div>

                                        {/* Info */}
                                        <div className="interview-row-info" style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4, flexWrap: 'wrap' }}>
                                                <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>
                                                    {inv.candidateName}
                                                </span>
                                                <span style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: 6,
                                                    fontSize: 12, color: 'var(--text-secondary)',
                                                }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: style.dot }} />
                                                    {style.label}
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Briefcase size={13} strokeWidth={1.5}/> {inv.jobTitle}</span>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 4, wordBreak: 'break-all' }}><Mail size={13} strokeWidth={1.5}/> {inv.candidateEmail}</span>
                                            </div>
                                        </div>

                                        {/* Schedule */}
                                        <div className="interview-row-schedule" style={{ textAlign: 'right', minWidth: 160, fontVariantNumeric: 'tabular-nums' }}>
                                            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', marginBottom: 2 }}>
                                                {inv.interviewDate}
                                            </div>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                                                <Clock size={12} strokeWidth={1.5}/> {inv.interviewTime}
                                                <span>·</span>
                                                {inv.interviewMode === 'ONLINE' ? <Video size={12} strokeWidth={1.5}/> : <MapPin size={12} strokeWidth={1.5}/>}
                                                {inv.interviewMode}
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="interview-row-actions" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 12, borderLeft: '1px solid var(--border)' }}>
                                            {inv.status === 'NO_RESPONSE' && (
                                                <button
                                                    onClick={() => {
                                                        toast.success(`Invite resent to ${inv.candidateEmail || 'candidate'}`)
                                                    }}
                                                    className="btn-secondary"
                                                    style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                                                >
                                                    Resend
                                                </button>
                                            )}
                                            {inv.status !== 'CANCELLED' && (
                                                <button
                                                    onClick={() => {
                                                        if (window.confirm(`Are you sure you want to cancel the interview for ${inv.candidateName || 'this candidate'}?`)) {
                                                            cancelMutation.mutate(inv.id)
                                                        }
                                                    }}
                                                    disabled={cancelMutation.isPending}
                                                    className="btn-ghost"
                                                    style={{ padding: '6px 12px', fontSize: 12, color: 'var(--rose)' }}
                                                >
                                                    {cancelMutation.isPending ? 'Cancelling...' : 'Cancel'}
                                                </button>
                                            )}
                                            {/* Remove / Archive button */}
                                            <button
                                                onClick={() => {
                                                    if (window.confirm(`Remove interview record for ${inv.candidateName || 'this candidate'} permanently?`)) {
                                                        deletePermanentMutation.mutate(inv.id)
                                                    }
                                                }}
                                                disabled={deletePermanentMutation.isPending}
                                                className="btn-ghost"
                                                style={{
                                                    padding: '6px 8px',
                                                    fontSize: 12,
                                                    color: 'var(--text-muted)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 4
                                                }}
                                                title="Delete / Archive record"
                                                onMouseEnter={e => { e.currentTarget.style.color = 'var(--rose)' }}
                                                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)' }}
                                            >
                                                <Trash2 size={14} />
                                                {inv.status === 'CANCELLED' ? 'Remove' : ''}
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </AnimatePresence>
                    </div>

                    {filtered.length > 0 && (
                        <Pagination
                            currentPage={page}
                            totalItems={filtered.length}
                            pageSize={pageSize}
                            onPageChange={setPage}
                            onPageSizeChange={setPageSize}
                            itemName="interviews"
                        />
                    )}
                </div>
            )}
        </div>
    )
}
