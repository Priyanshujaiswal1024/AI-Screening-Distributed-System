import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { useForm } from 'react-hook-form'
import {
    Zap, Mail, Lock, User, Building2,
    ArrowRight, ArrowLeft, RefreshCw, KeyRound, Eye, EyeOff,
    AlertCircle, X, Github, Check, Menu, Sparkles, Users, CheckCircle2,
} from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { authApi } from '../api/authApi'
import { useAuthStore } from '../../../shared/store/authStore'
import HeroDashboardDemo from '../components/HeroDashboardDemo'
import {
    StackTrustStrip,
    ProblemSection,
    HowItWorksSection,
    VolumeSection,
    IntegrationsSection,
    CinematicBlackSection,
    PricingSection,
    FaqSection,
    BlueCtaFooter,
} from '../components/LandingSections'
import { EASE_OUT } from '../components/motionVariants'

/* ── Styled input with icon ── */
function IconInput({ icon: Icon, type = 'text', placeholder, register, error, autoFocus, showToggle }) {
    const [show, setShow] = useState(false)
    const inputType = showToggle ? (show ? 'text' : 'password') : type
    return (
        <div style={{ position: 'relative' }}>
            <Icon size={15} style={{
                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                color: '#64748b', pointerEvents: 'none', zIndex: 1,
            }} />
            <input
                {...register}
                type={inputType}
                placeholder={placeholder}
                autoFocus={autoFocus}
                style={{
                    width: '100%', height: 42, paddingLeft: 38, paddingRight: showToggle ? 40 : 12,
                    borderRadius: 9, border: '1px solid #cbd5e1', background: '#ffffff',
                    color: '#0f172a', fontSize: 13.5, outline: 'none',
                }}
            />
            {showToggle && (
                <button
                    type="button"
                    onClick={() => setShow(v => !v)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    style={{
                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 2,
                        display: 'flex', alignItems: 'center',
                    }}
                >
                    {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
            )}
            {error && <p style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>{error.message}</p>}
        </div>
    )
}

export default function AuthPage() {
    const [authOpen, setAuthOpen]         = useState(false)
    const [step, setStep]                 = useState('login')
    const [signupStage, setSignupStage]   = useState(1)
    const [pendingEmail, setPending]      = useState('')
    const [showBanner, setShowBanner]     = useState(true)
    const [mobileMenuOpen, setMobileMenu] = useState(false)
    const [scrolled, setScrolled]         = useState(false)

    const { login } = useAuthStore()
    const navigate  = useNavigate()
    const { register, handleSubmit, formState: { errors }, reset, watch } = useForm()
    const watchedEmail = watch('email', '')

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 12)
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    const openAuthModal = (initialStep = 'login') => {
        setStep(initialStep)
        setSignupStage(1)
        reset()
        setMobileMenu(false)
        setAuthOpen(true)
    }

    /* ── Mutations (wired strictly to existing authApi) ── */
    const loginMut = useMutation({
        mutationFn: authApi.login,
        onSuccess: (res, vars) => {
            login({
                accessToken: res.data.accessToken,
                userId:      res.data.userId,
                recruiterId: res.data.userId,
                role:        res.data.role,
                email:       vars.email,
            })
            toast.success('Welcome back')
            navigate('/dashboard')
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Invalid credentials')
        },
    })

    const signupMut = useMutation({
        mutationFn: authApi.sendSignupOtp,
        onSuccess: (_, vars) => {
            setPending(vars.email)
            setStep('verify')
            toast.success(`Verification code sent to ${vars.email}`)
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Signup failed')
        },
    })

    const verifyMut = useMutation({
        mutationFn: authApi.verifyOtp,
        onSuccess: (res) => {
            login({
                accessToken: res.data.accessToken,
                userId:      res.data.userId,
                recruiterId: res.data.userId,
                role:        res.data.role,
                email:       pendingEmail,
            })
            toast.success('Account verified')
            navigate('/dashboard')
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Invalid or expired code')
        },
    })

    const resendMut = useMutation({
        mutationFn: () => authApi.resendOtp(pendingEmail),
        onSuccess: () => toast.success(`New code sent to ${pendingEmail}`),
        onError: (err) => toast.error(err.response?.data?.message || 'Could not resend code'),
    })

    const forgotMut = useMutation({
        mutationFn: authApi.forgotPassword,
        onSuccess: (_, emailStr) => {
            setPending(emailStr)
            setStep('reset')
            toast.success('Reset code sent to your email')
        },
        onError: (err) => toast.error(err.response?.data?.message || 'Could not send reset code'),
    })

    const resetMut = useMutation({
        mutationFn: authApi.resetPassword,
        onSuccess: () => {
            setStep('login')
            reset()
            toast.success('Password reset — please sign in')
        },
        onError: (err) => toast.error(err.response?.data?.message || 'Reset failed'),
    })

    const isLoading = loginMut.isPending || signupMut.isPending || verifyMut.isPending || forgotMut.isPending || resetMut.isPending

    const onSubmit = (data) => {
        if (step === 'login')  loginMut.mutate(data)
        if (step === 'signup') {
            if (signupStage === 1) {
                // validate email is present before advancing
                if (!data.email) return
                setSignupStage(2)
                return
            }
            // At stage 2, merge locked email (watchedEmail) with stage 2 fields
            signupMut.mutate({ ...data, email: watchedEmail || data.email })
        }
        if (step === 'verify') verifyMut.mutate({ email: pendingEmail, otp: data.otp })
        if (step === 'forgot') forgotMut.mutate(data.email)
        if (step === 'reset')  resetMut.mutate({ email: pendingEmail, otp: data.otp, newPassword: data.newPassword })
    }

    const stepMeta = {
        login: {
            title: 'Welcome back to TalentIQ',
            sub:   'Sign in to manage your jobs, candidates and recruitment pipeline.',
        },
        signup: {
            title: 'Start hiring smarter with TalentIQ',
            sub:   'Create your free account and screen resumes with AI-powered candidate intelligence.',
        },
        verify: {
            title: 'Verify your work email',
            sub:   `Enter the 6-digit verification code sent to ${pendingEmail}`,
        },
        forgot: {
            title: 'Reset your password',
            sub:   'Enter your account email to receive a verification code.',
        },
        reset: {
            title: 'Create a new password',
            sub:   `Enter the OTP sent to ${pendingEmail} and choose a new password.`,
        },
    }

    const navLinks = [
        { label: 'Product',      href: '#product' },
        { label: 'Features',     href: '#features' },
        { label: 'How It Works', href: '#how-it-works' },
        { label: 'Industries',   href: '#industries' },
        { label: 'Pricing',      href: '#pricing' },
    ]

    /* ── Dedicated Registration / Sign-In Experience (#F5F7FB Spacious 2-Column Split Layout) ── */
    if (authOpen) {
        const rightTitle = {
            login:  'Sign in to your account',
            signup: 'Create your account',
            verify: 'Verify your work email',
            forgot: 'Forgot password',
            reset:  'Create new password',
        }[step]

        return (
            <MotionConfig reducedMotion="user">
                <div
                    className="min-h-screen flex flex-col"
                    style={{
                        background: '#f5f7fb',
                        color: '#0f172a',
                        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                        padding: '20px 24px',
                    }}
                >
                    {/* Top back bar */}
                    <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 }}>
                        <button
                            type="button"
                            onClick={() => setAuthOpen(false)}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: 6,
                                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 999,
                                padding: '7px 16px', fontSize: 13, fontWeight: 500, color: '#334155',
                                cursor: 'pointer', boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
                            }}
                        >
                            <ArrowLeft size={14} /> Back to TalentIQ
                        </button>
                        <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 500 }}>
                            No credit card required
                        </div>
                    </div>

                    {/* Open Airy 2-Column Desktop / Stacked-Order Mobile View */}
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
                        <div
                            className="w-full max-w-[1140px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_460px] gap-x-20 gap-y-10 items-center"
                        >
                            {/* Block A: Brand Logo, Headline & Subtitle (Top on mobile, Top-Left on desktop) */}
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.35, ease: EASE_OUT }}
                                className="lg:col-start-1 lg:row-start-1 lg:self-end text-center lg:text-left"
                            >
                                <div className="inline-flex lg:flex items-center justify-center lg:justify-start gap-2.5 mb-6">
                                    <div style={{
                                        width: 44, height: 44, borderRadius: 13, background: '#2563eb',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)',
                                    }}>
                                        <Zap size={22} color="#fff" fill="#fff" />
                                    </div>
                                    <span style={{ fontWeight: 800, fontSize: 20, color: '#0f172a', letterSpacing: '-0.02em' }}>TalentIQ</span>
                                </div>

                                <h1 style={{
                                    fontSize: 'clamp(32px, 4vw, 46px)', fontWeight: 800, color: '#2563eb',
                                    letterSpacing: '-0.03em', lineHeight: 1.08, marginBottom: 16,
                                }}>
                                    {step === 'login' ? 'Welcome back to TalentIQ' : 'Your AI hiring assistant'}
                                </h1>

                                <p className="mx-auto lg:mx-0" style={{ fontSize: 16, color: '#475569', lineHeight: 1.65, maxWidth: 440 }}>
                                    {step === 'login'
                                        ? 'Sign in to manage your jobs, candidates and recruitment pipeline.'
                                        : 'Screen candidates automatically against your role criteria. Get detailed match reports and ranked shortlists in seconds, not days.'
                                    }
                                </p>
                            </motion.div>

                            {/* Block B: Crisp Spacious White Card (Middle on mobile, Full Right Column on desktop) */}
                            <motion.div
                                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.3, ease: EASE_OUT }}
                                className="lg:col-start-2 lg:row-start-1 lg:row-span-2 w-full max-w-[460px] mx-auto lg:mx-0 lg:justify-self-end"
                                style={{
                                    background: '#ffffff',
                                    borderRadius: 20,
                                    border: '1px solid #e2e8f0',
                                    boxShadow: '0 24px 64px rgba(15, 23, 42, 0.09)',
                                    padding: '44px 40px',
                                }}
                            >
                                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: step === 'verify' || step === 'forgot' || step === 'reset' ? 8 : (step === 'signup' && signupStage === 2 ? 6 : 22) }}>
                                    {step === 'signup' && signupStage === 2 ? 'Almost there!' : rightTitle}
                                </h2>
                                {step === 'signup' && signupStage === 2 && (
                                    <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 20 }}>
                                        Fill in your details to complete account setup.
                                    </p>
                                )}
                                {(step === 'verify' || step === 'forgot' || step === 'reset') && (
                                    <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 20 }}>
                                        {stepMeta[step].sub}
                                    </p>
                                )}

                                <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                    {step === 'login' && <>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Work email</label>
                                            <IconInput icon={Mail} type="email" placeholder="you@yourcompany.com" autoFocus
                                                register={register('email', { required: 'Email is required' })}
                                                error={errors.email} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Password</label>
                                            <IconInput icon={Lock} type="password" placeholder="••••••••" showToggle
                                                register={register('password', { required: 'Password is required' })}
                                                error={errors.password} />
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                            <button type="button" onClick={() => { setStep('forgot'); reset() }}
                                                style={{ fontSize: 12, color: '#2563eb', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                                                Forgot password?
                                            </button>
                                        </div>
                                    </>}

                                    {step === 'signup' && (
                                        <>
                                            {signupStage === 1 && (
                                                <div>
                                                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Work email</label>
                                                    <IconInput icon={Mail} type="email" placeholder="you@yourcompany.com" autoFocus
                                                        register={register('email', { required: 'Email is required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' } })}
                                                        error={errors.email} />
                                                </div>
                                            )}
                                            {signupStage === 2 && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ duration: 0.28, ease: EASE_OUT }}
                                                    style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                                                >
                                                    {/* Locked email chip */}
                                                    <div style={{
                                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                        background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 9,
                                                        padding: '9px 12px', gap: 8,
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                            <Mail size={14} color="#2563eb" />
                                                            <span style={{ fontSize: 13.5, color: '#0f172a', fontWeight: 500 }}>{watchedEmail}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => { setSignupStage(1); }}
                                                            style={{ fontSize: 11.5, color: '#2563eb', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
                                                        >
                                                            Change
                                                        </button>
                                                    </div>
                                                    <div>
                                                        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Full name</label>
                                                        <IconInput icon={User} placeholder="Priyanshu Jaiswal" autoFocus
                                                            register={register('fullName', { required: 'Full name is required' })}
                                                            error={errors.fullName} />
                                                    </div>
                                                    <div>
                                                        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Company name</label>
                                                        <IconInput icon={Building2} placeholder="Acme Corp"
                                                            register={register('companyName', { required: 'Company is required' })}
                                                            error={errors.companyName} />
                                                    </div>
                                                    <div>
                                                        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Password</label>
                                                        <IconInput icon={Lock} type="password" placeholder="Min 8 characters" showToggle
                                                            register={register('password', {
                                                                required: 'Password is required',
                                                                minLength: { value: 8, message: 'Minimum 8 characters' },
                                                            })}
                                                            error={errors.password} />
                                                    </div>
                                                </motion.div>
                                            )}
                                        </>
                                    )}

                                    {step === 'verify' && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Verification code</label>
                                            <input
                                                {...register('otp', { required: 'Enter the 6-digit code' })}
                                                maxLength={6} autoFocus placeholder="000000"
                                                style={{
                                                    width: '100%', height: 46, textAlign: 'center', letterSpacing: '0.35em',
                                                    fontSize: 18, fontWeight: 700, borderRadius: 9,
                                                    border: '1px solid #cbd5e1', outline: 'none', color: '#0f172a',
                                                }}
                                            />
                                            {errors.otp && <p style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>{errors.otp.message}</p>}
                                            <div style={{ textAlign: 'right', marginTop: 8 }}>
                                                <button
                                                    type="button"
                                                    disabled={resendMut.isPending}
                                                    onClick={() => resendMut.mutate()}
                                                    style={{ fontSize: 12, fontWeight: 600, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer' }}
                                                >
                                                    {resendMut.isPending ? 'Sending...' : 'Resend code'}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {step === 'forgot' && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>Account email</label>
                                            <IconInput icon={Mail} type="email" placeholder="you@yourcompany.com" autoFocus
                                                register={register('email', { required: 'Email is required' })}
                                                error={errors.email} />
                                        </div>
                                    )}

                                    {step === 'reset' && <>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>OTP code</label>
                                            <IconInput icon={KeyRound} placeholder="6-digit OTP" autoFocus
                                                register={register('otp', { required: 'OTP is required' })}
                                                error={errors.otp} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#0f172a', marginBottom: 7 }}>New password</label>
                                            <IconInput icon={Lock} type="password" placeholder="Min 8 characters" showToggle
                                                register={register('newPassword', {
                                                    required: 'Required',
                                                    minLength: { value: 8, message: 'Min 8 characters' },
                                                })}
                                                error={errors.newPassword} />
                                        </div>
                                    </>}

                                    <button
                                        type="submit"
                                        disabled={isLoading || (step === 'signup' && signupStage === 1 && !watchedEmail)}
                                        style={{
                                            width: '100%', height: 44, marginTop: 4,
                                            background: (step === 'signup' && signupStage === 1 && !watchedEmail) ? '#93c5fd' : isLoading ? '#93c5fd' : '#2563eb',
                                            color: '#ffffff', border: 'none', borderRadius: 8,
                                            fontSize: 13.5, fontWeight: 600, cursor: (isLoading || (step === 'signup' && signupStage === 1 && !watchedEmail)) ? 'not-allowed' : 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                                            transition: 'background 150ms ease, transform 100ms ease',
                                            letterSpacing: '0.01em',
                                        }}
                                    >
                                        {isLoading
                                            ? <RefreshCw size={16} className="animate-spin" />
                                            : <>
                                                {step === 'login'  && <><span>Sign in</span><ArrowRight size={15} /></>}
                                                {step === 'signup' && signupStage === 1 && <><span>Continue with email</span><ArrowRight size={15} /></>}
                                                {step === 'signup' && signupStage === 2 && <><span>Create account</span><ArrowRight size={15} /></>}
                                                {step === 'verify' && 'Verify & open workspace'}
                                                {step === 'forgot' && 'Send reset code'}
                                                {step === 'reset'  && 'Reset password'}
                                            </>
                                        }
                                    </button>
                                </form>

                                <div style={{ textAlign: 'center', marginTop: 22, fontSize: 13, color: '#64748b' }}>
                                    {step === 'login' && (
                                        <span>New to TalentIQ?{' '}
                                            <button type="button" onClick={() => { setStep('signup'); setSignupStage(1); reset() }}
                                                style={{ color: '#2563eb', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                                                Create account
                                            </button>
                                        </span>
                                    )}
                                    {(step === 'signup' || step === 'verify') && (
                                        <span>Already have an account?{' '}
                                            <button type="button" onClick={() => { setStep('login'); setSignupStage(1); reset() }}
                                                style={{ color: '#2563eb', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                                                Sign in
                                            </button>
                                        </span>
                                    )}
                                    {(step === 'forgot' || step === 'reset') && (
                                        <button type="button" onClick={() => { setStep('login'); setSignupStage(1); reset() }}
                                            style={{ color: '#2563eb', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                                            Back to sign in
                                        </button>
                                    )}
                                </div>

                                <div style={{ marginTop: 14, textAlign: 'center', fontSize: 11.5, color: '#94a3b8' }}>
                                    No credit card required · Email OTP verified
                                </div>
                            </motion.div>

                            {/* Block C: What's Included List (Bottom on mobile below card, Bottom-Left on desktop) */}
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.35, delay: 0.06, ease: EASE_OUT }}
                                className="lg:col-start-1 lg:row-start-2 lg:self-start max-w-[460px] mx-auto lg:mx-0 w-full"
                            >
                                {step === 'login' ? (
                                    /* Login: show trust indicators */
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', letterSpacing: '0.07em', marginBottom: 4 }}>
                                            TRUSTED BY RECRUITERS AT
                                        </div>
                                        {[
                                            { name: 'Resume screening', stat: '10× faster than manual review' },
                                            { name: 'Candidate ranking', stat: 'AI-powered match scoring' },
                                            { name: 'Pipeline management', stat: 'All roles in one workspace' },
                                        ].map(item => (
                                            <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#2563eb', flexShrink: 0 }} />
                                                <div>
                                                    <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>{item.name}</span>
                                                    <span style={{ fontSize: 13, color: '#64748b' }}> — {item.stat}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    /* Signup: show what's included */
                                    <>
                                        <div style={{
                                            display: 'inline-flex', alignItems: 'center', gap: 6,
                                            fontSize: 11, fontWeight: 700, color: '#2563eb',
                                            letterSpacing: '0.07em', marginBottom: 16,
                                        }}>
                                            <Sparkles size={13} /> WHAT&apos;S INCLUDED
                                        </div>

                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                                            {[
                                                {
                                                    icon: Sparkles,
                                                    title: 'Instant AI resume screening',
                                                    desc:  'Score every applicant against your role criteria the moment resumes are uploaded.',
                                                },
                                                {
                                                    icon: Users,
                                                    title: 'Ranked candidate shortlists',
                                                    desc:  'Review matched skills, missing gaps, and AI Q&A evidence side by side.',
                                                },
                                                {
                                                    icon: CheckCircle2,
                                                    title: 'Fast recruiter setup',
                                                    desc:  'No credit card needed. Set up your first job description in minutes.',
                                                },
                                            ].map(item => (
                                                <div key={item.title} style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                                                    <div style={{
                                                        width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                                                        background: '#e9effc', border: '1px solid #dbeafe', color: '#2563eb',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    }}>
                                                        <item.icon size={17} strokeWidth={2} />
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a', marginBottom: 3 }}>{item.title}</div>
                                                        <div style={{ fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>{item.desc}</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </motion.div>
                        </div>
                    </div>
                </div>
            </MotionConfig>
        )
    }

    return (
        <MotionConfig reducedMotion="user">
            <div style={{ minHeight: '100vh', background: '#ffffff', color: '#0f172a', fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif', scrollBehavior: 'smooth' }}>

                {/* ── Sticky Navigation Header ── */}
                <header style={{
                    position: 'sticky', top: 0, zIndex: 50,
                    background: scrolled ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.85)',
                    backdropFilter: 'blur(12px)',
                    borderBottom: scrolled ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                    transition: 'background 200ms ease, border-color 200ms ease',
                }}>
                    <div style={{
                        maxWidth: 1320, margin: '0 auto', padding: '16px 36px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
                    }}>
                        {/* Brand */}
                        <a href="#top" style={{ display: 'flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
                            <div style={{
                                width: 30, height: 30, borderRadius: 8, background: '#2563eb',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Zap size={16} color="#fff" fill="#fff" />
                            </div>
                            <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: '-0.025em', color: '#0f172a' }}>
                                TalentIQ
                            </span>
                        </a>

                        {/* Desktop Nav + CTAs */}
                        <nav className="hidden md:flex" style={{ alignItems: 'center', gap: 24 }}>
                            {navLinks.map(l => (
                                <a
                                    key={l.label}
                                    href={l.href}
                                    style={{ fontSize: 13.5, fontWeight: 500, color: '#475569', textDecoration: 'none' }}
                                >
                                    {l.label}
                                </a>
                            ))}
                        </nav>

                        <div className="hidden md:flex" style={{ alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 11.5, color: '#64748b', marginRight: 4 }}>No credit card required.</span>
                            <button
                                type="button"
                                onClick={() => openAuthModal('login')}
                                style={{
                                    background: '#ffffff', border: '1px solid #cbd5e1', cursor: 'pointer',
                                    fontSize: 13, fontWeight: 600, color: '#0f172a', padding: '8px 16px', borderRadius: 999,
                                }}
                            >
                                Sign In
                            </button>
                            <button
                                type="button"
                                onClick={() => openAuthModal('signup')}
                                style={{
                                    background: '#2563eb', color: '#ffffff', border: 'none', cursor: 'pointer',
                                    fontSize: 13, fontWeight: 600, padding: '8px 18px', borderRadius: 999,
                                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.22)',
                                }}
                            >
                                Start Free
                            </button>
                        </div>

                        {/* Mobile Hamburger */}
                        <button
                            type="button"
                            className="md:hidden"
                            onClick={() => setMobileMenu(v => !v)}
                            aria-label="Toggle navigation menu"
                            style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: 8, padding: 7, color: '#0f172a', cursor: 'pointer' }}
                        >
                            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>

                    {/* Mobile Menu Drawer */}
                    <AnimatePresence>
                        {mobileMenuOpen && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="md:hidden"
                                style={{ overflow: 'hidden', borderTop: '1px solid #e2e8f0', background: '#ffffff', padding: '12px 24px 18px' }}
                            >
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
                                    {navLinks.map(l => (
                                        <a
                                            key={l.label}
                                            href={l.href}
                                            onClick={() => setMobileMenu(false)}
                                            style={{ fontSize: 14, fontWeight: 500, color: '#334155', textDecoration: 'none' }}
                                        >
                                            {l.label}
                                        </a>
                                    ))}
                                </div>
                                <div style={{ display: 'flex', gap: 10 }}>
                                    <button
                                        type="button"
                                        onClick={() => openAuthModal('login')}
                                        style={{
                                            flex: 1, background: '#ffffff', border: '1px solid #cbd5e1',
                                            color: '#0f172a', fontWeight: 600, fontSize: 13, padding: '10px 14px', borderRadius: 999,
                                        }}
                                    >
                                        Sign In
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openAuthModal('signup')}
                                        style={{
                                            flex: 1, background: '#2563eb', border: 'none',
                                            color: '#ffffff', fontWeight: 600, fontSize: 13, padding: '10px 14px', borderRadius: 999,
                                        }}
                                    >
                                        Start Free
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </header>

                {/* ── Hey Recruiter AWS Notice Bar (cleanly dismissible inside flow) ── */}
                <AnimatePresence>
                    {showBanner && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0 }}
                            style={{ maxWidth: 960, margin: '18px auto 0', padding: '0 24px' }}
                        >
                            <div style={{
                                background: 'rgba(234, 179, 8, 0.1)',
                                border: '1px solid rgba(234, 179, 8, 0.35)',
                                borderRadius: 12,
                                padding: '11px 16px',
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 240 }}>
                                    <AlertCircle size={17} color="#b45309" style={{ flexShrink: 0 }} />
                                    <div style={{ fontSize: 12.5, color: '#451a03', lineHeight: 1.45 }}>
                                        <strong style={{ color: '#92400e' }}>Hey Recruiter,</strong>{' '}
                                        to optimize cloud costs on AWS EKS for this live demo, backend microservices may be sleeping or services may be stopped. If sign-in is paused, inspect the source code on GitHub.
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <a
                                        href="https://github.com/Priyanshujaiswal1024/AI-Screening-Distributed-System"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                            display: 'inline-flex', alignItems: 'center', gap: 6,
                                            fontSize: 12, fontWeight: 600, color: '#0f172a',
                                            background: '#eab308', padding: '6px 12px', borderRadius: 8,
                                            textDecoration: 'none',
                                        }}
                                    >
                                        <Github size={14} /> View Source Code
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setShowBanner(false)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#92400e', padding: 4 }}
                                        title="Dismiss"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* ── Hero Section ── */}
                <section id="top" style={{ maxWidth: 1280, margin: '0 auto', padding: '68px 36px 60px', textAlign: 'center' }}>
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: EASE_OUT }}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: 7,
                            fontSize: 12, fontWeight: 600, color: '#2563eb',
                            background: '#eff6ff', border: '1px solid #bfdbfe',
                            padding: '5px 13px', borderRadius: 999, marginBottom: 22,
                        }}
                    >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2563eb' }} />
                        AI recruiting software for your next hire
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: 0.05, ease: EASE_OUT }}
                        style={{
                            fontSize: 'clamp(38px, 5.2vw, 64px)', fontWeight: 800, color: '#0f172a',
                            letterSpacing: '-0.035em', lineHeight: 1.06, maxWidth: 820, margin: '0 auto 20px',
                        }}
                    >
                        AI-powered resume screening.<br />
                        <span style={{ color: '#2563eb' }}>Get back a ranked shortlist.</span>
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: 0.1, ease: EASE_OUT }}
                        style={{
                            fontSize: 17.5, color: '#475569', lineHeight: 1.6,
                            maxWidth: 650, margin: '0 auto 30px',
                        }}
                    >
                        Paste the job and upload your resumes. TalentIQ screens every applicant against your criteria, identifies the strongest candidates and shows the evidence behind every score.
                    </motion.p>

                    {/* Primary Hero CTAs */}
                    <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: 0.15, ease: EASE_OUT }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}
                    >
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => openAuthModal('signup')}
                            style={{
                                background: '#2563eb', color: '#ffffff', border: 'none', cursor: 'pointer',
                                fontSize: 15, fontWeight: 600, padding: '13px 28px', borderRadius: 999,
                                display: 'inline-flex', alignItems: 'center', gap: 8,
                                boxShadow: '0 8px 24px rgba(37, 99, 235, 0.24)',
                            }}
                        >
                            Start Free <ArrowRight size={16} />
                        </motion.button>
                        <a
                            href="#how-it-works"
                            style={{
                                background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', cursor: 'pointer',
                                fontSize: 15, fontWeight: 600, padding: '13px 26px', borderRadius: 999,
                                textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
                            }}
                        >
                            Explore TalentIQ
                        </a>
                    </motion.div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, fontSize: 12.5, color: '#64748b', marginBottom: 44, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Check size={13} color="#2563eb" /> AI-Powered Screening</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Check size={13} color="#2563eb" /> Instant Candidate Ranking</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Check size={13} color="#2563eb" /> Evidence-Backed Scores</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Check size={13} color="#2563eb" /> No Credit Card Required</span>
                    </div>

                    {/* Animated Product Dashboard Demo */}
                    <HeroDashboardDemo onOpenAuth={openAuthModal} />
                </section>

                {/* ── Complete Reference-Aligned Sections ── */}
                <StackTrustStrip />
                <ProblemSection onOpenAuth={openAuthModal} />
                <HowItWorksSection />
                <VolumeSection onOpenAuth={openAuthModal} />
                <IntegrationsSection onOpenAuth={openAuthModal} />
                <CinematicBlackSection onOpenAuth={openAuthModal} />
                <PricingSection onOpenAuth={openAuthModal} />
                <FaqSection onOpenAuth={openAuthModal} />
                <BlueCtaFooter onOpenAuth={openAuthModal} />
            </div>
        </MotionConfig>
    )
}
