import React, { useState, useEffect } from 'react';
import { ShieldCheck, KeyRound, AlertTriangle, CheckCircle2, Copy, Trash2, Loader2 } from 'lucide-react';
import { multiFactor, TotpMultiFactorGenerator, TotpSecret, MultiFactorInfo } from 'firebase/auth';
import { getFirebaseAuth } from '../../core/services/firebaseClient';
import { useErp } from '../../core/storage/erpStore';

export const MfaTotpCard: React.FC = () => {
  const { notify } = useErp();
  const [enrolledFactors, setEnrolledFactors] = useState<MultiFactorInfo[]>([]);
  const [pendingSecret, setPendingSecret] = useState<TotpSecret | null>(null);
  const [qrUri, setQrUri] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [identityPlatformPending, setIdentityPlatformPending] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshFactors = () => {
    const fbUser = getFirebaseAuth()?.currentUser;
    if (!fbUser) {
      setEnrolledFactors([]);
      return;
    }
    setEnrolledFactors([...multiFactor(fbUser).enrolledFactors]);
  };

  useEffect(() => {
    refreshFactors();
  }, []);

  const handleStartEnrollment = async () => {
    const fbUser = getFirebaseAuth()?.currentUser;
    if (!fbUser) {
      setStatusError('Debe iniciar sesión con Firebase Auth para configurar MFA.');
      return;
    }

    setBusy(true);
    setStatusError('');
    setIdentityPlatformPending(false);

    try {
      const session = await multiFactor(fbUser).getSession();
      const secret = await TotpMultiFactorGenerator.generateSecret(session);
      const uri = secret.generateQrCodeUrl(fbUser.email || 'usuario@inteckno.com', 'Inteckno ERP');
      setPendingSecret(secret);
      setQrUri(uri);
      setTotpCode('');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setIdentityPlatformPending(true);
      } else if (code === 'auth/requires-recent-login') {
        setStatusError('Por seguridad, cierre sesión e inicie nuevamente antes de activar MFA TOTP.');
      } else {
        setStatusError(err?.message || 'No se pudo iniciar la configuración de MFA TOTP.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    const fbUser = getFirebaseAuth()?.currentUser;
    if (!fbUser || !pendingSecret) return;

    const cleanCode = totpCode.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setStatusError('Ingrese el código de 6 dígitos de su aplicación autenticadora.');
      return;
    }

    setBusy(true);
    setStatusError('');
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(pendingSecret, cleanCode);
      await multiFactor(fbUser).enroll(assertion, 'Autenticador TOTP Inteckno');
      setPendingSecret(null);
      setQrUri('');
      setTotpCode('');
      refreshFactors();
      notify('success', 'MFA TOTP Activado', 'Su cuenta ahora cuenta con verificación en dos pasos.');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setIdentityPlatformPending(true);
        setPendingSecret(null);
      } else if (code === 'auth/invalid-verification-code') {
        setStatusError('Código TOTP incorrecto o expirado. Verifique la hora de su dispositivo.');
      } else {
        setStatusError(err?.message || 'No se pudo completar el enrolamiento MFA TOTP.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUnenroll = async (factorUid: string) => {
    const fbUser = getFirebaseAuth()?.currentUser;
    if (!fbUser) return;
    setBusy(true);
    setStatusError('');
    try {
      await multiFactor(fbUser).unenroll(factorUid);
      refreshFactors();
      notify('info', 'MFA TOTP Desactivado', 'El segundo factor TOTP fue retirado de su cuenta.');
    } catch (err: any) {
      if (err?.code === 'auth/requires-recent-login') {
        setStatusError('Por seguridad, cierre sesión e inicie nuevamente para retirar su MFA.');
      } else {
        setStatusError(err?.message || 'No se pudo retirar el factor MFA.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-[#00668F]" />
          <div>
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Autenticación en Dos Pasos (MFA TOTP)
            </h3>
            <p className="text-[11px] text-gray-500">
              Proteja su acceso con Google Authenticator, Microsoft Authenticator o Authy.
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold self-start sm:self-center ${
            enrolledFactors.length > 0
              ? 'bg-emerald-100 text-emerald-800'
              : identityPlatformPending
              ? 'bg-amber-100 text-amber-800'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          {enrolledFactors.length > 0
            ? 'Activo'
            : identityPlatformPending
            ? 'Pendiente en Identity Platform'
            : 'No configurado'}
        </span>
      </div>

      {identityPlatformPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">MFA TOTP pendiente de habilitación en Firebase Identity Platform</p>
            <p className="mt-0.5 text-[11px] text-amber-800">
              El código del ERP ya soporta TOTP, pero el proyecto Firebase aún no tiene habilitado Multi-Factor Authentication (Identity Platform) en consola.
            </p>
          </div>
        </div>
      )}

      {statusError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {statusError}
        </div>
      )}

      {enrolledFactors.length > 0 && (
        <div className="space-y-2">
          {enrolledFactors.map((factor) => (
            <div
              key={factor.uid}
              className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span>{factor.displayName || 'Autenticador TOTP'}</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUnenroll(factor.uid)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 disabled:opacity-50"
              >
                <Trash2 size={12} /> Retirar
              </button>
            </div>
          ))}
        </div>
      )}

      {pendingSecret ? (
        <form onSubmit={handleVerifyEnrollment} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-xs text-slate-700 font-medium">
            1. Agregue esta clave secreta en su aplicación autenticadora (Google / Microsoft Authenticator):
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 select-all break-all">
              {pendingSecret.secretKey}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(pendingSecret.secretKey);
                notify('success', 'Copiado', 'Clave TOTP copiada al portapapeles.');
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Copiar clave secreta"
            >
              <Copy size={14} />
            </button>
          </div>
          {qrUri && (
            <p className="text-[11px] text-slate-500 break-all">
              URI TOTP: <span className="font-mono">{qrUri}</span>
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              2. Ingrese el código de 6 dígitos para confirmar
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-[#00668F] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || totpCode.length !== 6}
                className="rounded-lg bg-[#00668F] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B1E38] disabled:opacity-50"
              >
                {busy ? 'Activando...' : 'Confirmar MFA'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingSecret(null);
                  setQrUri('');
                  setTotpCode('');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex justify-start">
          <button
            type="button"
            disabled={busy}
            onClick={handleStartEnrollment}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B1E38] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00668F] disabled:opacity-50"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
            <span>{enrolledFactors.length > 0 ? 'Agregar otro autenticador TOTP' : 'Configurar MFA TOTP'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
