import React, { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Zap, ArrowRight, Plus, Check, FileText, UploadCloud,
    Mail, ClipboardCheck, BarChart3, MessageSquare,
    ShieldCheck, Github, Play, Pause,
} from 'lucide-react'
import {
    EASE_OUT, VIEWPORT_ONCE, fadeUp, staggerContainer,
    cardItem, imageReveal, AnimatedCounter,
} from './motionVariants'

/* ── Shared Section Eyebrow + Split Header ── */
function SectionHeader({ eyebrow, title, subtitle, dark = false }) {
    return (
        <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            style={{
                display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                marginBottom: 36, flexWrap: 'wrap', gap: 20,
            }}
        >
            <div>
                <div style={{
                    fontSize: 11, fontWeight: 700, color: dark ? '#60a5fa' : '#2563eb',
                    letterSpacing: '0.07em', marginBottom: 10, textTransform: 'uppercase',
                }}>
                    {eyebrow}
                </div>
                <h2 style={{
                    fontSize: 'clamp(28px, 3.6vw, 40px)', fontWeight: 800,
                    color: dark ? '#ffffff' : '#0f172a', letterSpacing: '-0.03em', lineHeight: 1.08,
                }}>
                    {title}
                </h2>
            </div>
            {subtitle && (
                <p style={{ fontSize: 14, color: dark ? '#94a3b8' : '#475569', maxWidth: 390, lineHeight: 1.6 }}>
                    {subtitle}
                </p>
            )}
        </motion.div>
    )
}

/* ── Part 4: Social Proof / Neutral Product Benefit Strip ── */
export function StackTrustStrip() {
    const benefits = [
        'Automated Resume Parsing',
        'Criteria-Based Scoring',
        'Ranked Candidate Shortlists',
        'Evidence-Backed Reports',
        'AI Candidate Q&A',
        'Structured Interview Rubrics',
    ]
    return (
        <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            style={{
                maxWidth: 1280, margin: '0 auto', padding: '24px 36px 56px',
                textAlign: 'center',
            }}
        >
            <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.08em', marginBottom: 18 }}>
                USED BY TEAMS HIRING AT SCALE
            </div>
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: '14px 32px', flexWrap: 'wrap',
            }}>
                {benefits.map((item) => (
                    <span key={item} style={{ fontSize: 13.5, fontWeight: 600, color: '#64748b', letterSpacing: '-0.01em' }}>
                        {item}
                    </span>
                ))}
            </div>
        </motion.div>
    )
}

/* ── Part 5: Problem Section ("The first round eats the week.") ── */
export function ProblemSection({ onOpenAuth }) {
    const cards = [
        {
            title: '300 resumes, one afternoon',
            body: 'You do not read the three hundredth the way you read the third. The last fifty get a fraction of the attention the first fifty got.',
        },
        {
            title: 'Screening calls eat the calendar',
            body: 'Each first call costs you a reschedule and half an hour your hiring team does not get back.',
        },
        {
            title: 'The good ones do not wait',
            body: 'Your shortlist is ready on Thursday. The strongest candidate took another offer on Tuesday.',
        },
    ]

    return (
        <div style={{ background: '#f3f5f8', borderTop: '1px solid #e8edf3', borderBottom: '1px solid #e8edf3' }}>
        <section id="features" style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px' }}>
            <SectionHeader
                eyebrow="THE PROBLEM"
                title={<>The first round eats<br />the week.</>}
                subtitle="Hiring is one of the most people-intensive things a company does. The heaviest part is the first-round screen, and it lands on the people you can least afford to tie up."
            />

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                    gap: 16,
                }}
            >
                {cards.map((c) => (
                    <motion.div
                        key={c.title}
                        variants={cardItem}
                        whileHover={{ y: -3, boxShadow: '0 12px 28px rgba(15,23,42,0.06)' }}
                        style={{
                            padding: 24, borderRadius: 16,
                            border: '1px solid #e2e8f0', background: '#ffffff',
                            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                            minHeight: 224, transition: 'box-shadow 200ms ease',
                        }}
                    >
                        <div>
                            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
                                {c.title}
                            </h3>
                            <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>
                                {c.body}
                            </p>
                        </div>
                    </motion.div>
                ))}

                {/* Fourth card highlighted in Royal Blue */}
                <motion.div
                    variants={cardItem}
                    whileHover={{ y: -3, boxShadow: '0 14px 32px rgba(37,99,235,0.28)' }}
                    onClick={() => onOpenAuth('signup')}
                    style={{
                        padding: 24, borderRadius: 16,
                        background: '#2563eb', color: '#ffffff',
                        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                        minHeight: 224, cursor: 'pointer',
                    }}
                >
                    <div>
                        <h3 style={{ fontSize: 15, fontWeight: 700, color: '#ffffff', marginBottom: 10 }}>
                            AI interviews and resume analysis
                        </h3>
                        <p style={{ fontSize: 13.5, lineHeight: 1.6, color: 'rgba(255,255,255,0.92)' }}>
                            Screen every resume against your exact role rubric, highlight skill gaps automatically, and surface the strongest finalists in minutes.
                        </p>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 16 }}>
                        Start Free <ArrowRight size={13} />
                    </div>
                </motion.div>
            </motion.div>
        </section>
        </div>
    )
}

/* ── Part 6: How It Works ("Paste the job. Get the shortlist.") ── */
export function HowItWorksSection() {
    return (
        <section id="how-it-works" style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px', borderTop: '1px solid #f1f5f9' }}>
            <SectionHeader
                eyebrow="HOW IT WORKS"
                title={<>Paste the job. Get<br />the shortlist.</>}
                subtitle="Candidate screening in three steps. Your team only looks at the people worth looking at."
            />

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 20 }}
            >
                {/* STEP 01 */}
                <motion.div
                    variants={cardItem}
                    whileHover={{ y: -3 }}
                    style={{ padding: 24, borderRadius: 16, border: '1px solid #e2e8f0', background: '#ffffff', display: 'flex', flexDirection: 'column' }}
                >
                    <div style={{
                        width: 28, height: 28, borderRadius: '50%', background: '#2563eb', color: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 700, marginBottom: 14,
                    }}>1</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        Paste the job description
                    </div>
                    <div style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55 }}>
                        Add your role title, experience requirement, and required skills. Every applicant is scored against the exact same bar.
                    </div>
                    <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                        <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <span style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em' }}>JOB DESCRIPTION</span>
                                <span style={{ fontSize: 10.5, fontWeight: 600, color: '#2563eb' }}>3y+ exp · Full-Time</span>
                            </div>
                            <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 8 }}>Senior Product Engineer</div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {['React & TypeScript', 'REST APIs', 'SQL'].map((tag) => (
                                    <span key={tag} style={{ padding: '3px 9px', borderRadius: 6, background: '#fff', border: '1px solid #e2e8f0', color: '#0f172a', fontWeight: 500 }}>
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* STEP 02 */}
                <motion.div
                    variants={cardItem}
                    whileHover={{ y: -3 }}
                    style={{ padding: 24, borderRadius: 16, border: '1px solid #e2e8f0', background: '#ffffff', display: 'flex', flexDirection: 'column' }}
                >
                    <div style={{
                        width: 28, height: 28, borderRadius: '50%', background: '#2563eb', color: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 700, marginBottom: 14,
                    }}>2</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        TalentIQ runs the first round
                    </div>
                    <div style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55 }}>
                        Upload resumes in bulk. TalentIQ evaluates candidate experience, checks matched vs. missing skills, and prepares interview prompts.
                    </div>
                    <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                        <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>AI Screening Report</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: '#059669' }}>
                                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#059669' }} />
                                    Evaluated
                                </span>
                            </div>
                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', color: '#475569', padding: '7px 10px', borderRadius: 8, fontSize: 11.5, marginBottom: 8 }}>
                                Matched 8 of 9 required skills · Verified project scope
                            </div>
                            <div style={{ background: '#2563eb', color: '#fff', padding: '8px 10px', borderRadius: 8, fontSize: 11.5 }}>
                                “Recommended for technical round — strong architecture alignment.”
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* STEP 03 */}
                <motion.div
                    variants={cardItem}
                    whileHover={{ y: -3 }}
                    style={{ padding: 24, borderRadius: 16, border: '1px solid #e2e8f0', background: '#ffffff', display: 'flex', flexDirection: 'column' }}
                >
                    <div style={{
                        width: 28, height: 28, borderRadius: '50%', background: '#2563eb', color: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 700, marginBottom: 14,
                    }}>3</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        Get a ranked shortlist
                    </div>
                    <div style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55 }}>
                        Review every candidate ordered by match percentage with clear evidence and instant interview scheduling.
                    </div>
                    <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                        <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 10 }}>RANKED SHORTLIST</div>
                            {[
                                { r: 1, name: 'Priyanshu J.', w: '88%', s: '88%' },
                                { r: 2, name: 'Rohan V.',     w: '82%', s: '82%' },
                                { r: 3, name: 'Aarav G.',     w: '74%', s: '74%' },
                            ].map((row, i) => (
                                <div key={row.r} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                    <span style={{ width: 16, color: '#64748b', fontWeight: 600 }}>#{row.r}</span>
                                    <span style={{ width: 78, color: '#0f172a', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.name}</span>
                                    <div style={{ flex: 1, height: 6, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                                        <motion.div
                                            initial={{ width: 0 }}
                                            whileInView={{ width: row.w }}
                                            viewport={VIEWPORT_ONCE}
                                            transition={{ duration: 0.7, delay: i * 0.12, ease: EASE_OUT }}
                                            style={{ height: '100%', background: '#2563eb', borderRadius: 99 }}
                                        />
                                    </div>
                                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{row.s}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </section>
    )
}

/* ── Part 7: Built for teams that hire at volume (Real-Life Industry Photos) ── */
export function VolumeSection({ onOpenAuth }) {
    const industries = [
        {
            title: 'BPO & Outsourcing',
            desc: 'Fill seats consistently without overwhelming your screening team.',
            img: 'https://images.unsplash.com/photo-1556745757-8d76bdb6984b?auto=format&fit=crop&w=800&q=80',
        },
        {
            title: 'Staffing & RPO',
            desc: 'Screen every requisition quickly while maintaining high placement quality.',
            img: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
        },
        {
            title: 'Hotels, Restaurants & Retail',
            desc: 'Keep the same evaluation bar for every location and shift.',
            img: 'https://images.unsplash.com/photo-1556740758-90de374c12ad?auto=format&fit=crop&w=800&q=80',
        },
        {
            title: 'Field & Frontline Services',
            desc: 'Evaluate high-volume applicants fast as applications arrive.',
            img: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=800&q=80',
        },
    ]

    return (
        <section id="industries" style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px', borderTop: '1px solid #f1f5f9' }}>
            <SectionHeader
                eyebrow="WHAT IT'S FOR"
                title={<>Built for teams that<br />hire at volume.</>}
                subtitle="An AI hiring platform for roles with hundreds of applicants."
            />

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}
            >
                {industries.map((item) => (
                    <motion.div
                        key={item.title}
                        variants={imageReveal}
                        whileHover={{ y: -4 }}
                        onClick={() => onOpenAuth('signup')}
                        style={{
                            position: 'relative', height: 320, borderRadius: 18, overflow: 'hidden',
                            cursor: 'pointer', background: '#0f172a',
                            boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                        }}
                    >
                        <motion.img
                            src={item.img}
                            alt={item.title}
                            loading="lazy"
                            whileHover={{ scale: 1.035 }}
                            transition={{ duration: 0.4, ease: EASE_OUT }}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        <div style={{
                            position: 'absolute', inset: 0,
                            background: 'linear-gradient(180deg, rgba(15,23,42,0.06) 35%, rgba(15,23,42,0.90) 100%)',
                            display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
                            padding: 22, color: '#ffffff',
                        }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>{item.title}</h3>
                            <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.85)', lineHeight: 1.45, marginBottom: 10 }}>
                                {item.desc}
                            </p>
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                Start Free <ArrowRight size={12} />
                            </span>
                        </div>
                    </motion.div>
                ))}
            </motion.div>
        </section>
    )
}

/* ── Part 8: Keep the stack you already run (Verified Capabilities) ── */
export function IntegrationsSection({ onOpenAuth }) {
    const capabilities = [
        { name: 'PDF Resumes',       icon: FileText },
        { name: 'Bulk Upload',       icon: UploadCloud },
        { name: 'Rubric Builder',    icon: ClipboardCheck },
        { name: 'Ranked Shortlists', icon: BarChart3 },
        { name: 'Recruiter Copilot', icon: MessageSquare },
        { name: 'Email Invites',     icon: Mail },
    ]

    const benefitColumns = [
        { title: 'Seamless candidate intake', body: 'Upload PDFs individually or in bulk directly alongside each open role.' },
        { title: 'Complete workflow inside TalentIQ', body: 'Manage jobs, evaluate resumes, rank finalists, and track interviews in one place.' },
        { title: 'Dedicated role rubrics', body: 'Each opening preserves its own required skills, experience bar, and candidate pool.' },
        { title: 'Email invites & evidence Q&A', body: 'Ask questions across candidates and send interview invites when ready.' },
    ]

    return (
        <section style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px', borderTop: '1px solid #f1f5f9' }}>
            <SectionHeader
                eyebrow="WORKFLOW"
                title={<>Keep the stack you<br />already run.</>}
                subtitle="Candidates apply where they always did. Your team works where it always did. TalentIQ handles the first round in between."
            />

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: 12,
                    marginBottom: 28,
                }}
            >
                {capabilities.map((cap) => (
                    <motion.div
                        key={cap.name}
                        variants={cardItem}
                        whileHover={{ y: -2, borderColor: '#bfdbfe' }}
                        style={{
                            height: 84, borderRadius: 12,
                            border: '1px solid #e2e8f0', background: '#ffffff',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                            color: '#334155', fontSize: 13, fontWeight: 600,
                            transition: 'border-color 150ms ease',
                        }}
                    >
                        <cap.icon size={16} style={{ color: '#2563eb' }} />
                        {cap.name}
                    </motion.div>
                ))}
            </motion.div>

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 32, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}
            >
                {benefitColumns.map((col) => (
                    <motion.div key={col.title} variants={cardItem}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>{col.title}</div>
                        <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>{col.body}</p>
                    </motion.div>
                ))}
            </motion.div>

            <motion.div
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{
                    padding: '20px 24px', borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16,
                }}
            >
                <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Start with one role. Hand TalentIQ the shortlist.</div>
                    <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>No credit card required · Guided workspace setup</div>
                </div>
                <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    style={{
                        background: '#2563eb', color: '#ffffff', border: 'none', cursor: 'pointer',
                        fontSize: 13, fontWeight: 600, padding: '10px 20px', borderRadius: 999,
                    }}
                >
                    Start Free
                </button>
            </motion.div>
        </section>
    )
}

/* ── Part 9: Cinematic Black Section with Real-Life Workplace Video & Blue Highlight Card ── */
export function CinematicBlackSection({ onOpenAuth }) {
    const videoRef = useRef(null)
    const [playing, setPlaying] = useState(true)
    const [videoFailed, setVideoFailed] = useState(false)

    const togglePlayback = () => {
        if (!videoRef.current) return
        if (videoRef.current.paused) {
            videoRef.current.play().catch(() => {})
            setPlaying(true)
        } else {
            videoRef.current.pause()
            setPlaying(false)
        }
    }

    return (
        <section style={{
            position: 'relative',
            background: '#050505',
            color: '#ffffff',
            overflow: 'hidden',
            padding: '88px 24px',
        }}>
            {/* Real-life workplace footage background with fallback photographic poster */}
            <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={VIEWPORT_ONCE}
                transition={{ duration: 0.9, ease: EASE_OUT }}
                style={{ position: 'absolute', inset: 0, zIndex: 0 }}
            >
                {!videoFailed ? (
                    <video
                        ref={videoRef}
                        autoPlay
                        muted
                        loop
                        playsInline
                        poster="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=80"
                        onError={() => setVideoFailed(true)}
                        style={{
                            width: '100%', height: '100%', objectFit: 'cover',
                            opacity: 0.28, filter: 'grayscale(35%) contrast(1.05)',
                        }}
                    >
                        <source src="https://assets.mixkit.co/videos/preview/mixkit-business-team-meeting-in-a-modern-office-4791-large.mp4" type="video/mp4" />
                    </video>
                ) : (
                    <img
                        src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=80"
                        alt="Hiring team collaborating"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.22 }}
                    />
                )}
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'radial-gradient(circle at 75% 25%, rgba(37,99,235,0.16), transparent 55%), linear-gradient(180deg, rgba(5,5,5,0.78) 0%, rgba(5,5,5,0.88) 100%)',
                }} />
            </motion.div>

            {/* Foreground content */}
            <div style={{ maxWidth: 1180, margin: '0 auto', position: 'relative', zIndex: 1 }}>
                <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="visible"
                    viewport={VIEWPORT_ONCE}
                    style={{
                        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                        flexWrap: 'wrap', gap: 28, marginBottom: 48,
                    }}
                >
                    <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#60a5fa', letterSpacing: '0.08em', marginBottom: 10 }}>
                            HUMAN-CENTERED HIRING
                        </div>
                        <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 42px)', fontWeight: 800, color: '#ffffff', marginBottom: 10, letterSpacing: '-0.03em' }}>
                            People make the call.
                        </h2>
                        <p style={{ fontSize: 14.5, color: '#cbd5e1', maxWidth: 500, lineHeight: 1.6 }}>
                            Every score traces back to matched skills and candidate evidence so your hiring team makes confident decisions, never black-box guesses.
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: 36, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div>
                            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff' }}><AnimatedCounter target={2} suffix="×" /></div>
                            <div style={{ fontSize: 12, color: '#94a3b8' }}>faster shortlisting</div>
                        </div>
                        <div>
                            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff' }}><AnimatedCounter target={70} suffix="%" /></div>
                            <div style={{ fontSize: 12, color: '#94a3b8' }}>less manual screening</div>
                        </div>
                        {!videoFailed && (
                            <button
                                type="button"
                                onClick={togglePlayback}
                                aria-label={playing ? 'Pause background video' : 'Play background video'}
                                style={{
                                    width: 36, height: 36, borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                                    color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                    cursor: 'pointer',
                                }}
                            >
                                {playing ? <Pause size={14} /> : <Play size={14} />}
                            </button>
                        )}
                    </div>
                </motion.div>

                {/* Demonstration Preview Highlight Card (Explicitly labeled Product Preview — zero fabricated testimonials) */}
                <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="visible"
                    viewport={VIEWPORT_ONCE}
                    style={{
                        padding: '34px 36px', borderRadius: 20,
                        background: '#2563eb', color: '#ffffff',
                        boxShadow: '0 24px 60px rgba(37,99,235,0.3)',
                        display: 'flex', flexDirection: 'column', gap: 18,
                    }}
                >
                    <div style={{
                        display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 6,
                        fontSize: 10.5, fontWeight: 700, letterSpacing: '0.07em',
                        padding: '4px 10px', borderRadius: 999,
                        background: 'rgba(255,255,255,0.16)', color: '#ffffff',
                    }}>
                        PRODUCT PREVIEW · WORKFLOW DEMONSTRATION
                    </div>
                    <p style={{ fontSize: 'clamp(18px, 2.3vw, 24px)', fontWeight: 700, lineHeight: 1.4, maxWidth: 860 }}>
                        “Paste the job requirements, upload an applicant batch, and review a ranked shortlist complete with matched requirements, missing skill gaps, and tailored interview questions.”
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                        <div>
                            <div style={{ fontSize: 13.5, fontWeight: 700 }}>TalentIQ Evaluation Pipeline</div>
                            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.82)' }}>Interactive Recruiter Workspace · Sample Preview</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => onOpenAuth('signup')}
                            style={{
                                background: '#ffffff', color: '#2563eb', border: 'none', cursor: 'pointer',
                                fontSize: 13, fontWeight: 700, padding: '10px 20px', borderRadius: 999,
                                display: 'inline-flex', alignItems: 'center', gap: 6,
                            }}
                        >
                            Try the Workspace <ArrowRight size={14} />
                        </button>
                    </div>
                </motion.div>
            </div>
        </section>
    )
}

/* ── Part 10: Pricing Section (4-card layout, no invented dollar prices) ── */
export function PricingSection({ onOpenAuth }) {
    const plans = [
        {
            name: 'Pay as you go',
            headline: 'Flexible',
            sub: 'Configure usage for seasonal hiring',
            cta: 'Start Free',
            action: () => onOpenAuth('signup'),
            featured: false,
            features: ['Core AI resume screening', 'Ranked candidate shortlists', 'No upfront commitment'],
        },
        {
            name: 'Starter',
            headline: 'Free Access',
            sub: 'Explore the core recruiter workflow',
            cta: 'Start Free',
            action: () => onOpenAuth('signup'),
            featured: false,
            features: ['Job rubric & skill builder', 'Matched vs. missing skill reports', 'Email OTP verification'],
        },
        {
            name: 'Growth',
            headline: 'Most Popular',
            sub: 'For growing teams hiring continuously',
            cta: 'Start Free',
            action: () => onOpenAuth('signup'),
            featured: true,
            badge: 'Most popular',
            features: ['Bulk resume batch intake', 'Recruiter AI Copilot Q&A', 'Pipeline analytics & shortlists'],
        },
        {
            name: 'Enterprise',
            headline: 'Custom',
            sub: 'Tailored deployment & access controls',
            cta: 'Sign In',
            action: () => onOpenAuth('login'),
            featured: false,
            features: ['Custom scoring weights', 'Dedicated team onboarding', 'Architecture source access'],
        },
    ]

    return (
        <section id="pricing" style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px' }}>
            <SectionHeader
                eyebrow="PRICING"
                title={<>Start free. Pay when<br />it pays off.</>}
                subtitle="Explore the full TalentIQ workspace today. No credit card required to begin."
            />

            <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}
            >
                {plans.map((p) => (
                    <motion.div
                        key={p.name}
                        variants={cardItem}
                        whileHover={{ y: -4 }}
                        style={{
                            padding: 24, borderRadius: 16,
                            border: p.featured ? '2px solid #2563eb' : '1px solid #e2e8f0',
                            background: '#ffffff',
                            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                            boxShadow: p.featured ? '0 16px 40px rgba(37,99,235,0.12)' : '0 2px 8px rgba(15,23,42,0.03)',
                            position: 'relative',
                        }}
                    >
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: p.featured ? '#2563eb' : '#64748b' }}>
                                    {p.name}
                                </span>
                                {p.badge && (
                                    <span style={{
                                        fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
                                        background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
                                    }}>
                                        {p.badge}
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 4 }}>
                                {p.headline}
                            </div>
                            <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 20, lineHeight: 1.45 }}>{p.sub}</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                                {p.features.map((f) => (
                                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#334155' }}>
                                        <Check size={14} color="#2563eb" style={{ flexShrink: 0 }} /> {f}
                                    </div>
                                ))}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={p.action}
                            style={{
                                width: '100%', padding: '10px 16px', borderRadius: 999, fontSize: 13, fontWeight: 600,
                                border: p.featured ? 'none' : '1px solid #e2e8f0',
                                background: p.featured ? '#2563eb' : '#f8fafc',
                                color: p.featured ? '#ffffff' : '#0f172a',
                                cursor: 'pointer',
                            }}
                        >
                            {p.cta}
                        </button>
                    </motion.div>
                ))}
            </motion.div>

            <div style={{
                marginTop: 20, padding: '14px 20px', borderRadius: 12,
                background: '#f8fafc', border: '1px solid #e2e8f0',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
                fontSize: 12.5, color: '#475569',
            }}>
                <span><strong style={{ color: '#0f172a' }}>Included in TalentIQ:</strong> Unlimited job descriptions · Explainable skill checklists · Recruiter AI Copilot</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#059669', fontWeight: 600 }}>
                    <ShieldCheck size={14} /> Email OTP secured
                </span>
            </div>
        </section>
    )
}

/* ── Part 13: Two-Column FAQ Section ── */
export function FaqSection({ onOpenAuth }) {
    const [openIdx, setOpenIdx] = useState(0)

    const faqs = [
        {
            q: 'Do I need an ATS to use this?',
            a: 'No. You can create job roles, upload PDF resumes, screen applicants, and manage ranked shortlists directly inside TalentIQ.',
        },
        {
            q: 'How long does setup take?',
            a: 'Just a couple of minutes. Create your recruiter account, verify with OTP, paste your first job description, and upload resumes to begin.',
        },
        {
            q: 'Is the interview on video?',
            a: 'TalentIQ focuses on AI-powered resume screening, evidence-backed match rankings, interview question generation, and interview scheduling workflows.',
        },
        {
            q: 'Who decides who gets hired?',
            a: 'Your hiring team always makes the final decision. Every score includes matched skills, missing gaps, and resume evidence so people stay in control.',
        },
        {
            q: "What's included when starting free?",
            a: 'You can explore the complete TalentIQ workspace including job management, bulk resume screening, ranked shortlists, recruiter Q&A, and pipeline analytics with no credit card required.',
        },
        {
            q: 'Can I use TalentIQ for technical and non-technical roles?',
            a: 'Yes. Paste any role description and required skill set — TalentIQ evaluates applicants against your exact criteria across engineering, operations, staffing, and frontline hiring.',
        },
        {
            q: 'How does it keep the first round fair?',
            a: 'Every applicant for a given role is evaluated against the exact same job criteria and structured skill checklist rather than ad-hoc manual skimming.',
        },
    ]

    return (
        <section id="faq" style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 36px', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 40, alignItems: 'start' }}>
                <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={VIEWPORT_ONCE}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#2563eb', letterSpacing: '0.07em', marginBottom: 10 }}>
                        QUESTIONS
                    </div>
                    <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 38px)', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.03em', lineHeight: 1.08, marginBottom: 14 }}>
                        Before you<br />start.
                    </h2>
                    <button
                        type="button"
                        onClick={() => onOpenAuth('signup')}
                        style={{
                            background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                            fontSize: 13.5, fontWeight: 600, color: '#2563eb',
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                        }}
                    >
                        Start Free <ArrowRight size={14} />
                    </button>
                </motion.div>

                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {faqs.map((item, idx) => {
                        const isOpen = openIdx === idx
                        return (
                            <div key={item.q} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                                    style={{
                                        width: '100%', padding: '18px 4px', border: 'none', background: 'transparent',
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
                                        cursor: 'pointer', textAlign: 'left',
                                    }}
                                >
                                    <span style={{ fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{item.q}</span>
                                    <motion.span
                                        animate={{ rotate: isOpen ? 45 : 0 }}
                                        transition={{ duration: 0.2, ease: EASE_OUT }}
                                        style={{ color: '#2563eb', flexShrink: 0, display: 'inline-flex' }}
                                    >
                                        <Plus size={18} />
                                    </motion.span>
                                </button>
                                <AnimatePresence initial={false}>
                                    {isOpen && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.24, ease: EASE_OUT }}
                                            style={{ overflow: 'hidden' }}
                                        >
                                            <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.65, padding: '0 4px 18px' }}>
                                                {item.a}
                                            </p>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}

/* ── Part 11 & 12: Full-Width Electric Blue CTA + Premium Rounded Black Footer ── */
export function BlueCtaFooter({ onOpenAuth }) {
    const footerLinks = [
        { label: 'Product', href: '#product' },
        { label: 'How It Works', href: '#how-it-works' },
        { label: 'Industries', href: '#industries' },
        { label: 'Pricing', href: '#pricing' },
        { label: 'FAQ', href: '#faq' },
    ]

    return (
        <div style={{ background: '#2563eb' }}>
            <section style={{ color: '#ffffff', padding: '80px 24px', textAlign: 'center' }}>
                <motion.div
                    variants={fadeUp}
                    initial="hidden"
                    whileInView="visible"
                    viewport={VIEWPORT_ONCE}
                    style={{ maxWidth: 700, margin: '0 auto' }}
                >
                    <h2 style={{ fontSize: 'clamp(30px, 4.2vw, 46px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.08, marginBottom: 14 }}>
                        Start with the resumes you already have.
                    </h2>
                    <p style={{ fontSize: 15.5, color: 'rgba(255,255,255,0.88)', marginBottom: 30, lineHeight: 1.55 }}>
                        Describe the role, add your resumes and see them ranked. No credit card, no sales call first.
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onOpenAuth('signup')}
                            style={{
                                background: '#ffffff', color: '#2563eb', border: 'none', cursor: 'pointer',
                                fontSize: 14.5, fontWeight: 700, padding: '13px 28px', borderRadius: 999,
                            }}
                        >
                            Start Free
                        </motion.button>
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onOpenAuth('login')}
                            style={{
                                background: 'rgba(255,255,255,0.14)', color: '#ffffff',
                                border: '1px solid rgba(255,255,255,0.38)', cursor: 'pointer',
                                fontSize: 14.5, fontWeight: 600, padding: '13px 28px', borderRadius: 999,
                            }}
                        >
                            Sign In
                        </motion.button>
                    </div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.82)', display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <span>AI-Powered Screening</span>
                        <span>·</span>
                        <span>No Credit Card Required</span>
                        <span>·</span>
                        <span>Get Started in Minutes</span>
                    </div>
                </motion.div>
            </section>

            {/* Black footer with rounded top corners matching reference */}
            <footer style={{
                background: '#050505', color: '#94a3b8',
                padding: '48px 24px 36px',
                borderTopLeftRadius: 24, borderTopRightRadius: 24,
            }}>
                <div style={{
                    maxWidth: 1180, margin: '0 auto',
                    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 28,
                    paddingBottom: 28, borderBottom: '1px solid rgba(255,255,255,0.08)',
                }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                            <div style={{
                                width: 24, height: 24, borderRadius: 6, background: '#2563eb',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Zap size={13} color="#fff" fill="#fff" />
                            </div>
                            <span style={{ fontWeight: 700, fontSize: 15, color: '#ffffff' }}>TalentIQ</span>
                        </div>
                        <p style={{ fontSize: 13, maxWidth: 380, lineHeight: 1.55, color: '#94a3b8' }}>
                            The first round of hiring should be fast and fair, not a tax on your best people.
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 13, flexWrap: 'wrap' }}>
                        {footerLinks.map(l => (
                            <a
                                key={l.label}
                                href={l.href}
                                style={{ color: '#94a3b8', textDecoration: 'none', transition: 'color 150ms ease' }}
                                onMouseEnter={e => { e.currentTarget.style.color = '#ffffff' }}
                                onMouseLeave={e => { e.currentTarget.style.color = '#94a3b8' }}
                            >
                                {l.label}
                            </a>
                        ))}
                        <a
                            href="https://github.com/Priyanshujaiswal1024/AI-Screening-Distributed-System"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#cbd5e1', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                            <Github size={14} /> GitHub
                        </a>
                    </div>
                </div>
                <div style={{
                    maxWidth: 1180, margin: '20px auto 0',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
                    fontSize: 12, color: '#64748b',
                }}>
                    <span>© {new Date().getFullYear()} TalentIQ. All rights reserved.</span>
                    <span>Cobalt &amp; Slate Design System</span>
                </div>
            </footer>
        </div>
    )
}
