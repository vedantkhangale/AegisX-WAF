import { useState, useEffect, useRef } from 'react';
import { Shield, Lock, Eye, EyeOff, Cpu, Activity, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

// ─── Animated background particle ───────────────────────────────────────────
function HexGrid() {
    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <svg className="absolute inset-0 w-full h-full opacity-10" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <pattern id="hex" x="0" y="0" width="60" height="52" patternUnits="userSpaceOnUse">
                        <polygon
                            points="30,2 58,17 58,35 30,50 2,35 2,17"
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="0.8"
                        />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#hex)" />
            </svg>

            {/* Animated scan line */}
            <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent animate-scan" />

            {/* Corner brackets */}
            {[
                'top-4 left-4 border-t-2 border-l-2',
                'top-4 right-4 border-t-2 border-r-2',
                'bottom-4 left-4 border-b-2 border-l-2',
                'bottom-4 right-4 border-b-2 border-r-2',
            ].map((cls, i) => (
                <div key={i} className={`absolute w-8 h-8 border-cyan-400/40 ${cls}`} />
            ))}
        </div>
    );
}

// ─── Floating data orbs ──────────────────────────────────────────────────────
function DataOrbs() {
    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[
                { size: 300, x: -10, y: -10, color: 'from-blue-600/20', delay: '0s' },
                { size: 200, x: 70, y: 60, color: 'from-cyan-600/15', delay: '2s' },
                { size: 150, x: 20, y: 80, color: 'from-purple-600/15', delay: '4s' },
            ].map((orb, i) => (
                <div
                    key={i}
                    className={`absolute rounded-full bg-gradient-to-br ${orb.color} to-transparent blur-3xl animate-float`}
                    style={{
                        width: orb.size,
                        height: orb.size,
                        left: `${orb.x}%`,
                        top: `${orb.y}%`,
                        animationDelay: orb.delay,
                    }}
                />
            ))}
        </div>
    );
}

// ─── Live threat ticker ───────────────────────────────────────────────────────
const THREATS = [
    '⚡ SQL injection blocked — 203.0.113.42 (CN)',
    '🛡️ XSS attempt neutralized — 198.51.100.7 (RU)',
    '🔒 Path traversal stopped — 192.0.2.88 (BR)',
    '🚫 Rate limit enforced — 185.220.101.34 (NL)',
    '⚠️ SSRF probe rejected — 45.33.32.156 (US)',
];

function ThreatTicker() {
    const [idx, setIdx] = useState(0);
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const timer = setInterval(() => {
            setVisible(false);
            setTimeout(() => {
                setIdx(i => (i + 1) % THREATS.length);
                setVisible(true);
            }, 400);
        }, 3000);
        return () => clearInterval(timer);
    }, []);

    return (
        <div className="flex items-center space-x-2 text-xs font-mono overflow-hidden">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
            <span
                className="text-red-300/80 truncate transition-opacity duration-400"
                style={{ opacity: visible ? 1 : 0 }}
            >
                {THREATS[idx]}
            </span>
        </div>
    );
}

// ─── OTP Input ────────────────────────────────────────────────────────────────
function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const refs = useRef<HTMLInputElement[]>([]);

    const handleKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !refs.current[i].value && i > 0) {
            refs.current[i - 1].focus();
        }
    };

    const handleChange = (i: number, e: React.ChangeEvent<HTMLInputElement>) => {
        const digit = e.target.value.replace(/\D/g, '').slice(-1);
        const arr = value.split('');
        arr[i] = digit;
        const next = arr.join('');
        onChange(next);
        if (digit && i < 5) refs.current[i + 1]?.focus();
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (text.length === 6) {
            onChange(text);
            refs.current[5]?.focus();
        }
        e.preventDefault();
    };

    return (
        <div className="flex justify-center space-x-3" onPaste={handlePaste}>
            {Array.from({ length: 6 }).map((_, i) => (
                <input
                    key={i}
                    ref={el => { if (el) refs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={value[i] ?? ''}
                    onChange={e => handleChange(i, e)}
                    onKeyDown={e => handleKey(i, e)}
                    className={`w-11 h-14 text-center text-2xl font-mono font-bold rounded-xl border-2 bg-slate-900/80
                        text-cyan-300 caret-cyan-400 outline-none transition-all duration-200
                        ${value[i] ? 'border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.4)]' : 'border-slate-600 focus:border-cyan-500 focus:shadow-[0_0_8px_rgba(34,211,238,0.3)]'}`}
                    aria-label={`OTP digit ${i + 1}`}
                    id={`otp-${i}`}
                    autoFocus={i === 0}
                />
            ))}
        </div>
    );
}

// ─── Main Login Page ──────────────────────────────────────────────────────────
type Step = 'credentials' | 'mfa';

export default function LoginPage() {
    const { setAuth, setMfaPending, tempToken } = useAuthStore();

    const [step, setStep] = useState<Step>('credentials');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPass, setShowPass] = useState(false);
    const [otp, setOtp] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [attempts, setAttempts] = useState(0);
    const [locked, setLocked] = useState(false);
    const [lockTimer, setLockTimer] = useState(0);

    // Lockout countdown
    useEffect(() => {
        if (!locked) return;
        const interval = setInterval(() => {
            setLockTimer(t => {
                if (t <= 1) { setLocked(false); setAttempts(0); clearInterval(interval); return 0; }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [locked]);

    // ── Step 1: password submit ──────────────────────────────────────────────
    const handleCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (locked) return;
        if (!username.trim() || !password) { setError('Username and password are required.'); return; }

        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username.trim(), password }),
            });
            const json = await res.json();

            if (res.ok && json.mfa_required) {
                setMfaPending(true, json.temp_token);
                setStep('mfa');
                setAttempts(0);
            } else {
                const newAttempts = attempts + 1;
                setAttempts(newAttempts);
                if (newAttempts >= 5) {
                    setLocked(true);
                    setLockTimer(30);
                    setError('Too many failed attempts. Locked for 30 seconds.');
                } else {
                    setError(json.detail || 'Invalid credentials.');
                }
            }
        } catch {
            setError('Cannot reach the WAF engine. Check your network.');
        } finally {
            setLoading(false);
        }
    };

    // ── Step 2: MFA submit ───────────────────────────────────────────────────
    const handleMfa = async (e: React.FormEvent) => {
        e.preventDefault();
        if (otp.length !== 6) { setError('Enter all 6 digits.'); return; }

        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/auth/verify-mfa', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ temp_token: tempToken, totp_code: otp }),
            });
            const json = await res.json();

            if (res.ok && json.access_token) {
                setAuth(json.access_token, username);
            } else {
                setOtp('');
                setError(json.detail || 'Invalid OTP code. Try again.');
            }
        } catch {
            setError('Cannot verify OTP. Check your network.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen bg-[#020817] flex items-center justify-center overflow-hidden">
            {/* Background layers */}
            <DataOrbs />
            <HexGrid />

            {/* Radial glow behind card */}
            <div className="absolute w-[600px] h-[600px] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none" />

            {/* Card */}
            <div className="relative z-10 w-full max-w-md mx-4">

                {/* Top live status bar */}
                <div className="mb-4 bg-slate-900/60 border border-slate-700/50 rounded-xl px-4 py-2 backdrop-blur-md">
                    <ThreatTicker />
                </div>

                {/* Main card */}
                <div className="relative bg-slate-900/70 border border-slate-700/60 rounded-2xl p-8 shadow-2xl backdrop-blur-xl overflow-hidden">
                    {/* Glowing top border */}
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
                    <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-cyan-400/10 to-transparent" />

                    {/* Logo + Title */}
                    <div className="text-center mb-8">
                        <div className="relative inline-flex items-center justify-center w-20 h-20 mb-4">
                            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-600/40 to-cyan-600/40 blur-xl animate-pulse" />
                            <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-blue-700 to-cyan-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
                                <Shield className="w-10 h-10 text-white" strokeWidth={1.5} />
                            </div>
                            {/* Rotating ring */}
                            <div className="absolute inset-0 rounded-full border border-cyan-400/30 animate-spin-slow" />
                        </div>

                        <h1 className="text-3xl font-bold tracking-tight text-white">
                            AegisX <span className="text-cyan-400">WAF</span>
                        </h1>
                        <p className="text-sm text-slate-400 mt-1 font-mono tracking-widest uppercase">
                            {step === 'credentials' ? '// Admin Authentication' : '// Multi-Factor Verification'}
                        </p>
                    </div>

                    {/* ── STEP 1: Credentials ─────────────────────────────── */}
                    {step === 'credentials' && (
                        <form onSubmit={handleCredentials} className="space-y-5" autoComplete="off" noValidate>
                            {/* Username */}
                            <div className="group">
                                <label className="block text-xs font-mono text-slate-400 mb-2 tracking-widest uppercase">
                                    Username
                                </label>
                                <div className="relative">
                                    <Cpu className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                                    <input
                                        id="username"
                                        type="text"
                                        value={username}
                                        onChange={e => setUsername(e.target.value)}
                                        disabled={loading || locked}
                                        placeholder="admin"
                                        autoComplete="off"
                                        spellCheck={false}
                                        className="w-full bg-slate-800/80 border border-slate-600/60 rounded-xl pl-10 pr-4 py-3 text-white placeholder-slate-500 font-mono text-sm
                                            focus:outline-none focus:border-cyan-500 focus:shadow-[0_0_0_2px_rgba(34,211,238,0.15)] transition-all
                                            disabled:opacity-50"
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div className="group">
                                <label className="block text-xs font-mono text-slate-400 mb-2 tracking-widest uppercase">
                                    Password
                                </label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                                    <input
                                        id="password"
                                        type={showPass ? 'text' : 'password'}
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        disabled={loading || locked}
                                        placeholder="••••••••••••"
                                        autoComplete="current-password"
                                        className="w-full bg-slate-800/80 border border-slate-600/60 rounded-xl pl-10 pr-12 py-3 text-white placeholder-slate-500 font-mono text-sm
                                            focus:outline-none focus:border-cyan-500 focus:shadow-[0_0_0_2px_rgba(34,211,238,0.15)] transition-all
                                            disabled:opacity-50"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPass(s => !s)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-cyan-400 transition-colors"
                                        tabIndex={-1}
                                        aria-label={showPass ? 'Hide password' : 'Show password'}
                                    >
                                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            {/* Error */}
                            {error && (
                                <div className="flex items-center space-x-2 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                                    <span className="text-xs text-red-300 font-mono">{error}</span>
                                </div>
                            )}

                            {/* Attempt indicator */}
                            {attempts > 0 && !locked && (
                                <div className="flex items-center space-x-1">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                        <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i < attempts ? 'bg-red-500' : 'bg-slate-700'}`} />
                                    ))}
                                    <span className="text-xs text-slate-500 ml-2">{5 - attempts} left</span>
                                </div>
                            )}

                            {/* Submit */}
                            <button
                                id="login-submit"
                                type="submit"
                                disabled={loading || locked}
                                className="w-full relative group py-3 rounded-xl font-semibold text-sm tracking-wider overflow-hidden transition-all
                                    bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500
                                    text-white shadow-lg shadow-cyan-600/20 hover:shadow-cyan-500/40
                                    disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <span className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                                {loading ? (
                                    <span className="flex items-center justify-center space-x-2">
                                        <Loader className="w-4 h-4 animate-spin" />
                                        <span>AUTHENTICATING...</span>
                                    </span>
                                ) : locked ? (
                                    <span>LOCKED — {lockTimer}s</span>
                                ) : (
                                    <span className="flex items-center justify-center space-x-2">
                                        <Activity className="w-4 h-4" />
                                        <span>AUTHENTICATE</span>
                                    </span>
                                )}
                            </button>
                        </form>
                    )}

                    {/* ── STEP 2: MFA ─────────────────────────────────────── */}
                    {step === 'mfa' && (
                        <form onSubmit={handleMfa} className="space-y-6" autoComplete="off" noValidate>
                            <div className="text-center space-y-2">
                                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 mb-2">
                                    <CheckCircle className="w-7 h-7 text-emerald-400" />
                                </div>
                                <p className="text-sm text-slate-300">
                                    Password verified. Enter the <span className="text-cyan-400 font-semibold">6-digit code</span> from your authenticator app.
                                </p>
                                <p className="text-xs text-slate-500 font-mono">Code refreshes every 30 seconds</p>
                            </div>

                            <OtpInput value={otp} onChange={setOtp} />

                            {error && (
                                <div className="flex items-center space-x-2 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                                    <span className="text-xs text-red-300 font-mono">{error}</span>
                                </div>
                            )}

                            <button
                                id="mfa-submit"
                                type="submit"
                                disabled={loading || otp.length !== 6}
                                className="w-full relative group py-3 rounded-xl font-semibold text-sm tracking-wider overflow-hidden transition-all
                                    bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500
                                    text-white shadow-lg shadow-emerald-600/20 hover:shadow-emerald-500/40
                                    disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                                {loading ? (
                                    <span className="flex items-center justify-center space-x-2">
                                        <Loader className="w-4 h-4 animate-spin" />
                                        <span>VERIFYING OTP...</span>
                                    </span>
                                ) : (
                                    <span className="flex items-center justify-center space-x-2">
                                        <Shield className="w-4 h-4" />
                                        <span>VERIFY &amp; ENTER</span>
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => { setStep('credentials'); setError(''); setOtp(''); }}
                                className="w-full text-xs text-slate-500 hover:text-slate-300 font-mono transition-colors"
                            >
                                ← Back to credentials
                            </button>
                        </form>
                    )}

                    {/* Footer */}
                    <div className="mt-8 pt-4 border-t border-slate-700/40 flex items-center justify-between">
                        <span className="text-xs text-slate-600 font-mono">AegisX WAF v1.0</span>
                        <div className="flex items-center space-x-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-xs text-slate-500 font-mono">SECURE CHANNEL</span>
                        </div>
                    </div>

                    {/* Bottom glow border */}
                    <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-slate-500/40 to-transparent" />
                </div>
            </div>

            {/* CSS animations injected as a style tag */}
            <style>{`
                @keyframes scan {
                    0%   { top: -2px; }
                    100% { top: 100%; }
                }
                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50%      { transform: translateY(-20px); }
                }
                @keyframes spin-slow {
                    from { transform: rotate(0deg); }
                    to   { transform: rotate(360deg); }
                }
                .animate-scan      { animation: scan 4s linear infinite; }
                .animate-float     { animation: float 8s ease-in-out infinite; }
                .animate-spin-slow { animation: spin-slow 12s linear infinite; }
            `}</style>
        </div>
    );
}
