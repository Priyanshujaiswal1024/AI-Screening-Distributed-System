import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import toast from 'react-hot-toast'
import { X, Copy, ExternalLink, MessageSquare, Send, RefreshCw, Sparkles, Archive, Trash2 } from 'lucide-react'
import { resumesApi } from '../../features/resumes/api/resumesApi'
import { rankingApi } from '../../features/ranking/api/rankingApi'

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

function normalizeMarkdown(text) {
    if (!text) return ''
    return text
        .replace(/\r\n/g, '\n')
        .replace(/\s*•\s+/g, '\n- ')
        .replace(/([^\n])\s+(\d+\.\s+[A-Z])/g, '$1\n$2')
        .trim()
}

function formatSectionLabel(raw) {
    const clean = raw.replace(/\s*\(Confidence:.*?\)/i, '').trim()
    const upper = clean.toUpperCase()
    if (upper.includes('EXTRACURRICULAR') || upper.includes('POR')) {
        return 'Extracurriculars & positions of responsibility'
    }
    if (upper.includes('WORK EXPERIENCE')) return 'Work Experience & Internships'
    if (upper.includes('OVERALL')) return 'Overall Candidate Profile'
    if (upper.includes('EDUCATION')) return 'Education'
    if (upper.includes('PROJECTS')) return 'Projects'
    if (upper.includes('CERTIFICATION')) return 'Certifications'
    if (upper.includes('SKILLS')) return 'Skills'
    return toTitleCase(clean)
}

function isAbsentContent(content) {
    if (!content) return true
    const lower = content.trim().toLowerCase()
    return (
        lower.startsWith('no information') ||
        lower.startsWith('not mentioned') ||
        lower.startsWith('none mentioned') ||
        lower === 'none' ||
        lower === 'n/a' ||
        lower === 'not specified' ||
        lower.includes('no extracurricular') ||
        lower.includes('no information on')
    )
}

function parseStructuredSections(text) {
    if (!text) return { overview: '', resumeSections: [], missingSections: [] }
    if (!text.includes('###')) {
        return { overview: text.trim(), resumeSections: [], missingSections: [] }
    }

    const parts = text.split('###').filter((p) => p.trim() !== '')
    let overview = ''
    const resumeSections = []
    const missingSections = []

    for (const part of parts) {
        const match = part.match(/^\s*(.*?)(?:\(Confidence:\s*(\d+)%\))?\s*\n([\s\S]*)/i)
        let title = part.trim()
        let content = ''
        if (match) {
            title = match[1].trim()
            content = match[3]?.trim() || ''
        } else {
            const fallback = part.match(/^\s*([A-Z\s&]+)\s*([\s\S]*)/)
            if (fallback) {
                title = fallback[1].trim()
                content = fallback[2]?.trim() || ''
            }
        }

        const label = formatSectionLabel(title)
        if (label === 'Overall Candidate Profile') {
            if (!isAbsentContent(content)) overview = content
            continue
        }

        if (isAbsentContent(content)) {
            missingSections.push(label.toLowerCase())
        } else {
            resumeSections.push({ label, content })
        }
    }

    return { overview, resumeSections, missingSections }
}

const MD_COMPONENTS = {
    p: ({ children }) => <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 0' }}>{children}</p>,
    ul: ({ children }) => <ul style={{ paddingLeft: 18, margin: '4px 0 8px', display: 'flex', flexDirection: 'column', gap: 4, listStyleType: 'disc' }}>{children}</ul>,
    ol: ({ children }) => <ol style={{ paddingLeft: 18, margin: '4px 0 8px', display: 'flex', flexDirection: 'column', gap: 4, listStyleType: 'decimal' }}>{children}</ol>,
    li: ({ children }) => <li style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{children}</li>,
    strong: ({ children }) => <strong style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{children}</strong>,
}

function ExpandableSkillLine({ items, color = 'var(--text-primary)', emptyText = 'None' }) {
    const [expanded, setExpanded] = useState(false)
    if (!items || items.length === 0) {
        return <span style={{ color: 'var(--text-muted)' }}>{emptyText}</span>
    }
    const visible = expanded ? items : items.slice(0, 8)
    const remaining = items.length - 8
    return (
        <span style={{ color }}>
            {visible.join(', ')}
            {remaining > 0 && (
                <>
                    {' '}
                    <button
                        type="button"
                        onClick={() => setExpanded((v) => !v)}
                        style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            color: 'var(--brand)',
                            fontSize: 'inherit',
                            fontWeight: 500,
                        }}
                    >
                        {expanded ? 'Show less' : `+${remaining} more`}
                    </button>
                </>
            )}
        </span>
    )
}

export default function CandidateSplitModal({
    open,
    onClose,
    resumeId: propResumeId,
    resume: initialResume,
    candidate: initialCandidate,
    jobId: initialJobId,
    jobs = [],
    onSendInvite,
    onRescreen,
    rescreening = false,
    onArchive,
    onDelete,
}) {
    const navigate = useNavigate()
    const qc = useQueryClient()
    const resolvedResumeId = propResumeId || initialResume?.id || initialCandidate?.resumeId

    const [selectedJobId, setSelectedJobId] = useState(initialJobId || initialCandidate?.jobDescriptionId || '')
    const [openingPdf, setOpeningPdf] = useState(false)
    const [evaluatingJob, setEvaluatingJob] = useState(false)

    useEffect(() => {
        setSelectedJobId(initialJobId || initialCandidate?.jobDescriptionId || '')
    }, [resolvedResumeId, initialJobId, initialCandidate])

    useEffect(() => {
        if (!open) return
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, onClose])

    const { data: resumeRes } = useQuery({
        queryKey: ['resumeDetail', resolvedResumeId],
        queryFn: () => resumesApi.getById(resolvedResumeId),
        enabled: open && !!resolvedResumeId,
    })

    const { data: reportsRes, isLoading: reportsLoading } = useQuery({
        queryKey: ['resumeReports', resolvedResumeId],
        queryFn: () => rankingApi.getReportsByResume(resolvedResumeId),
        enabled: open && !!resolvedResumeId,
    })

    const resume = resumeRes?.data || initialResume || null
    const reports = useMemo(() => {
        const list = Array.isArray(reportsRes?.data) ? reportsRes.data : []
        if (initialCandidate && !list.some((r) => r.jobDescriptionId === initialCandidate.jobDescriptionId)) {
            return [initialCandidate, ...list]
        }
        return list
    }, [reportsRes, initialCandidate])

    useEffect(() => {
        if (selectedJobId) return
        if (reports.length > 0 && reports[0]?.jobDescriptionId) {
            setSelectedJobId(reports[0].jobDescriptionId)
        } else if (jobs.length > 0 && jobs[0]?.id) {
            setSelectedJobId(jobs[0].id)
        }
    }, [reports, jobs, selectedJobId])

    const activeReport = useMemo(() => {
        if (selectedJobId) {
            return reports.find((r) => r.jobDescriptionId === selectedJobId) || null
        }
        return reports[0] || initialCandidate || null
    }, [reports, selectedJobId, initialCandidate])

    const jobOptions = useMemo(() => {
        const seen = new Set()
        const opts = []
        for (const j of jobs) {
            if (!j?.id || seen.has(j.id)) continue
            seen.add(j.id)
            const rep = reports.find((r) => r.jobDescriptionId === j.id)
            opts.push({ id: j.id, title: j.title, matchScore: rep?.matchScore })
        }
        for (const rep of reports) {
            if (!rep?.jobDescriptionId || seen.has(rep.jobDescriptionId)) continue
            seen.add(rep.jobDescriptionId)
            opts.push({ id: rep.jobDescriptionId, title: 'Job Evaluation', matchScore: rep.matchScore })
        }
        return opts
    }, [jobs, reports])

    if (!open || !resolvedResumeId) return null

    const candidateName = toTitleCase(resume?.candidateName || activeReport?.candidateName || 'Unknown')
    const candidateEmail = resume?.candidateEmail || activeReport?.candidateEmail || ''
    const activeJob = jobs.find((j) => j.id === (activeReport?.jobDescriptionId || selectedJobId))
    const roleTitle = activeJob?.title || ''

    const resumeSkills = (() => {
        if (!resume?.skills) return []
        if (Array.isArray(resume.skills)) return resume.skills.filter(Boolean)
        return String(resume.skills).split(',').map((s) => s.trim()).filter(Boolean)
    })()

    const totalExp = resume?.totalExperience
    const expLabel = totalExp !== undefined && totalExp !== null && Number(totalExp) > 0
        ? `${totalExp} ${Number(totalExp) === 1 ? 'yr' : 'yrs'}`
        : null

    const score = activeReport?.matchScore != null ? Number(activeReport.matchScore) : null
    const rank = activeReport?.rank
    const confidence = activeReport?.confidenceScore != null ? Math.round(activeReport.confidenceScore * 100) : null
    const semanticPct = activeReport?.semanticScore != null ? Math.round(activeReport.semanticScore * 100) : null
    const isAiScreened = activeReport?.aiScreened === true || activeReport?.aiScreened === 'true'

    const strengths = typeof activeReport?.strengths === 'string'
        ? activeReport.strengths.replace(/^Matched (?:strengths|skills):\s*/i, '').split(',').map((s) => s.trim()).filter(Boolean)
        : []
    const missingSkills = typeof activeReport?.skillGaps === 'string'
        ? activeReport.skillGaps.replace(/^Missing skills:\s*/i, '').split(',').map((s) => s.trim()).filter(Boolean)
        : []
    const bonusSkills = typeof activeReport?.extraSkills === 'string'
        ? activeReport.extraSkills.split(',').map((s) => s.trim()).filter(Boolean)
        : Array.isArray(activeReport?.extraSkills)
            ? activeReport.extraSkills.filter(Boolean)
            : []

    let checklist = []
    if (activeReport?.requirementsChecklist) {
        try {
            const parsed = JSON.parse(activeReport.requirementsChecklist)
            if (Array.isArray(parsed)) {
                checklist = parsed
            } else if (parsed && typeof parsed === 'object') {
                const m = (parsed.matched || []).map((x) => ({ requirement: x.required || x.skill || '', status: 'Matched' }))
                const g = (parsed.missing || []).map((x) => ({ requirement: x.skill || x.required || '', status: 'Missing' }))
                checklist = [...m, ...g]
            }
        } catch {

        }
    }
    const orderedChecklist = [
        ...checklist.filter((item) => item.status === 'Matched'),
        ...checklist.filter((item) => item.status !== 'Matched'),
    ]

    const { overview, resumeSections, missingSections } = parseStructuredSections(activeReport?.structuredSummary)

    const handleOpenPdf = async () => {
        setOpeningPdf(true)
        try {
            const res = await resumesApi.getFileBlob(resolvedResumeId)
            const blob = new Blob([res.data], { type: 'application/pdf' })
            const url = URL.createObjectURL(blob)
            window.open(url, '_blank', 'noopener,noreferrer')
        } catch {
            toast.error('Failed to open PDF file')
        } finally {
            setOpeningPdf(false)
        }
    }

    const handleCopyId = async () => {
        try {
            await navigator.clipboard.writeText(resolvedResumeId)
            toast.success('Candidate ID copied')
        } catch {
            toast.error('Unable to copy ID')
        }
    }

    const handleChatAbout = () => {
        const jId = activeReport?.jobDescriptionId || selectedJobId || ''
        onClose?.()
        navigate(`/chat?jobId=${jId}&resumeId=${resolvedResumeId}`)
    }

    const handleInvite = () => {
        if (onSendInvite && activeReport) {
            onSendInvite(activeReport)
            return
        }
        onClose?.()
        navigate('/interviews')
    }

    const isEvaluating = rescreening || evaluatingJob

    const handleEvaluateForJob = async () => {
        if (!selectedJobId || isEvaluating) return
        if (onRescreen && selectedJobId === initialJobId && activeReport) {
            await onRescreen(resolvedResumeId)
            qc.invalidateQueries({ queryKey: ['resumeReports', resolvedResumeId] })
            return
        }
        try {
            setEvaluatingJob(true)
            toast.loading(`Calculating 50/30/20 score for ${roleTitle || 'selected job'}...`, { id: 'cross-job-eval' })
            await rankingApi.triggerScreen(selectedJobId, resolvedResumeId)
            await Promise.all([
                qc.invalidateQueries({ queryKey: ['resumeReports', resolvedResumeId] }),
                qc.invalidateQueries({ queryKey: ['ranking'] }),
                qc.invalidateQueries({ queryKey: ['chatReports'] }),
            ])
            toast.success(`Evaluation saved for ${roleTitle || 'selected job'}`, { id: 'cross-job-eval' })
        } catch {
            toast.error('AI evaluation is temporarily unavailable. Please try again shortly.', { id: 'cross-job-eval' })
        } finally {
            setEvaluatingJob(false)
        }
    }

    return (
        <div
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={`Candidate details for ${candidateName}`}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 120,
                background: 'rgba(15, 23, 42, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: 'min(1220px, 94vw)',
                    height: 'min(860px, 92vh)',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                }}
            >

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '16px 24px',
                    borderBottom: '1px solid var(--border)',
                    background: 'var(--bg-primary)',
                    flexShrink: 0,
                }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 style={{
                            fontSize: 20,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            letterSpacing: '-0.02em',
                            margin: 0,
                        }}>
                            {candidateName}
                        </h2>
                        <div style={{
                            fontSize: 13,
                            color: 'var(--text-muted)',
                            marginTop: 3,
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 6,
                        }}>
                            {candidateEmail && <span>{candidateEmail}</span>}
                            {candidateEmail && roleTitle && <span>·</span>}
                            {roleTitle && <span>{roleTitle}</span>}
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={handleChatAbout}
                            className="btn-secondary"
                            style={{ fontSize: 13, padding: '7px 12px' }}
                        >
                            <MessageSquare size={14} /> Chat about
                        </button>
                        <button
                            type="button"
                            onClick={handleInvite}
                            className="btn-primary"
                            style={{ fontSize: 13, padding: '7px 14px', boxShadow: 'none' }}
                        >
                            <Send size={14} /> Send invite
                        </button>
                        {onArchive && (
                            <button
                                type="button"
                                onClick={() => onArchive(resume || { id: resolvedResumeId })}
                                className="btn-secondary"
                                style={{ fontSize: 13, padding: '7px 12px' }}
                                title={resume?.archived ? 'Restore resume' : 'Archive resume'}
                            >
                                <Archive size={14} /> {resume?.archived ? 'Restore' : 'Archive'}
                            </button>
                        )}
                        {onDelete && (
                            <button
                                type="button"
                                onClick={() => onDelete(resume || { id: resolvedResumeId, candidateName })}
                                className="btn-secondary"
                                style={{ fontSize: 13, padding: '7px 12px', color: '#B91C1C' }}
                                title="Delete resume permanently"
                            >
                                <Trash2 size={14} /> Delete
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close"
                            style={{
                                background: 'none',
                                border: '1px solid var(--border)',
                                borderRadius: 6,
                                width: 32,
                                height: 32,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                color: 'var(--text-muted)',
                            }}
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                <div style={{
                    flex: 1,
                    minHeight: 0,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                    overflowY: 'auto',
                }}>

                    <div style={{
                        padding: '22px 24px',
                        borderRight: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 18,
                        minWidth: 0,
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            paddingBottom: 10,
                            borderBottom: '1px solid var(--border)',
                        }}>
                            <span style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                color: 'var(--text-muted)',
                            }}>
                                Exact Resume Details
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                <button
                                    type="button"
                                    onClick={handleCopyId}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        cursor: 'pointer',
                                        fontSize: 12.5,
                                        color: 'var(--text-muted)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                    }}
                                    title={`Copy ID: ${resolvedResumeId}`}
                                >
                                    <Copy size={12} /> Copy ID
                                </button>
                                <button
                                    type="button"
                                    onClick={handleOpenPdf}
                                    disabled={openingPdf}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        cursor: openingPdf ? 'wait' : 'pointer',
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        color: 'var(--brand)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                    }}
                                >
                                    {openingPdf ? 'Opening...' : 'Open PDF'} <ExternalLink size={12} />
                                </button>
                            </div>
                        </div>

                        <dl style={{
                            display: 'grid',
                            gridTemplateColumns: '110px 1fr',
                            gap: '8px 14px',
                            margin: 0,
                            fontSize: 13.5,
                        }}>
                            {resume?.fileName && (
                                <>
                                    <dt style={{ color: 'var(--text-muted)', fontWeight: 500 }}>File</dt>
                                    <dd style={{ margin: 0, color: 'var(--text-primary)', wordBreak: 'break-word' }}>{resume.fileName}</dd>
                                </>
                            )}
                            {expLabel && (
                                <>
                                    <dt style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Experience</dt>
                                    <dd style={{ margin: 0, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{expLabel}</dd>
                                </>
                            )}
                            {resumeSkills.length > 0 && (
                                <>
                                    <dt style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Skills ({resumeSkills.length})</dt>
                                    <dd style={{ margin: 0, lineHeight: 1.5 }}>
                                        <ExpandableSkillLine items={resumeSkills} />
                                    </dd>
                                </>
                            )}
                        </dl>

                        {resumeSections.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                {resumeSections.map((sec) => (
                                    <div key={sec.label} style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                                        <h3 style={{
                                            fontSize: 14,
                                            fontWeight: 600,
                                            color: 'var(--text-primary)',
                                            margin: '0 0 6px',
                                        }}>
                                            {sec.label}
                                        </h3>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>
                                            {normalizeMarkdown(sec.content)}
                                        </ReactMarkdown>
                                    </div>
                                ))}
                            </div>
                        ) : (resume?.parsedText || resume?.rawText) ? (
                            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                                <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px' }}>
                                    Extracted Resume Text
                                </h3>
                                <pre style={{
                                    margin: 0,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word',
                                    fontFamily: 'inherit',
                                    fontSize: 13,
                                    lineHeight: 1.6,
                                    color: 'var(--text-secondary)',
                                }}>
                                    {resume.parsedText || resume.rawText}
                                </pre>
                            </div>
                        ) : (
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', paddingTop: 8 }}>
                                Use &ldquo;Open PDF&rdquo; above to view the original uploaded resume document.
                            </div>
                        )}

                        {missingSections.length > 0 && (
                            <p style={{
                                margin: 0,
                                paddingTop: 12,
                                borderTop: '1px solid var(--border)',
                                fontSize: 12.5,
                                color: 'var(--text-muted)',
                            }}>
                                Not found in resume: {missingSections.join(', ')}.
                            </p>
                        )}
                    </div>

                    <div style={{
                        padding: '22px 24px',
                        background: 'var(--bg-secondary)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 18,
                        minWidth: 0,
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            paddingBottom: 10,
                            borderBottom: '1px solid var(--border)',
                        }}>
                            <span style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                color: 'var(--text-muted)',
                            }}>
                                AI Evaluation
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginLeft: 'auto' }}>
                                {jobOptions.length > 0 && (
                                    <select
                                        value={selectedJobId}
                                        onChange={(e) => setSelectedJobId(e.target.value)}
                                        aria-label="Select job description to view or evaluate"
                                        className="input"
                                        style={{ width: 'auto', maxWidth: 250, fontSize: 12.5, padding: '4px 10px' }}
                                    >
                                        {jobOptions.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                                {opt.title}
                                                {opt.matchScore != null ? ` (${Math.round(Number(opt.matchScore))}%)` : ' (Not scored)'}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                {selectedJobId && (
                                    <button
                                        type="button"
                                        onClick={handleEvaluateForJob}
                                        disabled={isEvaluating}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: isEvaluating ? 'wait' : 'pointer',
                                            fontSize: 12.5,
                                            color: 'var(--brand)',
                                            fontWeight: 600,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                        }}
                                        title={activeReport ? 'Re-calculate 50/30/20 score for this job' : 'Calculate 50/30/20 score against selected job'}
                                    >
                                        {activeReport ? (
                                            <RefreshCw size={12} className={isEvaluating ? 'animate-spin' : ''} />
                                        ) : (
                                            <Sparkles size={12} />
                                        )}
                                        {isEvaluating ? 'Evaluating...' : (activeReport ? 'Re-evaluate' : 'Evaluate')}
                                    </button>
                                )}
                            </div>
                        </div>

                        {reportsLoading && !activeReport ? (
                            <div style={{ fontSize: 13.5, color: 'var(--text-muted)', padding: '24px 0' }}>
                                Loading AI evaluation...
                            </div>
                        ) : !activeReport ? (
                            <div style={{
                                padding: '24px 18px',
                                background: 'var(--bg-secondary)',
                                border: '1px solid var(--border)',
                                borderRadius: 8,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-start',
                                gap: 12,
                            }}>
                                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                                    This resume has not been evaluated against{' '}
                                    <strong style={{ color: 'var(--text-primary)' }}>{roleTitle || 'this job description'}</strong>{' '}
                                    yet.
                                </div>
                                {selectedJobId && (
                                    <button
                                        type="button"
                                        onClick={handleEvaluateForJob}
                                        disabled={isEvaluating}
                                        className="btn-primary"
                                        style={{ fontSize: 13, padding: '7px 14px', boxShadow: 'none' }}
                                    >
                                        <Sparkles size={14} />
                                        {isEvaluating ? 'Evaluating...' : `Evaluate for ${roleTitle || 'Selected Job'}`}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <>

                                <div>
                                    <div style={{
                                        fontSize: 44,
                                        fontWeight: 700,
                                        lineHeight: 1.05,
                                        letterSpacing: '-0.03em',
                                        fontVariantNumeric: 'tabular-nums',
                                        color: score !== null ? getScoreColor(score) : 'var(--text-primary)',
                                    }}>
                                        {score !== null ? `${score.toFixed(1)}%` : '—'}
                                    </div>
                                    <div style={{
                                        fontSize: 13,
                                        color: 'var(--text-muted)',
                                        marginTop: 6,
                                        fontVariantNumeric: 'tabular-nums',
                                    }}>
                                        {[
                                            'Match score',
                                            rank ? `Rank #${rank}` : null,
                                            confidence !== null ? `Confidence ${confidence}%` : null,
                                            semanticPct !== null ? `Semantic similarity ${semanticPct}%` : null,
                                            isAiScreened ? 'AI screened' : 'Rule-based assessment',
                                        ].filter(Boolean).join(' · ')}
                                    </div>
                                </div>

                                <dl style={{
                                    display: 'grid',
                                    gridTemplateColumns: '90px 1fr',
                                    gap: '10px 14px',
                                    margin: 0,
                                    padding: '14px 16px',
                                    background: 'var(--bg-primary)',
                                    border: '1px solid var(--border)',
                                    borderRadius: 8,
                                    fontSize: 13.5,
                                }}>
                                    <dt style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Matched ({strengths.length})</dt>
                                    <dd style={{ margin: 0, lineHeight: 1.5 }}>
                                        <ExpandableSkillLine items={strengths} emptyText="None recorded" />
                                    </dd>

                                    <dt style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Missing ({missingSkills.length})</dt>
                                    <dd style={{ margin: 0, lineHeight: 1.5 }}>
                                        <ExpandableSkillLine items={missingSkills} color="#B91C1C" emptyText="None" />
                                    </dd>

                                    {bonusSkills.length > 0 && (
                                        <>
                                            <dt style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Also has ({bonusSkills.length})</dt>
                                            <dd style={{ margin: 0, lineHeight: 1.5 }}>
                                                <ExpandableSkillLine items={bonusSkills} color="var(--text-secondary)" />
                                            </dd>
                                        </>
                                    )}
                                </dl>

                                {overview && (
                                    <div>
                                        <h3 style={{
                                            fontSize: 13.5,
                                            fontWeight: 600,
                                            color: 'var(--text-primary)',
                                            margin: '0 0 6px',
                                        }}>
                                            Overall Assessment
                                        </h3>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>
                                            {normalizeMarkdown(overview)}
                                        </ReactMarkdown>
                                    </div>
                                )}

                                {orderedChecklist.length > 0 && (
                                    <div style={{
                                        background: 'var(--bg-primary)',
                                        border: '1px solid var(--border)',
                                        borderRadius: 8,
                                        overflow: 'hidden',
                                    }}>
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '10px 16px',
                                            borderBottom: '1px solid var(--border)',
                                            fontSize: 11,
                                            fontWeight: 600,
                                            letterSpacing: '0.06em',
                                            textTransform: 'uppercase',
                                            color: 'var(--text-muted)',
                                        }}>
                                            <span>Required Skill</span>
                                            <span>Status</span>
                                        </div>
                                        <div>
                                            {orderedChecklist.map((item, idx) => {
                                                const isMatched = item.status === 'Matched'
                                                return (
                                                    <div
                                                        key={idx}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            gap: 12,
                                                            padding: '10px 16px',
                                                            borderBottom: idx < orderedChecklist.length - 1 ? '1px solid var(--border)' : 'none',
                                                        }}
                                                    >
                                                        <span style={{
                                                            fontSize: 13,
                                                            fontWeight: 500,
                                                            color: 'var(--text-primary)',
                                                            wordBreak: 'break-word',
                                                        }}>
                                                            {item.requirement}
                                                        </span>
                                                        <span style={{
                                                            flexShrink: 0,
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: 6,
                                                            fontSize: 12.5,
                                                            fontWeight: 500,
                                                            color: isMatched ? '#15803D' : '#B91C1C',
                                                        }}>
                                                            <span style={{
                                                                width: 7,
                                                                height: 7,
                                                                borderRadius: '50%',
                                                                background: isMatched ? '#15803D' : '#B91C1C',
                                                            }} />
                                                            {isMatched ? 'Matched' : 'Missing'}
                                                        </span>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
