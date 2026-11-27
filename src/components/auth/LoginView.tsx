import React, { useState } from 'react';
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

export const LoginView: React.FC = () => {
  const { authenticate, completeMfaSignIn, sendPasswordReset, setActiveModule } = useErp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setResetMessage('');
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
    <div className="min-h-dvh w-full bg-[#FFFFFF] text-[#0F172A] flex flex-col font-sans antialiased selection:bg-[#2563EB]/20 selection:text-[#1E3A8A]">
      {/* Header Superior Minimalista Flat-Translucent */}
      <header className="px-6 sm:px-10 py-5 flex items-center justify-between z-10 bg-[#FFFFFF] sticky top-0 border-none">
        <div>
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] block leading-none">
            INTECKNO
          </span>
          <span className="text-xs sm:text-sm text-[#475569] font-medium block mt-1 tracking-normal">
            Sistemas de Transporte por Cable • ERP Corporativo
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46] bg-[rgba(5,150,105,0.15)] px-3.5 py-1.5 rounded-full border-none">
          <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
          <span>Servidor Cloud Activo (v2.5)</span>
        </div>
      </header>

      {/* Área Central: Tarjeta de Iniciar Sesión Flat-Translucent */}
      <main className="flex-1 w-full px-4 py-8 sm:py-12 flex flex-col items-center justify-center z-10">
        <div className="w-full max-w-[440px] space-y-6">
          {/* Card Principal de Autenticación */}
          <div className="bg-[rgba(15,23,42,0.11)] rounded-3xl p-8 sm:p-10 border-none relative overflow-hidden">
            <div className="text-center space-y-2 mb-6">
              {/* Logo Central de Inteckno Grande */}
              <div className="flex justify-center items-center mx-auto mb-5">
                <img
                  src="/inteckno-icon.png"
                  alt="Inteckno"
                  className="h-20 sm:h-22 w-auto max-w-[220px] object-contain transition-transform duration-300 hover:scale-105"
                />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                Iniciar Sesión
              </h1>
              <p className="text-xs text-[#334155] font-medium">
                Ingrese su usuario o correo institucional y su contraseña personal asignada.
              </p>
            </div>

            {/* Mensaje de Error o Confirmación de Restablecimiento */}
            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-2xl bg-[rgba(220,38,38,0.14)] text-[#991B1B] text-xs flex items-start gap-2.5 animate-in fade-in duration-200 border-none">
                <AlertCircle size={16} className="text-[#DC2626] shrink-0 mt-0.5" />
                <div className="leading-snug font-medium">{errorMessage}</div>
              </div>
            )}
            {resetMessage && (
              <div className="mb-5 p-3.5 rounded-2xl bg-[rgba(5,150,105,0.15)] text-[#065F46] text-xs flex items-start gap-2.5 animate-in fade-in duration-200 border-none">
                <ShieldCheck size={16} className="text-[#059669] shrink-0 mt-0.5" />
                <div className="leading-snug font-medium">{resetMessage}</div>
              </div>
            )}

            {/* Formulario de Login o Desafío MFA TOTP */}
            {mfaResolver ? (
              <form onSubmit={handleMfaSubmit} className="space-y-4">
                <div className="rounded-2xl bg-[rgba(37,99,235,0.14)] p-3.5 text-xs text-[#1E3A8A] font-medium border-none">
                  Verificación en dos pasos (MFA TOTP) activa. Ingrese el código de 6 dígitos generado por su aplicación autenticadora.
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#334155] mb-1.5 uppercase tracking-wider">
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
                    className="w-full px-4 py-3 bg-[rgba(15,23,42,0.15)] focus:bg-[rgba(15,23,42,0.20)] text-[#0F172A] font-mono text-center tracking-[0.4em] font-bold text-lg rounded-2xl placeholder:text-[#64748B] focus:outline-none border-none transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading || totpCode.length !== 6}
                  className="w-full py-3.5 px-4 bg-[rgba(37,99,235,0.92)] hover:bg-[rgba(29,78,216,1)] text-white font-bold text-sm rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 border-none"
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
                  className="w-full py-2 text-xs text-[#64748B] hover:text-[#0F172A] transition-colors border-none"
                >
                  Volver al inicio de sesión
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#334155] mb-1.5 uppercase tracking-wider">
                    Usuario o Correo Corporativo
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569] z-10">
                      <Mail size={16} />
                    </div>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="sistemas@inteckno.com o gmejia"
                      className="w-full pl-10 pr-4 py-3 bg-[rgba(15,23,42,0.15)] hover:bg-[rgba(15,23,42,0.18)] focus:bg-[rgba(15,23,42,0.20)] text-[#0F172A] font-semibold text-sm rounded-2xl placeholder:text-[#64748B] placeholder:font-normal focus:outline-none transition-all border-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-semibold text-[#334155] uppercase tracking-wider">
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={isLoading}
                      className="text-[11px] text-[#1D4ED8] hover:text-[#1E3A8A] font-semibold cursor-pointer transition-colors disabled:opacity-50 border-none bg-transparent"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                  <div className="relative flex items-center rounded-2xl overflow-hidden bg-[rgba(15,23,42,0.15)] hover:bg-[rgba(15,23,42,0.18)] focus-within:bg-[rgba(15,23,42,0.20)] border-none">
                    <div className="pl-3.5 flex items-center pointer-events-none text-[#475569] z-10 shrink-0">
                      <Lock size={16} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-2.5 pr-2 py-3 bg-transparent text-[#0F172A] font-semibold text-sm placeholder:text-[#64748B] placeholder:font-normal focus:outline-none border-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="px-3.5 flex items-center justify-center text-[#475569] hover:text-[#0F172A] bg-transparent transition-colors z-10 cursor-pointer border-none shrink-0"
                      tabIndex={-1}
                      title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-3.5 px-4 bg-[rgba(37,99,235,0.92)] hover:bg-[rgba(29,78,216,1)] active:bg-[rgba(30,58,138,1)] text-white font-bold text-sm rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 border-none"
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

            <div className="mt-6 pt-5 flex items-center justify-between text-[11px] border-none">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(5,150,105,0.14)] text-[#065F46] font-semibold border-none">
                <ShieldCheck size={14} /> Acceso Seguro SSL / RBAC
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[rgba(15,23,42,0.10)] text-[#334155] font-medium border-none">
                Soporte TI: Ext. 101
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Sin Bordes */}
      <footer className="px-8 py-4 text-center text-[11px] text-[#64748B] z-10 border-none font-medium">
        INTECKNO S.A.S. • Especialistas en Sistemas de Transporte por Cable • NIT: 900.XXX.XXX • Medellín, Colombia
      </footer>
    </div>
  );
};
