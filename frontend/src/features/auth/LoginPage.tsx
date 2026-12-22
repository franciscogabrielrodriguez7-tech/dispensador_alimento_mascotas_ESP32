import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApi } from '@/app/providers/ApiProvider';
import { useAuth } from '@/app/providers/AuthProvider';
import loginEditorialPets from '@/assets/login-editorial-pets.jpg';
import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { loginRequestSchema } from '@/schemas/apiSchemas';
import { toSafeUserMessage } from '@/services/api/errors';

function resolveReturnPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof (state as { from?: unknown }).from === 'string'
  ) {
    const candidate = (state as { from: string }).from;
    if (
      candidate.startsWith('/') &&
      !candidate.startsWith('//') &&
      candidate !== '/login'
    ) {
      return candidate;
    }
  }
  return '/';
}

export function LoginPage() {
  const api = useApi();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(
    api.mode === 'mock' ? 'familia@hogar.test' : ''
  );
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const validation = loginRequestSchema.safeParse({ email, password });
    if (!validation.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of validation.error.issues) {
        if (issue.path[0] === 'email' && !nextErrors.email) {
          nextErrors.email = issue.message;
        }
        if (issue.path[0] === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login(validation.data);
      setPassword('');
      navigate(resolveReturnPath(location.state), { replace: true });
    } catch (err) {
      setFormError(toSafeUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section
        className="login-artwork-panel"
        aria-label="Ilustración editorial de un perro salchicha sable y un gato calicó"
      >
        <div className="login-artwork-frame">
          <img
            src={loginEditorialPets}
            alt="Ilustración cálida de un perro salchicha de pelaje sable junto a un gato calicó"
            className="login-artwork-img"
          />
        </div>
      </section>

      <main className="login-form-panel">
        <div className="login-card stack">
          <header className="stack-sm">
            <h1 style={{ fontSize: 'var(--text-2xl)' }}>Iniciar sesión</h1>
            <p
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
              }}
            >
              Accede al control de tu dispensador de alimento.
            </p>
          </header>

          {formError && (
            <AlertBanner tone="error" role="alert">
              {formError}
            </AlertBanner>
          )}

          <form onSubmit={handleSubmit} noValidate className="stack">
            <Input
              label="Correo electrónico"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="nombre@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              required
            />

            <Input
              label="Contraseña"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={submitting}
            >
              {submitting ? 'Ingresando...' : 'Entrar'}
            </Button>
          </form>

          {api.mode === 'mock' && (
            <p className="field-hint">
              Entorno de prueba sin backend real: ingresa cualquier contraseña
              de al menos 8 caracteres para probar la aplicación (usa{' '}
              <code>wrongpassword</code> para simular error 401).
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
