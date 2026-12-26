import { useState } from 'react';
import { Loader2, Music2 } from 'lucide-react';
import { useAuth } from '../state/AuthContext';

export function LoginView() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!username.trim() || !password) return;
    setSubmitting(true);
    setError(null);
    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-[#1a2e22] via-[#0e0e0e] to-bg px-6 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent shadow-lg shadow-accent/20">
            <Music2 className="h-8 w-8 text-bg" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Tapebox</h1>
          <p className="mt-1 text-center text-sm text-muted">
            Inicia sesión con tu cuenta de Navidrome
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]">
              Usuario
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="usuario"
              className="w-full rounded-xl border border-white/10 bg-[#1a1a1a] px-4 py-3 text-base text-white transition-colors placeholder:text-[#666] focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#1a1a1a] px-4 py-3 text-base text-white transition-colors placeholder:text-[#666] focus:border-accent focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-accent py-3.5 text-sm font-bold text-bg transition hover:bg-accent-hover active:scale-[0.99] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Entrar
          </button>
        </form>

        <p className="mt-8 text-center text-[11px] text-muted">
          Si accedes mediante SSO no hace falta contraseña.
        </p>
      </div>
    </div>
  );
}
