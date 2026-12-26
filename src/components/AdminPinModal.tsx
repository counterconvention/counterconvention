import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { cleanTextField } from '../utils/storeConfig';
import { BrandLogo } from './BrandLogo';
import { X, Eye, EyeOff, ShieldAlert, ArrowRight, Check, Loader2 } from 'lucide-react';

export const AdminPinModal: React.FC = () => {
  const {
    isAdminPinModalOpen,
    setIsAdminPinModalOpen,
    loginAdmin,
    loginAdminWithGoogle,
    settings
  } = useStore();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const storeName = cleanTextField(settings.storeName) || 'Counter';

  useEffect(() => {
    if (isAdminPinModalOpen) {
      setPin('');
      setError(null);
      setIsSuccess(false);
      setGoogleLoading(false);
    }
  }, [isAdminPinModalOpen]);

  useEffect(() => {
    if (!isAdminPinModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAdminPinModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdminPinModalOpen, setIsAdminPinModalOpen]);

  if (!isAdminPinModalOpen) return null;

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginAdminWithGoogle();
    setGoogleLoading(false);
    if (!res.success && res.error) {
      setError(res.error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Por favor, informe o PIN.');
      return;
    }

    const success = loginAdmin(pin);
    if (success) {
      setIsSuccess(true);
      setError(null);
      setTimeout(() => {
        setIsSuccess(false);
      }, 400);
    } else {
      setError('PIN incorreto. Tente novamente.');
      setPin('');
      inputRef.current?.focus();
    }
  };

  const handleClose = () => {
    setIsAdminPinModalOpen(false);
    setPin('');
    setError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-950 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 text-white shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white p-1.5 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Logo & Title */}
        <div className="flex flex-col items-center text-center">
          <BrandLogo
            alt={`Logo ${storeName}`}
            sizeClass="w-16 h-16"
            radiusClass="rounded-xl"
            borderClass="border border-neutral-800"
            className="mb-4 shadow-md"
          />

          <h3 id="admin-pin-title" className="text-xl font-extrabold text-white tracking-tight">
            Painel {storeName}
          </h3>
          <p className="text-xs text-neutral-400 mt-1 max-w-[260px] leading-relaxed">
            Entre com sua conta Google de administrador para que todas as alterações fiquem salvas permanentemente na loja online.
          </p>
        </div>

        {/* Primary: Google Auth for permanent cloud persistence on Vercel */}
        <div className="mt-5">
          <button
            type="button"
            id="btn-admin-google-login"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            className="w-full h-12 rounded-xl bg-white hover:bg-neutral-100 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
            )}
            <span>{googleLoading ? 'Conectando...' : 'Entrar com Google'}</span>
          </button>
        </div>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-800" />
          <span className="text-[11px] font-medium text-neutral-500">ou acesso local por PIN</span>
          <div className="h-px flex-1 bg-neutral-800" />
        </div>

        {/* PIN Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <input
              ref={inputRef}
              type={showPin ? 'text' : 'password'}
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="PIN de acesso"
              autoComplete="off"
              className="w-full h-12 bg-neutral-900 border border-neutral-800 focus:border-neutral-500 rounded-xl text-center text-lg font-mono tracking-widest text-white placeholder-neutral-500 outline-none transition-all px-11"
            />

            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 p-1 rounded-md transition-colors cursor-pointer"
              title={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <div className="flex items-start justify-center gap-1.5 text-xs text-rose-400 font-medium py-1 text-center leading-snug">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              disabled={isSuccess}
              className={`w-full h-11 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                isSuccess
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-700 text-neutral-200'
              }`}
            >
              {isSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Acesso Autorizado</span>
                </>
              ) : (
                <>
                  <span>Entrar com PIN</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2 text-xs font-medium text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer"
            >
              Voltar ao Catálogo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
