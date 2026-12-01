import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
    LayoutDashboard, Briefcase, FileText, BarChart3,
    MessageSquare, Settings, LogOut, Sun, Moon,
    ChevronLeft, ChevronRight, Zap, TrendingUp, Menu, X, Calendar, Users
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useThemeStore } from '../../store/themeStore'
import { cn } from '../../utils/cn'

const NAV = [
    { to: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/jobs',       icon: Briefcase,       label: 'Jobs' },
    { to: '/candidates', icon: Users,           label: 'Candidates' },
    { to: '/resumes',    icon: FileText,        label: 'Resumes' },
    { to: '/ranking',    icon: TrendingUp,      label: 'Rankings' },
    { to: '/interviews', icon: Calendar,        label: 'Interviews' },
    { to: '/chat',       icon: MessageSquare,   label: 'Recruiter Chat' },
    { to: '/analytics',  icon: BarChart3,       label: 'Analytics' },
    { to: '/settings',   icon: Settings,        label: 'Settings' },
]

function UserAvatar({ email, size = 32 }) {
    const initials = email ? email.slice(0, 2).toUpperCase() : '?'
    return (
        <div style={{
            width: size, height: size, borderRadius: 8,
            background: 'var(--brand-soft)',
            border: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, fontSize: 12, fontWeight: 600, color: 'var(--brand)',
        }}>
            {initials}
        </div>
    )
}

function Sidebar({ collapsed, setCollapsed }) {
    const { logout, email } = useAuthStore()
    const { isDark, toggle } = useThemeStore()
    const navigate = useNavigate()

    return (
        <aside style={{
            width: collapsed ? 64 : 240,
            minHeight: '100vh',
            background: 'var(--bg-primary)',
            borderRight: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            transition: 'width 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            height: '100vh',
            overflow: 'hidden',
        }}>

            {/* Logo area */}
            <div style={{
                height: 60,
                padding: collapsed ? '0 12px' : '0 16px',
                borderBottom: '1px solid var(--border)',
                display: 'flex', alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'space-between',
                gap: 8,
            }}>
                {!collapsed ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, overflow: 'hidden' }}>
                        <div style={{
                            width: 30, height: 30, borderRadius: 9,
                            background: 'var(--brand)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: '0 2px 8px rgba(37,99,235,0.3)',
                        }}>
                            <Zap size={16} strokeWidth={2} color="#ffffff" fill="#ffffff" />
                        </div>
                        <span style={{ fontWeight: 800, fontSize: 16, letterSpacing: '-0.025em', color: 'var(--text-primary)', lineHeight: 1 }}>
                            TalentIQ
                        </span>
                    </div>
                ) : (
                    <div style={{
                        width: 30, height: 30, borderRadius: 9,
                        background: 'var(--brand)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 2px 8px rgba(37,99,235,0.3)',
                    }}>
                        <Zap size={16} strokeWidth={2} color="#ffffff" fill="#ffffff" />
                    </div>
                )}
                {!collapsed && (
                    <button
                        onClick={() => setCollapsed(!collapsed)}
                        className="btn-ghost"
                        style={{ padding: 6, flexShrink: 0 }}
                        title="Collapse sidebar"
                    >
                        <ChevronLeft size={16} strokeWidth={1.5} />
                    </button>
                )}
            </div>

            {collapsed && (
                <div style={{ padding: '8px 12px 0', display: 'flex', justifyContent: 'center' }}>
                    <button
                        onClick={() => setCollapsed(false)}
                        className="btn-ghost"
                        style={{ padding: 6 }}
                        title="Expand sidebar"
                    >
                        <ChevronRight size={16} strokeWidth={1.5} />
                    </button>
                </div>
            )}

            {/* Nav label */}
            {!collapsed && (
                <div style={{ padding: '16px 16px 4px', fontSize: 10, fontWeight: 700, color: 'var(--text-faint)', letterSpacing: '0.08em' }}>
                    NAVIGATION
                </div>
            )}

            {/* Nav */}
            <nav style={{ flex: 1, padding: collapsed ? '12px 8px' : '4px 8px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {NAV.map(({ to, icon: Icon, label }) => (
                    <NavLink
                        key={to}
                        to={to}
                        className={({ isActive }) => cn('sidebar-link', isActive && 'active')}
                        style={{ justifyContent: collapsed ? 'center' : 'flex-start', padding: collapsed ? '0 8px' : '0 12px' }}
                        title={collapsed ? label : undefined}
                    >
                        {({ isActive }) => (
                            <>
                                <div style={{
                                    width: 20, height: 20,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    flexShrink: 0,
                                }}>
                                    <Icon size={16} strokeWidth={isActive ? 2 : 1.5}
                                        style={{ color: isActive ? 'var(--brand)' : 'var(--text-muted)' }} />
                                </div>
                                {!collapsed && (
                                    <span style={{
                                        fontSize: 13.5, overflow: 'hidden', whiteSpace: 'nowrap',
                                        color: isActive ? 'var(--brand)' : 'var(--text-secondary)',
                                        fontWeight: isActive ? 600 : 400,
                                    }}>
                                        {label}
                                    </span>
                                )}
                            </>
                        )}
                    </NavLink>
                ))}
            </nav>

            {/* Divider */}
            <div style={{ height: 1, background: 'var(--border)', margin: '0 8px' }} />

            {/* Bottom section */}
            <div style={{ padding: '8px 8px 12px', display: 'flex', flexDirection: 'column', gap: 1 }}>

                {/* Theme toggle */}
                <button
                    onClick={toggle}
                    className="sidebar-link"
                    style={{ justifyContent: collapsed ? 'center' : 'flex-start', padding: collapsed ? '0 8px' : '0 12px' }}
                    title="Toggle theme"
                >
                    <div style={{ width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {isDark
                            ? <Sun  size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
                            : <Moon size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
                        }
                    </div>
                    {!collapsed && (
                        <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                            {isDark ? 'Light mode' : 'Dark mode'}
                        </span>
                    )}
                </button>

                {/* User info */}
                {!collapsed && (
                    <div style={{
                        padding: '10px 12px', borderRadius: 10,
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        margin: '6px 0 4px',
                        display: 'flex', alignItems: 'center', gap: 9,
                    }}>
                        <div style={{
                            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                            background: 'var(--brand-soft)',
                            border: '1px solid var(--brand-border)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, fontWeight: 700, color: 'var(--brand)',
                        }}>
                            {(email || '?').slice(0, 2).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{
                                fontSize: 12.5, fontWeight: 500,
                                color: 'var(--text-primary)',
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>
                                {email?.split('@')[0]}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Recruiter</div>
                        </div>
                    </div>
                )}

                {/* Logout */}
                <button
                    onClick={() => { logout(); navigate('/auth') }}
                    className="sidebar-link"
                    style={{ color: 'var(--rose)', justifyContent: collapsed ? 'center' : 'flex-start', padding: collapsed ? '0 8px' : '0 12px' }}
                    title="Sign out"
                >
                    <div style={{ width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <LogOut size={16} strokeWidth={1.5} style={{ color: 'var(--rose)' }} />
                    </div>
                    {!collapsed && <span style={{ fontSize: 13.5, color: 'var(--rose)' }}>Sign out</span>}
                </button>
            </div>
        </aside>
    )
}

export default function AppShell() {
    const [collapsed, setCollapsed]   = useState(false)
    const [mobileOpen, setMobileOpen] = useState(false)

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-secondary)' }}>

            {/* Desktop sidebar */}
            <div className="hidden md:block">
                <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
            </div>

            {/* Mobile sidebar overlay */}
            <AnimatePresence>
                {mobileOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 40, backdropFilter: 'blur(4px)' }}
                            onClick={() => setMobileOpen(false)}
                        />
                        <motion.div
                            initial={{ x: -240 }} animate={{ x: 0 }} exit={{ x: -240 }}
                            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                            style={{ position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 50 }}
                        >
                            <Sidebar collapsed={false} setCollapsed={() => setMobileOpen(false)} />
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* Main content */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

                {/* Mobile topbar (strictly shown only on mobile screens <= 768px) */}
                <div
                    className="mobile-topbar-header"
                    style={{
                        alignItems: 'center', justifyContent: 'space-between',
                        padding: '12px 16px',
                        borderBottom: '1px solid var(--border)',
                        background: 'var(--bg-primary)',
                        backdropFilter: 'blur(12px)',
                        position: 'sticky', top: 0, zIndex: 30,
                    }}
                >
                    <button onClick={() => setMobileOpen(true)} className="btn-ghost" style={{ padding: 8 }}>
                        <Menu size={20} />
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{
                            width: 26, height: 26, borderRadius: 7,
                            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 2px 8px rgba(37,99,235,0.4)',
                        }}>
                            <Zap size={14} color="white" fill="white" />
                        </div>
                        <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: '-0.02em' }}>TalentIQ</span>
                    </div>
                    <div style={{ width: 36 }} />
                </div>

                {/* Page content */}
                <main className="app-main-content">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}