import React, { useState, useEffect } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { MultiFactorResolver, TotpMultiFactorGenerator } from 'firebase/auth';
import { useErp } from '../../core/storage/erpStore';
import { getUserAccessibleAreas } from '../../core/auth/rbac';
import { getFirebaseAuth } from '../../core/services/firebaseClient';

export const LoginView: React.FC = () => {
  const { authenticate, completeMfaSignIn, sendPasswordReset, setActiveModule, isAuthenticated, currentUser } = useErp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [mountDiagnostic, setMountDiagnostic] = useState('');

  useEffect(() => {
    const auth = getFirebaseAuth();
    const fbUser = auth?.currentUser;
    if (fbUser) {
      const lastExit = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('inteckno_last_auth_exit') : null;
      setMountDiagnostic(
        `Firebase Auth activo (${fbUser.email || fbUser.uid}), pero LoginView se montó con isAuthenticated=${String(isAuthenticated)}, currentUser=${currentUser?.id || 'null'}${lastExit ? `, motivo=${lastExit}` : ''}.`
      );
    }
  }, [isAuthenticated, currentUser?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setResetMessage('');
    try {
      sessionStorage.removeItem('inteckno_last_auth_exit');
      sessionStorage.removeItem('inteckno_auth_exit_trace');
    } catch {}
    if (!identifier.trim() || !password) {
      setErrorMessage('Por favor ingrese su usuario o correo institucional y su contraseña.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authenticate(identifier.trim(), password);
      if (res.mfaRequired && res.mfaResolver) {
        setMfaResolver(res.mfaResolver as MultiFactorResolver);
        setTotpCode('');
        return;
      }
      if (!res.success) {
        setErrorMessage(res.error || 'Credenciales incorrectas');
        return;
      }

      if (res.user) {
        const allowedAreas = getUserAccessibleAreas(res.user.role);
        if (allowedAreas.length > 0 && allowedAreas[0].modules.length > 0) {
          setActiveModule(allowedAreas[0].modules[0].id);
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error de autenticación. Intente nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaResolver) return;
    const cleanCode = totpCode.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage('Ingrese el código de 6 dígitos de su aplicación autenticadora.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);
    try {
      const totpHint = mfaResolver.hints.find(
        (h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID
      );
      if (!totpHint) {
        setErrorMessage('Esta cuenta requiere un segundo factor no compatible con TOTP.');
        return;
      }
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(totpHint.uid, cleanCode);
      const cred = await mfaResolver.resolveSignIn(assertion);
      const res = await completeMfaSignIn(cred.user.email || identifier);
      if (!res.success) {
        setErrorMessage(res.error || 'No se pudo completar la sesión MFA.');
        return;
      }
      setMfaResolver(null);
      if (res.user) {
        const allowedAreas = getUserAccessibleAreas(res.user.role);
        if (allowedAreas.length > 0 && allowedAreas[0].modules.length > 0) {
          setActiveModule(allowedAreas[0].modules[0].id);
        }
      }
    } catch (err: any) {
      const code = err?.code;
      if (code === 'auth/invalid-verification-code') {
        setErrorMessage('Código TOTP inválido o expirado. Intente con el código vigente.');
      } else {
        setErrorMessage(err?.message || 'No se pudo verificar el código de doble factor.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMessage('');
    setResetMessage('');
    if (!identifier.trim()) {
      setErrorMessage('Escriba primero su usuario o correo corporativo para enviar el enlace de recuperación.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await sendPasswordReset(identifier);
      if (res.success) {
        setResetMessage('Se envió un enlace seguro de restablecimiento de contraseña a su correo corporativo.');
      } else {
        setErrorMessage(res.error || 'No fue posible enviar el correo de recuperación.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-dvh w-screen overflow-hidden bg-[#181A1F] text-[#F3F4F6] flex flex-col justify-between items-center px-4 py-3 sm:py-4 font-sans antialiased selection:bg-[#19679E]/40 selection:text-white select-none">
      {/* Header Superior Centrado Minimalista */}
      <header className="w-full relative flex items-center justify-center shrink-0 pt-3 pb-1">
        {/* Píldora Centrada: ERP CORPORATIVO */}
        <div className="px-5 py-1.5 rounded-full bg-[#262930] text-[#93C5FD] text-xs sm:text-sm font-bold tracking-[0.18em] uppercase border-none text-center">
          ERP CORPORATIVO
        </div>

        {/* Servidor Cloud Activo a la derecha sin afectar el centrado */}
        <div className="hidden sm:flex sm:absolute sm:right-2 lg:right-6 items-center gap-2 text-xs font-semibold text-[#34D399] bg-[rgba(16,185,129,0.16)] px-3.5 py-1.5 rounded-full border-none">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
          <span>Servidor Cloud Activo (v2.5)</span>
        </div>
      </header>

      {/* Área Central: Tarjeta de Iniciar Sesión Flat-Translucent Centrada Vertical y Horizontalmente */}
      <main className="flex-1 w-full flex items-center justify-center min-h-0 py-2">
        <div className="w-full max-w-[420px]">
          {/* Card Principal de Autenticación */}
          <div className="bg-[#262930] rounded-3xl px-6 py-6 sm:px-8 sm:py-7 border-none relative overflow-hidden">
            <div className="text-center space-y-1.5 mb-5">
              {/* Logo Central de Inteckno Grande */}
              <div className="flex justify-center items-center mx-auto mb-3">
                <img
                  src="/inteckno-icon.png"
                  alt="Inteckno"
                  className="h-16 sm:h-20 w-auto max-w-[210px] object-contain transition-transform duration-300 hover:scale-105"
                />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight">
                Iniciar Sesión
              </h1>
              <p className="text-xs text-[#9CA3AF] font-medium">
                Ingrese su usuario o correo institucional y su contraseña personal asignada.
              </p>
            </div>

            {/* Mensaje de Error o Confirmación de Restablecimiento */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-2xl bg-[rgba(239,68,68,0.16)] text-[#F87171] text-xs flex items-start gap-2.5 animate-in fade-in duration-200 border-none">
                <AlertCircle size={16} className="text-[#EF4444] shrink-0 mt-0.5" />
                <div className="leading-snug font-medium">{errorMessage}</div>
              </div>
            )}
            {resetMessage && (
              <div className="mb-4 p-3 rounded-2xl bg-[rgba(16,185,129,0.16)] text-[#34D399] text-xs flex items-start gap-2.5 animate-in fade-in duration-200 border-none">
                <ShieldCheck size={16} className="text-[#10B981] shrink-0 mt-0.5" />
                <div className="leading-snug font-medium">{resetMessage}</div>
              </div>
            )}

            {/* Formulario de Login o Desafío MFA TOTP */}
            {mfaResolver ? (
              <form onSubmit={handleMfaSubmit} className="space-y-3.5">
                <div className="rounded-2xl bg-[rgba(25,103,158,0.22)] p-3 text-xs text-[#93C5FD] font-medium border-none">
                  Verificación en dos pasos (MFA TOTP) activa. Ingrese el código de 6 dígitos generado por su aplicación autenticadora.
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1.5 uppercase tracking-wider">
                    Código TOTP (6 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-4 py-2.5 bg-[#31353F] focus:bg-[#3B404C] text-[#F3F4F6] font-mono text-center tracking-[0.4em] font-bold text-lg rounded-2xl placeholder:text-[#6E7480] focus:outline-none border-none transition-all"
                  />
                </div>
                {(mountDiagnostic ||
                  (typeof sessionStorage !== 'undefined' &&
                    (sessionStorage.getItem('inteckno_auth_exit_trace') || sessionStorage.getItem('inteckno_last_auth_exit')))) && (
                    <div className="p-3 rounded-xl bg-[rgba(239,68,68,0.18)] text-[#FCA5A5] text-xs font-medium leading-relaxed space-y-1">
                      <span className="font-bold block">Diagnóstico de sesión:</span>
                      {mountDiagnostic && <div className="font-mono text-[11px]">{mountDiagnostic}</div>}
                      {(() => {
                        try {
                          const rawTrace = sessionStorage.getItem('inteckno_auth_exit_trace');
                          const parsed: string[] = rawTrace ? JSON.parse(rawTrace) : [];
                          if (Array.isArray(parsed) && parsed.length > 0) {
                            return parsed.map((line, idx) => (
                              <div key={idx} className="font-mono text-[11px]">
                                {line}
                              </div>
                            ));
                          }
                        } catch {}
                        return <div>{sessionStorage.getItem('inteckno_last_auth_exit')}</div>;
                      })()}
                    </div>
                  )}

                <button
                  type="submit"
                  disabled={isLoading || totpCode.length !== 6}
                  className="w-full py-3 px-4 bg-[#19679E] hover:bg-[#1E78B8] text-white font-bold text-sm rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 border-none"
                >
                  {isLoading ? 'Verificando código...' : 'Verificar y Entrar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaResolver(null);
                    setTotpCode('');
                    setErrorMessage('');
                  }}
                  className="w-full py-1.5 text-xs text-[#6E7480] hover:text-[#F3F4F6] transition-colors border-none"
                >
                  Volver al inicio de sesión
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Input de Usuario / Correo */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1 uppercase tracking-wider">
                    Usuario o Correo Corporativo
                  </label>
                  <div className="flex items-center w-full h-12 rounded-2xl bg-[#31353F] hover:bg-[#3B404C] focus-within:bg-[#3B404C] px-4 gap-3 overflow-hidden border-none transition-all">
                    <Mail size={16} className="text-[#9CA3AF] shrink-0" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="sistemas@inteckno.com o gmejia"
                      className="login-capsule-input flex-1 min-w-0 h-full !bg-transparent text-[#F3F4F6] font-semibold text-sm placeholder:text-[#6E7480] placeholder:font-normal focus:outline-none border-none p-0"
                    />
                  </div>
                </div>

                {/* Input de Contraseña Unificado */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wider">
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={isLoading}
                      className="text-[11px] text-[#93C5FD] hover:text-[#BFDBFE] font-semibold cursor-pointer transition-colors disabled:opacity-50 border-none bg-transparent"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                  <div className="flex items-center w-full h-12 rounded-2xl bg-[#31353F] hover:bg-[#3B404C] focus-within:bg-[#3B404C] px-4 gap-3 overflow-hidden border-none transition-all">
                    <Lock size={16} className="text-[#9CA3AF] shrink-0" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="login-capsule-input flex-1 min-w-0 h-full !bg-transparent text-[#F3F4F6] font-semibold text-sm placeholder:text-[#6E7480] placeholder:font-normal focus:outline-none border-none p-0"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[#9CA3AF] hover:text-[#F3F4F6] bg-transparent transition-colors cursor-pointer border-none shrink-0 p-1"
                      tabIndex={-1}
                      title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {(mountDiagnostic ||
                  (typeof sessionStorage !== 'undefined' &&
                    (sessionStorage.getItem('inteckno_auth_exit_trace') || sessionStorage.getItem('inteckno_last_auth_exit')))) && (
                    <div className="p-3 rounded-xl bg-[rgba(239,68,68,0.18)] text-[#FCA5A5] text-xs font-medium leading-relaxed space-y-1">
                      <span className="font-bold block">Diagnóstico de sesión:</span>
                      {mountDiagnostic && <div className="font-mono text-[11px]">{mountDiagnostic}</div>}
                      {(() => {
                        try {
                          const rawTrace = sessionStorage.getItem('inteckno_auth_exit_trace');
                          const parsed: string[] = rawTrace ? JSON.parse(rawTrace) : [];
                          if (Array.isArray(parsed) && parsed.length > 0) {
                            return parsed.map((line, idx) => (
                              <div key={idx} className="font-mono text-[11px]">
                                {line}
                              </div>
                            ));
                          }
                        } catch {}
                        return <div>{sessionStorage.getItem('inteckno_last_auth_exit')}</div>;
                      })()}
                    </div>
                  )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-1.5 py-3.5 px-4 bg-[#19679E] hover:bg-[#1E78B8] active:bg-[#155582] text-white font-bold text-sm rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 border-none"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Verificando credenciales...</span>
                    </>
                  ) : (
                    <>
                      <span>Iniciar Sesión en INTECKNO</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-5 pt-4 flex items-center justify-between text-[11px] border-none">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(16,185,129,0.16)] text-[#34D399] font-semibold border-none">
                <ShieldCheck size={14} /> Acceso Seguro SSL / RBAC
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#31353F] text-[#9CA3AF] font-medium border-none">
                Soporte TI: Ext. 101
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Compacto de Una Sola Línea */}
      <footer className="w-full shrink-0 text-center text-[11px] text-[#6E7480] py-1 border-none font-medium">
        INTECKNO S.A.S. • Especialistas en Sistemas de Transporte por Cable • Medellín, Colombia •{' '}
        <span className="text-[#9CA3AF] font-mono">Build: 2026.12.01-AUTH-FIX-4</span>
      </footer>
    </div>
  );
};
