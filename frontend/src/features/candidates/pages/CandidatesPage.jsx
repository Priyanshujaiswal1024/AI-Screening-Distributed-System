import React, { useState, useMemo } from 'react'
import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Search, Archive, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../../shared/store/authStore'
import { jobsApi } from '../../jobs/api/jobsApi'
import { resumesApi } from '../../resumes/api/resumesApi'
import { rankingApi } from '../../ranking/api/rankingApi'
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

function formatExperienceShort(exp) {
    if (exp === undefined || exp === null || exp === '' || isNaN(exp)) return 'Fresher'
    const num = Number(exp)
    if (num <= 0) return 'Fresher'
    const years = Math.floor(num)
    const months = Math.round((num - years) * 12)
    if (years === 0) return months > 0 ? `${months} mo` : 'Fresher'
    if (months === 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}`
    return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} mo`
}

function parseSkillsList(skills) {
    if (!skills) return []
    if (Array.isArray(skills)) return skills.filter(Boolean)
    return String(skills).split(',').map((s) => s.trim()).filter(Boolean)
}

export default function CandidatesPage() {
    const { recruiterId } = useAuthStore()
    const qc = useQueryClient()
    const [search, setSearch] = useState('')
    const [jobFilter, setJobFilter] = useState('ALL')
    const [sortBy, setSortBy] = useState('score')
    const [showArchived, setShowArchived] = useState(false)
    const [page, setPage] = useState(1)
    const [selectedGroup, setSelectedGroup] = useState(null)
    const pageSize = 12

    const { data: jobsRes } = useQuery({
        queryKey: ['jobs', recruiterId],
        queryFn: () => jobsApi.getByRecruiter(recruiterId),
        enabled: !!recruiterId,
    })

    const { data: resumesRes, isLoading: resumesLoading } = useQuery({
        queryKey: ['resumes', recruiterId, showArchived],
        queryFn: () => resumesApi.getByRecruiter(recruiterId, showArchived),
        enabled: !!recruiterId,
    })

    const archiveGroupMut = useMutation({
        mutationFn: async ({ resumesToUpdate, archive }) => {
            await Promise.all(resumesToUpdate.map((r) => resumesApi.archive(r.id, archive)))
        },
        onSuccess: (_, vars) => {
            qc.invalidateQueries({ queryKey: ['resumes'] })
            toast.success(vars.archive ? 'Candidate archived' : 'Candidate restored')
            setSelectedGroup(null)
        },
        onError: () => toast.error('Failed to update archive status'),
    })

    const deleteGroupMut = useMutation({
        mutationFn: async (resumesToDelete) => {
            await Promise.all(resumesToDelete.map((r) => resumesApi.delete(r.id)))
        },
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['resumes'] })
            qc.invalidateQueries({ queryKey: ['ranking'] })
            toast.success('Candidate resume(s) deleted')
            setSelectedGroup(null)
        },
        onError: () => toast.error('Failed to delete resume(s)'),
    })

    const handleArchiveCandidate = (group, e) => {
        e?.stopPropagation()
        archiveGroupMut.mutate({ resumesToUpdate: group.resumes, archive: !showArchived })
    }

    const handleDeleteCandidate = (group, e) => {
        e?.stopPropagation()
        const count = group.resumes.length
        const msg = count > 1
            ? `Permanently delete ${group.name} and all ${count} grouped resumes? This cannot be undone.`
            : `Permanently delete ${group.name}'s resume? This cannot be undone.`
        if (window.confirm(msg)) {
            deleteGroupMut.mutate(group.resumes)
        }
    }

    const jobs = jobsRes?.data || []
    const resumes = resumesRes?.data || []

    const rankingQueries = useQueries({
        queries: jobs.slice(0, 15).map((j) => ({
            queryKey: ['ranking', j.id],
            queryFn: () => rankingApi.getRanked(j.id),
            enabled: !!j.id,
            staleTime: 60_000,
        })),
    })

    const bestReportByResumeId = useMemo(() => {
        const map = new Map()
        for (const q of rankingQueries) {
            const raw = q.data?.data
            const list = Array.isArray(raw) ? raw : (raw?.rankings || [])
            for (const c of list) {
                if (!c?.resumeId) continue
                if (jobFilter !== 'ALL' && c.jobDescriptionId !== jobFilter) continue
                const existing = map.get(c.resumeId)
                const score = Number(c.matchScore ?? 0)
                if (!existing || score > Number(existing.matchScore ?? 0)) {
                    map.set(c.resumeId, c)
                }
            }
        }
        return map
    }, [rankingQueries, jobFilter])

    const jobTitleById = useMemo(() => {
        const map = new Map()
        for (const j of jobs) map.set(j.id, j.title)
        return map
    }, [jobs])

    const groupedCandidates = useMemo(() => {
        const filteredResumes = jobFilter === 'ALL'
            ? resumes
            : resumes.filter((r) => r.jobId === jobFilter || bestReportByResumeId.has(r.id))

        const groupsMap = new Map()
        for (const r of filteredResumes) {
            const emailKey = (r.candidateEmail || '').trim().toLowerCase()
            const key = emailKey || `id:${r.id}`
            if (!groupsMap.has(key)) {
                groupsMap.set(key, [])
            }
            groupsMap.get(key).push(r)
        }

        const list = []
        for (const [, groupResumes] of groupsMap.entries()) {
            let primaryResume = groupResumes[0]
            let bestReport = bestReportByResumeId.get(primaryResume.id) || null
            let bestScore = bestReport?.matchScore != null ? Number(bestReport.matchScore) : -1

            for (const r of groupResumes) {
                const rep = bestReportByResumeId.get(r.id)
                const sc = rep?.matchScore != null ? Number(rep.matchScore) : -1
                if (sc > bestScore) {
                    bestScore = sc
                    bestReport = rep
                    primaryResume = r
                }
            }

            const allSkills = Array.from(new Set(groupResumes.flatMap((r) => parseSkillsList(r.skills))))
            const jobId = bestReport?.jobDescriptionId || primaryResume.jobId || ''
            const appliedFor = jobTitleById.get(jobId) || 'General Pool'
            const expVal = groupResumes.reduce((max, r) => {
                const n = Number(r.totalExperience)
                return !isNaN(n) && n > max ? n : max
            }, Number(primaryResume.totalExperience) || 0)

            const notice = String(primaryResume.noticePeriod || primaryResume.availability || '').toLowerCase()
            const isImmediate = notice.includes('immediate')

            list.push({
                key: (primaryResume.candidateEmail || primaryResume.id).toLowerCase(),
                name: toTitleCase(primaryResume.candidateName || bestReport?.candidateName || 'Unknown'),
                email: primaryResume.candidateEmail || '',
                skills: allSkills,
                resumes: groupResumes,
                primaryResume,
                bestReport,
                jobId,
                appliedFor,
                experience: formatExperienceShort(expVal),
                isImmediate,
                score: bestScore >= 0 ? bestScore : (primaryResume.matchScore != null ? Number(primaryResume.matchScore) : null),
                createdAt: new Date(primaryResume.createdAt || 0).getTime(),
            })
        }

        return list
    }, [resumes, jobFilter, bestReportByResumeId, jobTitleById])

    const visibleCandidates = useMemo(() => {
        const q = search.trim().toLowerCase()
        let filtered = groupedCandidates
        if (q) {
            filtered = groupedCandidates.filter((c) => {
                const inName = c.name.toLowerCase().includes(q)
                const inEmail = c.email.toLowerCase().includes(q)
                const inSkills = c.skills.some((s) => s.toLowerCase().includes(q))
                const inJob = c.appliedFor.toLowerCase().includes(q)
                return inName || inEmail || inSkills || inJob
            })
        }

        return [...filtered].sort((a, b) => {
            if (sortBy === 'score') return (b.score ?? -1) - (a.score ?? -1)
            if (sortBy === 'job') return a.appliedFor.localeCompare(b.appliedFor)
            if (sortBy === 'name') return a.name.localeCompare(b.name)
            return b.createdAt - a.createdAt
        })
    }, [groupedCandidates, search, sortBy])

    const totalPages = Math.max(1, Math.ceil(visibleCandidates.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const pagedCandidates = visibleCandidates.slice((safePage - 1) * pageSize, safePage * pageSize)
    const startIdx = visibleCandidates.length === 0 ? 0 : (safePage - 1) * pageSize + 1
    const endIdx = Math.min(safePage * pageSize, visibleCandidates.length)

    return (
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
            {/* Header */}
            <div style={{ marginBottom: 20 }}>
                <h1 className="page-title" style={{ margin: 0 }}>Candidates</h1>
                <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    {groupedCandidates.length} {groupedCandidates.length === 1 ? 'person' : 'people'} from {resumes.length} {resumes.length === 1 ? 'resume' : 'resumes'}. Resumes with the same email are grouped.
                </p>
            </div>

            {/* Search + Job Filter + Sort */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 18,
            }}>
                <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: 380 }}>
                    <Search size={14} style={{
                        position: 'absolute',
                        left: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                        pointerEvents: 'none',
                    }} />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                        placeholder="Search by name, email or skill"
                        aria-label="Search candidates by name, email or skill"
                        className="input"
                        style={{ paddingLeft: 34, fontSize: 13.5, height: 38 }}
                    />
                </div>

                <select
                    value={jobFilter}
                    onChange={(e) => { setJobFilter(e.target.value); setPage(1) }}
                    aria-label="Filter by job"
                    className="input"
                    style={{ width: 'auto', minWidth: 200, maxWidth: 280, fontSize: 13.5, height: 38 }}
                >
                    <option value="ALL">All jobs</option>
                    {jobs.map((j) => (
                        <option key={j.id} value={j.id}>{j.title}</option>
                    ))}
                </select>

                <select
                    value={sortBy}
                    onChange={(e) => { setSortBy(e.target.value); setPage(1) }}
                    aria-label="Sort candidates"
                    className="input"
                    style={{ width: 'auto', minWidth: 165, fontSize: 13.5, height: 38 }}
                >
                    <option value="score">Sort: Best match</option>
                    <option value="job">Sort: Job</option>
                    <option value="recent">Sort: Most recent</option>
                    <option value="name">Sort: Name (A–Z)</option>
                </select>

                <button
                    type="button"
                    onClick={() => { setShowArchived((v) => !v); setPage(1); setSelectedGroup(null) }}
                    className="btn-secondary"
                    style={{
                        height: 38,
                        fontSize: 13,
                        color: showArchived ? '#B91C1C' : 'var(--text-secondary)',
                        borderColor: showArchived ? 'var(--rose-border)' : 'var(--border)',
                    }}
                >
                    <Archive size={14} /> {showArchived ? 'Showing archived' : 'Show archived'}
                </button>
            </div>

            {/* Candidates Table */}
            <div style={{
                background: 'var(--bg-primary)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                overflowX: 'auto',
            }}>
                {resumesLoading ? (
                    <div style={{ padding: 40, textAlign: 'center', fontSize: 13.5, color: 'var(--text-muted)' }}>
                        Loading candidates...
                    </div>
                ) : pagedCandidates.length === 0 ? (
                    <div style={{ padding: 48, textAlign: 'center' }}>
                        <Users size={24} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                            No candidates found
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                            Try clearing your search or selecting a different job filter.
                        </p>
                    </div>
                ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
                        <thead>
                            <tr style={{
                                borderBottom: '1px solid var(--border)',
                                background: 'var(--bg-secondary)',
                            }}>
                                <th style={{ textAlign: 'left', padding: '11px 18px', fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>Candidate</th>
                                <th style={{ textAlign: 'left', padding: '11px 18px', fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>Applied for</th>
                                <th style={{ textAlign: 'left', padding: '11px 18px', fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>Experience</th>
                                <th style={{ textAlign: 'right', padding: '11px 18px', fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>Match</th>
                                <th style={{ textAlign: 'right', padding: '11px 18px', fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pagedCandidates.map((c, idx) => (
                                <tr
                                    key={c.key}
                                    onClick={() => setSelectedGroup(c)}
                                    style={{
                                        borderBottom: idx < pagedCandidates.length - 1 ? '1px solid var(--border)' : 'none',
                                        cursor: 'pointer',
                                        transition: 'background-color 120ms ease',
                                    }}
                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-secondary)' }}
                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                                >
                                    <td style={{ padding: '14px 18px', maxWidth: 280 }}>
                                        <div
                                            title={c.email ? `${c.name} (${c.email})` : c.name}
                                            style={{
                                                fontSize: 14,
                                                fontWeight: 600,
                                                color: 'var(--text-primary)',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {c.name}
                                        </div>
                                        <div
                                            title={c.resumes.length > 1 ? `${c.resumes.length} resumes · same email` : c.skills.join(', ')}
                                            style={{
                                                fontSize: 12.5,
                                                color: 'var(--text-muted)',
                                                marginTop: 2,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {c.resumes.length > 1
                                                ? `${c.resumes.length} resumes · same email`
                                                : (c.skills.slice(0, 3).join(', ') || c.email || '—')}
                                        </div>
                                    </td>
                                    <td style={{ padding: '14px 18px', maxWidth: 300 }}>
                                        <span
                                            title={c.appliedFor}
                                            style={{
                                                fontSize: 13.5,
                                                color: 'var(--text-primary)',
                                                display: 'block',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {c.appliedFor}
                                        </span>
                                    </td>
                                    <td style={{ padding: '14px 18px', fontSize: 13.5, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                        <span>{c.experience}</span>
                                        {c.isImmediate && (
                                            <span style={{ color: '#15803D', fontWeight: 500 }}> · Immediate joiner</span>
                                        )}
                                    </td>
                                    <td style={{
                                        padding: '14px 18px',
                                        textAlign: 'right',
                                        fontSize: 13.5,
                                        fontWeight: 600,
                                        fontVariantNumeric: 'tabular-nums',
                                        color: c.score !== null ? getScoreColor(c.score) : 'var(--text-muted)',
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {c.score !== null ? `${c.score.toFixed(1)}%` : '—'}
                                    </td>
                                    <td
                                        style={{ padding: '14px 18px', textAlign: 'right', whiteSpace: 'nowrap' }}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                                            <button
                                                type="button"
                                                onClick={(e) => handleArchiveCandidate(c, e)}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    padding: '4px 6px',
                                                    cursor: 'pointer',
                                                    fontSize: 12.5,
                                                    fontWeight: 500,
                                                    color: 'var(--text-muted)',
                                                }}
                                                title={showArchived ? 'Restore candidate' : 'Archive candidate'}
                                            >
                                                {showArchived ? 'Restore' : 'Archive'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteCandidate(c, e)}
                                                aria-label={`Delete ${c.name}`}
                                                title="Delete candidate permanently"
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    padding: '4px 6px',
                                                    cursor: 'pointer',
                                                    color: '#B91C1C',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Footer Pagination */}
            {visibleCandidates.length > 0 && (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 14,
                    fontSize: 13,
                    color: 'var(--text-muted)',
                }}>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                        Showing {startIdx}–{endIdx} of {visibleCandidates.length} {visibleCandidates.length === 1 ? 'person' : 'people'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            style={{
                                background: 'none',
                                border: 'none',
                                padding: '4px 6px',
                                fontSize: 13,
                                color: safePage <= 1 ? 'var(--text-faint)' : 'var(--text-primary)',
                                cursor: safePage <= 1 ? 'default' : 'pointer',
                                fontWeight: 500,
                            }}
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            style={{
                                background: 'none',
                                border: 'none',
                                padding: '4px 6px',
                                fontSize: 13,
                                color: safePage >= totalPages ? 'var(--text-faint)' : 'var(--text-primary)',
                                cursor: safePage >= totalPages ? 'default' : 'pointer',
                                fontWeight: 500,
                            }}
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}

            {/* Exact Resume + AI Evaluation Split-View */}
            <CandidateSplitModal
                open={!!selectedGroup}
                onClose={() => setSelectedGroup(null)}
                resume={selectedGroup?.primaryResume}
                candidate={selectedGroup?.bestReport}
                jobId={selectedGroup?.jobId || ''}
                jobs={jobs}
                onArchive={() => selectedGroup && handleArchiveCandidate(selectedGroup)}
                onDelete={() => selectedGroup && handleDeleteCandidate(selectedGroup)}
            />
        </div>
    )
}
