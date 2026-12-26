import { useState, type FormEvent } from 'react';
import { Loader2, Music2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginView() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
    <div className="min-h-dvh bg-gradient-to-b from-[#1a2e22] via-[#0e0e0e] to-[#0a0a0a] flex flex-col items-center justify-center px-6 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-full bg-[#1ed760] flex items-center justify-center shadow-lg shadow-[#1ed760]/20 mb-4">
            <Music2 className="w-8 h-8 text-[#0a0a0a]" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Tapebox</h1>
          <p className="text-sm text-[#a7a7a7] mt-1 text-center">
            Inicia sesión con tu cuenta de Navidrome
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-xs font-semibold text-[#d4d4d4] mb-1.5">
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
              className="w-full rounded-xl bg-[#1a1a1a] border border-white/10 px-4 py-3 text-base text-white placeholder:text-[#666] focus:outline-none focus:border-[#1ed760] transition-colors"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[#d4d4d4] mb-1.5">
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
              className="w-full rounded-xl bg-[#1a1a1a] border border-white/10 px-4 py-3 text-base text-white placeholder:text-[#666] focus:outline-none focus:border-[#1ed760] transition-colors"
            />
          </div>

          {error && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 rounded-full bg-[#1ed760] hover:bg-[#3be477] active:scale-[0.99] text-[#0a0a0a] font-bold py-3.5 text-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Entrar
          </button>
        </form>

        <p className="text-[11px] text-[#6a6a6a] text-center mt-8">
          Si accedes mediante SSO no hace falta contraseña.
        </p>
      </div>
    </div>
  );
}
