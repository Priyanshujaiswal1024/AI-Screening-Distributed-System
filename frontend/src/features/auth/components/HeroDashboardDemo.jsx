import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Zap, Plus, Users, MessageSquare, FileBarChart2,
    Settings, Briefcase, MousePointer2, Mail, Upload, Check,
} from 'lucide-react'
import { EASE_OUT } from './motionVariants'

/* ── Animated Circular Ring (used in Report & Shortlist views) ── */
function CircularScore({ target, size = 38, stroke = 3, fontSize = 11 }) {
    const [val, setVal] = useState(0)
    const r = (size - stroke * 2) / 2
    const c = 2 * Math.PI * r
    const dash = (val / 100) * c

    useEffect(() => {
        let raf
        const start = performance.now()
        const duration = 700
        const tick = (now) => {
            const p = Math.min(1, (now - start) / duration)
            const eased = 1 - Math.pow(1 - p, 3)
            setVal(Math.round(target * eased))
            if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [target])

    return (
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
                <circle
                    cx={size / 2} cy={size / 2} r={r} fill="none"
                    stroke="#2563eb" strokeWidth={stroke}
                    strokeDasharray={c} strokeDashoffset={c - dash}
                    strokeLinecap="round"
                />
            </svg>
            <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize, fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums',
            }}>
                {val}
            </div>
        </div>
    )
}

/* ── Timeline Phases (matches exact 22s reference video choreography)
   0: Candidates list — bars fill + checkboxes select + Invite modal + SMS toggle + Invited status (0.0s - 5.2s)
   1: Dark AI Screening Waveform — live voice/screening waveform + Q&A transcript + Report ready   (5.2s - 9.6s)
   2: Reports View — big 94 circle + 5 JD criteria bars filling progressively                     (9.6s - 13.0s)
   3: Shortlist View — ranked #1..#5 list with circular score badges                              (13.0s - 16.0s)
   4: Open Roles grid — 4 role cards + cursor clicks + New role                                   (16.0s - 18.8s)
   5: Paste JD & Auto-Extract Criteria -> Create role -> loops seamlessly                         (18.8s - 22.5s)
── */
const PHASE_DURATIONS = [5200, 4400, 3400, 3000, 2800, 3700]

const INITIAL_CANDIDATES = [
    { id: 'pj', initials: 'PJ', name: 'Priyanshu Jaiswal', loc: 'Bengaluru, IN', source: 'Uploaded PDF', match: 94, note: 'Strong system architecture recovery & full-stack ownership.' },
    { id: 'ps', initials: 'PS', name: 'Pranika Shah',      loc: 'Mumbai, IN',    source: 'Bulk Upload',  match: 91, note: 'Strong SQL depth, solid API accuracy & testing.' },
    { id: 'sm', initials: 'SM', name: 'Sebastian Moreau',  loc: 'Chicago, IL',   source: 'Uploaded PDF', match: 87, note: 'Good delivery instincts; lighter on cloud leadership.' },
    { id: 'jc', initials: 'JC', name: 'Julia Costa',       loc: 'Austin, TX',    source: 'Forwarded',    match: 84, note: 'Relevant project background; strong data modeling.' },
    { id: 'dk', initials: 'DK', name: 'Daniel Kim',        loc: 'Seattle, WA',   source: 'Bulk Upload',  match: 81, note: 'Solid technical fundamentals and documentation.' },
    { id: 'rn', initials: 'RN', name: 'Rosa Nunez',        loc: 'New York, NY',  source: 'Forwarded',    match: 78, note: 'Strong communication and cross-team delivery.' },
    { id: 'tb', initials: 'TB', name: 'Tom Becker',        loc: 'Denver, CO',    source: 'Bulk Upload',  match: 61, note: 'Core skills present; missing senior scope.' },
]

const REPORT_CRITERIA = [
    { label: 'Core domain expertise', score: 96, quote: '“Led end-to-end delivery across three product releases and reduced response latency.”' },
    { label: 'Requirements & problem solving', score: 94 },
    { label: 'Data & SQL fluency', score: 92 },
    { label: 'Cross-team ownership', score: 95 },
    { label: 'Communication clarity', score: 91 },
]

const EQUALIZER_BARS = [
    18, 34, 24, 52, 68, 42, 74, 30, 62, 84, 48, 36, 70, 58, 28, 76, 88, 44,
    32, 66, 78, 50, 26, 60, 72, 40, 82, 54, 28, 64, 46, 32, 56, 38, 22,
]

export default function HeroDashboardDemo({ onOpenAuth }) {
    const [phase, setPhase] = useState(0)
    const [subStep, setSubStep] = useState(0)
    const [paused, setPaused] = useState(false)

    // Auto-advance phases cleanly in exact sequence
    useEffect(() => {
        if (paused) return
        setSubStep(0)
        const t1 = setTimeout(() => setSubStep(1), 1100)
        const t2 = setTimeout(() => setSubStep(2), 2400)
        const t3 = setTimeout(() => setSubStep(3), 3800)
        const nextTimer = setTimeout(() => {
            setPhase(prev => (prev + 1) % PHASE_DURATIONS.length)
        }, PHASE_DURATIONS[phase])

        return () => {
            clearTimeout(t1)
            clearTimeout(t2)
            clearTimeout(t3)
            clearTimeout(nextTimer)
        }
    }, [phase, paused])

    // Derive sidebar & tab states from current video phase
    const sidebarActive =
        phase === 2 ? 'Reports' :
        phase >= 4 ? 'Roles' :
        phase === 1 ? 'Interviews' : 'Candidates'

    const activeTab =
        phase === 1 ? 'Interviews' :
        phase === 3 ? 'Shortlist' : 'Candidates'

    // Subtle cinematic zoom/tilt per phase matching the video camera movement
    const cameraTransform =
        phase === 1 ? { scale: 1.025, rotateX: 1, rotateY: -1.5 } :
        phase === 2 ? { scale: 1.015, rotateX: 1.5, rotateY: 1 } :
        phase === 5 ? { scale: 1.02,  rotateX: 1, rotateY: -1 } :
                      { scale: 1,     rotateX: 2, rotateY: -1 }

    return (
        <div
            id="product"
            style={{ maxWidth: 1140, margin: '0 auto', position: 'relative', perspective: 1500 }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            <motion.div
                initial={{ opacity: 0, y: 28, rotateX: 6 }}
                animate={{
                    opacity: 1,
                    y: [0, -4, 0],
                    scale: cameraTransform.scale,
                    rotateX: cameraTransform.rotateX,
                    rotateY: cameraTransform.rotateY,
                }}
                transition={{
                    opacity: { duration: 0.6, ease: EASE_OUT },
                    scale:   { duration: 0.8, ease: EASE_OUT },
                    rotateX: { duration: 0.8, ease: EASE_OUT },
                    rotateY: { duration: 0.8, ease: EASE_OUT },
                    y:       { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
                }}
                style={{
                    background: '#ffffff',
                    borderRadius: 18,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 32px 80px rgba(15, 23, 42, 0.12), 0 8px 24px rgba(15, 23, 42, 0.05)',
                    overflow: 'hidden',
                    display: 'flex',
                    height: 490,
                    textAlign: 'left',
                    position: 'relative',
                    transformOrigin: 'center center',
                }}
            >
                {/* ── Left Product Sidebar ── */}
                <div className="hidden sm:flex" style={{
                    width: 180, flexShrink: 0, background: '#f8fafc',
                    borderRight: '1px solid #e2e8f0', padding: '18px 12px',
                    flexDirection: 'column', justifyContent: 'space-between', zIndex: 2,
                }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', marginBottom: 20 }}>
                            <div style={{
                                width: 22, height: 22, borderRadius: 6, background: '#2563eb',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Zap size={12} color="#fff" fill="#fff" />
                            </div>
                            <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>TalentIQ</span>
                        </div>

                        {[
                            { icon: Briefcase,     label: 'Roles',      targetPhase: 4, badge: '4' },
                            { icon: Users,         label: 'Candidates', targetPhase: 0 },
                            { icon: MessageSquare, label: 'Interviews', targetPhase: 1 },
                            { icon: FileBarChart2, label: 'Reports',    targetPhase: 2 },
                            { icon: Settings,      label: 'Settings',   targetPhase: 5 },
                        ].map(item => {
                            const active = sidebarActive === item.label
                            return (
                                <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => { setPhase(item.targetPhase); setSubStep(0) }}
                                    style={{
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        width: '100%', padding: '8px 10px', borderRadius: 8, marginBottom: 2,
                                        border: 'none', cursor: 'pointer', textAlign: 'left',
                                        background: active ? '#eff6ff' : 'transparent',
                                        color: active ? '#2563eb' : '#475569',
                                        fontSize: 12.5, fontWeight: active ? 600 : 500,
                                        transition: 'background 150ms ease, color 150ms ease',
                                    }}
                                >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <item.icon size={14} strokeWidth={1.75} />
                                        {item.label}
                                    </span>
                                    {item.badge && (
                                        <span style={{
                                            fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 999,
                                            background: '#e2e8f0', color: '#475569',
                                        }}>{item.badge}</span>
                                    )}
                                </button>
                            )
                        })}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px' }}>
                        <div style={{
                            width: 24, height: 24, borderRadius: '50%', background: '#0f172a', color: '#fff',
                            fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>MR</div>
                        <span style={{ fontSize: 11.5, fontWeight: 500, color: '#475569' }}>Maya Reyes</span>
                    </div>
                </div>

                {/* ── Right Main Workspace Canvas ── */}
                <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#ffffff' }}>
                    <AnimatePresence mode="wait">

                        {/* ══════════ ACT 0: CANDIDATES + CHECKBOXES + INVITE MODAL + INVITED STATUS ══════════ */}
                        {phase === 0 && (
                            <motion.div
                                key="phase-candidates"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.25 }}
                                style={{ padding: '22px 26px', height: '100%', position: 'relative' }}
                            >
                                {/* Role header */}
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>Role</div>
                                        <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                                            Supply Chain &amp; Ops Analyst
                                        </div>
                                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                                            Forward resumes to <span style={{ color: '#2563eb' }}>analyst-intake@talentiq.ai</span>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 9px', borderRadius: 999 }}>5 criteria</span>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 9px', borderRadius: 999 }}>8 candidates</span>
                                    </div>
                                </div>

                                {/* Sub tabs */}
                                <div style={{ display: 'flex', gap: 18, borderBottom: '1px solid #e2e8f0', paddingBottom: 8, marginBottom: 10, fontSize: 12 }}>
                                    {['Candidates', 'Interviews', 'Shortlist'].map(t => (
                                        <span key={t} onClick={() => setPhase(t === 'Shortlist' ? 3 : t === 'Interviews' ? 1 : 0)} style={{
                                            cursor: 'pointer',
                                            color: activeTab === t ? '#0f172a' : '#64748b',
                                            fontWeight: activeTab === t ? 600 : 500,
                                            borderBottom: activeTab === t ? '2px solid #2563eb' : 'none',
                                            paddingBottom: 8, marginBottom: -9,
                                        }}>{t}</span>
                                    ))}
                                </div>

                                {/* Table Header */}
                                <div style={{
                                    display: 'grid', gridTemplateColumns: '26px 1.6fr 1fr 1.2fr 76px',
                                    gap: 10, padding: '6px 4px', fontSize: 10.5, fontWeight: 600, color: '#94a3b8',
                                    borderBottom: '1px solid #f1f5f9',
                                }}>
                                    <span />
                                    <span>Candidate</span>
                                    <span className="hidden md:block">Source</span>
                                    <span>Resume match</span>
                                    <span style={{ textAlign: 'right' }}>Status</span>
                                </div>

                                {/* Candidate Rows */}
                                <div style={{ filter: subStep === 2 ? 'blur(2.5px)' : 'none', transition: 'filter 250ms ease' }}>
                                    {INITIAL_CANDIDATES.map((c, idx) => {
                                        const isChecked = (subStep >= 1 && idx < 6)
                                        const isInvited = (subStep >= 3 && idx < 6)
                                        return (
                                            <motion.div
                                                key={c.id}
                                                initial={{ opacity: 0, y: 6 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: idx * 0.04, duration: 0.25 }}
                                                style={{
                                                    display: 'grid', gridTemplateColumns: '26px 1.6fr 1fr 1.2fr 76px',
                                                    gap: 10, alignItems: 'center', padding: '7px 4px',
                                                    borderBottom: '1px solid #f8fafc', fontSize: 12,
                                                }}
                                            >
                                                {/* Checkbox */}
                                                <div style={{
                                                    width: 15, height: 15, borderRadius: '50%',
                                                    border: isChecked ? 'none' : '1.5px solid #cbd5e1',
                                                    background: isChecked ? '#2563eb' : '#fff',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    transition: 'all 180ms ease',
                                                }}>
                                                    {isChecked && <Check size={10} color="#fff" strokeWidth={3} />}
                                                </div>

                                                {/* Avatar & Name */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                                                    <div style={{
                                                        width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                                                        background: '#0f172a', color: '#fff', fontSize: 10, fontWeight: 700,
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    }}>{c.initials}</div>
                                                    <div style={{ minWidth: 0 }}>
                                                        <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                                                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{c.loc}</div>
                                                    </div>
                                                </div>

                                                {/* Source */}
                                                <div className="hidden md:flex" style={{ alignItems: 'center', gap: 5, fontSize: 11, color: '#64748b' }}>
                                                    <Upload size={11} /> {c.source}
                                                </div>

                                                {/* Progress bar + number */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    <div style={{ flex: 1, height: 5, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${c.match}%` }}
                                                            transition={{ duration: 0.75, delay: idx * 0.05, ease: EASE_OUT }}
                                                            style={{ height: '100%', background: c.match >= 75 ? '#2563eb' : '#cbd5e1', borderRadius: 99 }}
                                                        />
                                                    </div>
                                                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', width: 20, fontVariantNumeric: 'tabular-nums' }}>{c.match}</span>
                                                </div>

                                                {/* Status */}
                                                <div style={{ textAlign: 'right' }}>
                                                    <span style={{
                                                        fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 999,
                                                        background: isInvited ? '#eff6ff' : 'transparent',
                                                        color: isInvited ? '#2563eb' : '#94a3b8',
                                                        transition: 'all 250ms ease',
                                                    }}>
                                                        {isInvited ? 'Invited' : 'New'}
                                                    </span>
                                                </div>
                                            </motion.div>
                                        )
                                    })}
                                </div>

                                {/* Pop-up "Invite 6 candidates" Modal */}
                                <AnimatePresence>
                                    {subStep === 2 && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            transition={{ duration: 0.25, ease: EASE_OUT }}
                                            style={{
                                                position: 'absolute', left: '50%', top: '52%', transform: 'translate(-50%, -50%)',
                                                width: 310, background: '#ffffff', borderRadius: 16,
                                                border: '1px solid #e2e8f0', boxShadow: '0 24px 60px rgba(15,23,42,0.22)',
                                                padding: 20, zIndex: 10,
                                            }}
                                        >
                                            <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Invite 6 candidates</div>
                                            <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 14 }}>
                                                They get a link to complete screening on their schedule.
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 8 }}>
                                                <div>
                                                    <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>Email</div>
                                                    <div style={{ fontSize: 10, color: '#64748b' }}>From your hiring inbox</div>
                                                </div>
                                                <div style={{ width: 32, height: 18, borderRadius: 999, background: '#2563eb', padding: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                                    <div style={{ width: 14, height: 14, borderRadius: '50%', background: '#fff' }} />
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 16 }}>
                                                <div>
                                                    <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>SMS</div>
                                                    <div style={{ fontSize: 10, color: '#64748b' }}>To the number on resume</div>
                                                </div>
                                                <motion.div
                                                    animate={{ backgroundColor: ['#cbd5e1', '#2563eb'] }}
                                                    transition={{ duration: 0.4, delay: 0.4 }}
                                                    style={{ width: 32, height: 18, borderRadius: 999, padding: 2, display: 'flex', alignItems: 'center' }}
                                                >
                                                    <motion.div
                                                        animate={{ x: [0, 14] }}
                                                        transition={{ duration: 0.35, delay: 0.4 }}
                                                        style={{ width: 14, height: 14, borderRadius: '50%', background: '#fff' }}
                                                    />
                                                </motion.div>
                                            </div>

                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                                <span style={{ fontSize: 11.5, padding: '7px 14px', borderRadius: 8, border: '1px solid #e2e8f0', color: '#475569' }}>Cancel</span>
                                                <motion.span
                                                    animate={{ scale: [1, 0.94, 1] }}
                                                    transition={{ delay: 0.95, duration: 0.25 }}
                                                    style={{ fontSize: 11.5, fontWeight: 600, padding: '7px 14px', borderRadius: 999, background: '#2563eb', color: '#fff' }}
                                                >
                                                    Send invites
                                                </motion.span>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Animated pointer gliding across checkboxes -> Send invites */}
                                <motion.div
                                    animate={
                                        subStep === 0 ? { x: 40, y: 120 } :
                                        subStep === 1 ? { x: 14, y: 220 } :
                                        subStep === 2 ? { x: 480, y: 318 } :
                                        { x: 640, y: 120 }
                                    }
                                    transition={{ duration: 0.55, ease: EASE_OUT }}
                                    style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', zIndex: 20, color: '#0f172a' }}
                                >
                                    <MousePointer2 size={18} fill="#0f172a" stroke="#ffffff" strokeWidth={1.5} />
                                </motion.div>
                            </motion.div>
                        )}

                        {/* ══════════ ACT 1: DARK AI WAVEFORM SCREENING OVERLAY ══════════ */}
                        {phase === 1 && (
                            <motion.div
                                key="phase-waveform"
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.35, ease: EASE_OUT }}
                                style={{
                                    height: '100%',
                                    background: 'linear-gradient(180deg, #05070c 0%, #090d16 100%)',
                                    color: '#ffffff',
                                    padding: '28px 34px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                        <div style={{
                                            width: 38, height: 38, borderRadius: '50%',
                                            background: '#1e293b', border: '1px solid #334155',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 12, fontWeight: 700,
                                        }}>PJ</div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, color: '#60a5fa', fontWeight: 600 }}>
                                                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3b82f6' }} />
                                                AI Screening Session · Active
                                            </div>
                                            <div style={{ fontSize: 16, fontWeight: 700 }}>Priyanshu Jaiswal</div>
                                            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>Evaluated by TalentIQ AI · First Round</div>
                                        </div>
                                    </div>
                                    <div style={{ fontSize: 12, color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>04:13</div>
                                </div>

                                {/* Electric Blue Equalizer Bars */}
                                <div style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    gap: 5, height: 96, padding: '0 8px',
                                }}>
                                    {EQUALIZER_BARS.map((h, i) => (
                                        <motion.div
                                            key={i}
                                            animate={{ height: [h * 0.45, h, h * 0.6, h * 0.9] }}
                                            transition={{
                                                duration: 1.1 + (i % 4) * 0.18,
                                                repeat: Infinity,
                                                repeatType: 'reverse',
                                                ease: 'easeInOut',
                                            }}
                                            style={{
                                                flex: 1,
                                                borderRadius: 99,
                                                background: i % 3 === 0 ? '#60a5fa' : '#2563eb',
                                                minHeight: 8,
                                            }}
                                        />
                                    ))}
                                </div>

                                {/* Q&A Dialogue lines + Report ready pill */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    <motion.div
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.25 }}
                                        style={{ display: 'flex', gap: 14, fontSize: 12.5 }}
                                    >
                                        <span style={{ color: '#64748b', width: 88, flexShrink: 0 }}>TalentIQ (AI)</span>
                                        <span style={{ color: '#e2e8f0' }}>Tell me about a time a production bottleneck hit scale. What did you do?</span>
                                    </motion.div>

                                    <motion.div
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: subStep >= 1 ? 1 : 0, y: subStep >= 1 ? 0 : 8 }}
                                        transition={{ duration: 0.35 }}
                                        style={{ display: 'flex', gap: 14, fontSize: 12.5 }}
                                    >
                                        <span style={{ color: '#64748b', width: 88, flexShrink: 0 }}>Priyanshu</span>
                                        <span style={{ color: '#ffffff', fontWeight: 500 }}>
                                            Delivery latency spiked across two services, so I isolated the bottleneck, rebalanced queues, and restored SLA targets.
                                        </span>
                                    </motion.div>

                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: subStep >= 2 ? 1 : 0, scale: subStep >= 2 ? 1 : 0.95 }}
                                        transition={{ duration: 0.3 }}
                                    >
                                        <span style={{
                                            display: 'inline-block', fontSize: 11.5, fontWeight: 600,
                                            padding: '6px 14px', borderRadius: 999,
                                            background: '#2563eb', color: '#ffffff',
                                        }}>
                                            Evaluation complete · report ready
                                        </span>
                                    </motion.div>
                                </div>
                            </motion.div>
                        )}

                        {/* ══════════ ACT 2: EVALUATION REPORT (BIG 94 RING + 5 CRITERIA BARS) ══════════ */}
                        {phase === 2 && (
                            <motion.div
                                key="phase-report"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.28 }}
                                style={{ padding: '22px 26px', height: '100%' }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>Role</div>
                                        <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>Supply Chain &amp; Ops Analyst</div>
                                    </div>
                                    <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 10px', borderRadius: 999 }}>
                                        Evaluation Report
                                    </span>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 18, alignItems: 'start', marginTop: 18 }}>
                                    {/* Left score summary card */}
                                    <div style={{
                                        padding: 20, borderRadius: 14, border: '1px solid #e2e8f0',
                                        background: '#f8fafc', textAlign: 'center',
                                    }}>
                                        <div style={{
                                            width: 36, height: 36, borderRadius: '50%', background: '#0f172a', color: '#fff',
                                            fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            margin: '0 auto 8px',
                                        }}>PJ</div>
                                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>Priyanshu Jaiswal</div>
                                        <div style={{ fontSize: 11, color: '#64748b', marginBottom: 16 }}>Evaluation report</div>
                                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                                            <CircularScore target={94} size={82} stroke={6} fontSize={22} />
                                        </div>
                                        <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.4 }}>
                                            Scored on 5 criteria from the job description
                                        </div>
                                    </div>

                                    {/* Right 5 JD criteria bars */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        {REPORT_CRITERIA.map((cr, idx) => (
                                            <div key={cr.label} style={{
                                                padding: '10px 14px', borderRadius: 10,
                                                border: '1px solid #e2e8f0', background: '#ffffff',
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                                    <span style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>{cr.label}</span>
                                                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{cr.score}</span>
                                                </div>
                                                <div style={{ height: 4, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                                                    <motion.div
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${cr.score}%` }}
                                                        transition={{ duration: 0.75, delay: idx * 0.08, ease: EASE_OUT }}
                                                        style={{ height: '100%', background: '#2563eb', borderRadius: 99 }}
                                                    />
                                                </div>
                                                {cr.quote && (
                                                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, fontStyle: 'italic' }}>
                                                        {cr.quote}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* ══════════ ACT 3: RANKED SHORTLIST VIEW ══════════ */}
                        {phase === 3 && (
                            <motion.div
                                key="phase-shortlist"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.28 }}
                                style={{ padding: '22px 26px', height: '100%' }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>Role</div>
                                        <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>Supply Chain &amp; Ops Analyst</div>
                                    </div>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 9px', borderRadius: 999 }}>5 criteria</span>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 9px', borderRadius: 999 }}>5 shortlisted</span>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: 18, borderBottom: '1px solid #e2e8f0', paddingBottom: 8, marginBottom: 10, fontSize: 12 }}>
                                    <span style={{ color: '#64748b' }}>Candidates</span>
                                    <span style={{ color: '#64748b' }}>Interviews</span>
                                    <span style={{ color: '#0f172a', fontWeight: 600, borderBottom: '2px solid #2563eb', paddingBottom: 8, marginBottom: -9 }}>Shortlist</span>
                                </div>

                                {INITIAL_CANDIDATES.slice(0, 5).map((c, idx) => (
                                    <motion.div
                                        key={c.id}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.08, duration: 0.28, ease: EASE_OUT }}
                                        style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                                            padding: '9px 6px', borderBottom: idx < 4 ? '1px solid #f1f5f9' : 'none',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                                            <span style={{ fontSize: 12, color: '#64748b', width: 14, fontVariantNumeric: 'tabular-nums' }}>{idx + 1}</span>
                                            <div style={{
                                                width: 28, height: 28, borderRadius: '50%',
                                                background: idx === 0 ? '#2563eb' : '#0f172a', color: '#fff',
                                                fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                            }}>{c.initials}</div>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{c.name}</div>
                                                <div style={{ fontSize: 10.5, color: '#94a3b8' }}>Screened today</div>
                                            </div>
                                        </div>
                                        <div className="hidden md:block" style={{ flex: 1.2, fontSize: 11.5, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {c.note}
                                        </div>
                                        <CircularScore target={c.match} size={36} stroke={3} fontSize={10.5} />
                                    </motion.div>
                                ))}
                            </motion.div>
                        )}

                        {/* ══════════ ACT 4: OPEN ROLES GRID + "+ NEW ROLE" CLICK ══════════ */}
                        {phase === 4 && (
                            <motion.div
                                key="phase-roles"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.28 }}
                                style={{ padding: '24px 28px', height: '100%', position: 'relative' }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>Hiring</div>
                                        <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a' }}>Open roles</div>
                                    </div>
                                    <motion.button
                                        type="button"
                                        onClick={() => onOpenAuth('signup')}
                                        animate={{ scale: subStep >= 1 ? [1, 0.94, 1] : 1 }}
                                        transition={{ duration: 0.25 }}
                                        style={{
                                            display: 'inline-flex', alignItems: 'center', gap: 6,
                                            background: '#2563eb', color: '#fff', border: 'none',
                                            padding: '9px 16px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                                        }}
                                    >
                                        <Plus size={14} /> New role
                                    </motion.button>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
                                    {[
                                        { title: 'Customer Support Specialist', applied: 212, screened: 64, shortlisted: 9, pct: 72 },
                                        { title: 'Store Manager, Chicago',      applied: 96,  screened: 31, shortlisted: 5, pct: 58 },
                                        { title: 'Warehouse Associate',         applied: 340, screened: 118, shortlisted: 22, pct: 80 },
                                        { title: 'Field Sales Representative',  applied: 58,  screened: 12, shortlisted: 3, pct: 45 },
                                    ].map((r, i) => (
                                        <motion.div
                                            key={r.title}
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: i * 0.06 }}
                                            style={{
                                                padding: 18, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc',
                                            }}
                                        >
                                            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>{r.title}</div>
                                            <div style={{ display: 'flex', gap: 20, marginBottom: 12, fontVariantNumeric: 'tabular-nums' }}>
                                                <div>
                                                    <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{r.applied}</div>
                                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>applicants</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{r.screened}</div>
                                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>screened</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: 20, fontWeight: 800, color: '#2563eb' }}>{r.shortlisted}</div>
                                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>shortlisted</div>
                                                </div>
                                            </div>
                                            <div style={{ height: 4, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${r.pct}%` }}
                                                    transition={{ duration: 0.7, delay: i * 0.08 }}
                                                    style={{ height: '100%', background: '#2563eb', borderRadius: 99 }}
                                                />
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>

                                <motion.div
                                    initial={{ x: 420, y: 260 }}
                                    animate={{ x: 745, y: 34 }}
                                    transition={{ duration: 0.9, ease: EASE_OUT }}
                                    style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', color: '#0f172a' }}
                                >
                                    <MousePointer2 size={18} fill="#0f172a" stroke="#ffffff" strokeWidth={1.5} />
                                </motion.div>
                            </motion.div>
                        )}

                        {/* ══════════ ACT 5: PASTE JOB DESCRIPTION -> AUTO-EXTRACT CRITERIA -> CREATE ROLE ══════════ */}
                        {phase === 5 && (
                            <motion.div
                                key="phase-create-jd"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.28 }}
                                style={{ padding: '22px 26px', height: '100%', position: 'relative' }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>New role</div>
                                        <div style={{ fontSize: 19, fontWeight: 800, color: '#0f172a' }}>Paste the job description</div>
                                    </div>
                                    <motion.button
                                        type="button"
                                        onClick={() => onOpenAuth('signup')}
                                        animate={{ scale: subStep >= 2 ? [1, 0.94, 1] : 1 }}
                                        style={{
                                            background: '#2563eb', color: '#fff', border: 'none',
                                            padding: '8px 16px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                        }}
                                    >
                                        Create role
                                    </motion.button>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                                    {/* Left JD editor */}
                                    <div style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: 11.5, color: '#334155', lineHeight: 1.6 }}>
                                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', marginBottom: 8 }}>Job description</div>
                                        <p style={{ marginBottom: 10, fontWeight: 500, color: '#0f172a' }}>
                                            We're hiring a Supply Chain &amp; Ops Analyst to own demand planning across 40 locations.
                                        </p>
                                        <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>What you'll do</div>
                                        <div style={{ color: '#475569', marginBottom: 8 }}>
                                            · Build weekly forecasts &amp; keep stock accurate<br />
                                            · Work with vendors on lead times &amp; SLAs
                                        </div>
                                        <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>What you bring</div>
                                        <div style={{ color: '#475569' }}>
                                            · 2+ years in operations &amp; analytics<br />
                                            · Strong Excel, SQL &amp; ownership end to end
                                        </div>
                                    </div>

                                    {/* Right auto-extracted criteria */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b' }}>Extracted from the job description</div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#ffffff', fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                                            Supply Chain &amp; Ops Analyst
                                        </div>
                                        {[
                                            'Demand forecasting',
                                            'Vendor management',
                                            'Inventory accuracy',
                                            'Excel and SQL',
                                            'End-to-end ownership',
                                        ].map((crit, i) => (
                                            <motion.div
                                                key={crit}
                                                initial={{ opacity: 0, x: 10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: i * 0.14, duration: 0.25 }}
                                                style={{
                                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                    padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc',
                                                    fontSize: 12, fontWeight: 600, color: '#0f172a',
                                                }}
                                            >
                                                <span>{crit}</span>
                                                <span style={{ fontSize: 10.5, fontWeight: 500, color: '#64748b' }}>from JD</span>
                                            </motion.div>
                                        ))}
                                    </div>
                                </div>

                                <motion.div
                                    initial={{ x: 520, y: 260 }}
                                    animate={{ x: 760, y: 34 }}
                                    transition={{ duration: 1.0, delay: 0.9, ease: EASE_OUT }}
                                    style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', color: '#0f172a' }}
                                >
                                    <MousePointer2 size={18} fill="#0f172a" stroke="#ffffff" strokeWidth={1.5} />
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    )
}
