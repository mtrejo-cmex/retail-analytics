import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import canonLogo from '../assets/logo_01.png';
import loginBg from '../assets/background.jpeg';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          'No se pudo iniciar sesión. Verifica tu usuario y contraseña.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#ffffff',
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Panel izquierdo: Imagen con overlay corporativo */}
      <div
        style={{
          position: 'relative',
          flex: '1 1 60%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '48px',
          backgroundColor: '#0f172a',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `url(${loginBg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(3px) saturate(0.8)',
            transform: 'scale(1.04)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, rgba(15, 23, 42, 0.78) 60%, rgba(204, 0, 0, 0.35) 100%)',
          }}
        />

        {/* Marca superior */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <span
            style={{
              display: 'inline-block',
              padding: '6px 12px',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#f8fafc',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            Uso Interno · Canon
          </span>
        </div>

        {/* Texto principal */}
        <div style={{ position: 'relative', zIndex: 1, maxWidth: '480px' }}>
          <h1
            style={{
              margin: '0 0 16px',
              fontSize: '36px',
              lineHeight: 1.15,
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: '-0.02em',
            }}
          >
            PSI Analytics Platform
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '16px',
              lineHeight: 1.6,
              color: 'rgba(241, 245, 249, 0.85)',
            }}
          >
            Monitoreo centralizado de Sell-In, Sell-Out e inventarios para los
            canales de <strong>Retail</strong> y <strong>Photoshop</strong>.
          </p>
        </div>

        {/* Pie */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize: '12px',
            color: 'rgba(226, 232, 240, 0.65)',
          }}
        >
          © {new Date().getFullYear()} Canon Mexicana · Analytics & BI
        </div>
      </div>

      {/* Panel derecho: Formulario limpio */}
      <div
        style={{
          flex: '0 0 460px',
          maxWidth: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 48px',
          backgroundColor: '#ffffff',
          boxShadow: '-10px 0 30px rgba(15, 23, 42, 0.08)',
          zIndex: 2,
        }}
      >
        <form
          onSubmit={handleSubmit}
          style={{ width: '100%', maxWidth: '340px' }}
        >
          <div style={{ marginBottom: '28px' }}>
            <img
              src={canonLogo}
              alt="Canon Logo"
              style={{ height: '32px', marginBottom: '20px', display: 'block' }}
            />
            <h2
              style={{
                margin: 0,
                fontSize: '22px',
                fontWeight: 700,
                color: '#0f172a',
              }}
            >
              Iniciar sesión
            </h2>
            <p
              style={{
                margin: '6px 0 0',
                fontSize: '13px',
                color: '#64748b',
              }}
            >
              Ingresa con tu User ID de Active Directory
            </p>
          </div>

          {error && (
            <div
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '13px',
                marginBottom: '18px',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ marginBottom: '16px' }}>
            <label
              htmlFor="ad-username"
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Usuario
            </label>
            <input
              id="ad-username"
              type="text"
              required
              autoComplete="username"
              placeholder="j0000"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                fontSize: '14px',
                color: '#0f172a',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <label
              htmlFor="ad-password"
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Contraseña
            </label>
            <input
              id="ad-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                fontSize: '14px',
                color: '#0f172a',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#cc0000',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 700,
              cursor: submitting ? 'not-allowed' : 'pointer',
              opacity: submitting ? 0.75 : 1,
              boxShadow: '0 4px 12px rgba(204, 0, 0, 0.25)',
            }}
          >
            {submitting ? 'Validando...' : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
