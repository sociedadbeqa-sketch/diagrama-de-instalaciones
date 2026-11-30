import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';

// ============================================================================
// CONTROL DE ACCESO
// Inicio de sesión con Google o correo y contraseña. Solo pasan los usuarios
// que existen en la colección `usuarios_autorizados/{uid}` de Firestore.
// La protección real la aplican las reglas de Firestore (ver firestore.rules).
// ============================================================================

const ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/email-already-in-use': 'Ese correo ya tiene una cuenta. Inicia sesión.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase (Authentication > Settings).',
  'custom/need-email': 'Escribe tu correo y vuelve a presionar la opción.',
};
const errorText = (e: unknown) => ERRORS[(e as { code?: string })?.code ?? ''] ?? 'No se pudo iniciar sesión. Intenta nuevamente.';

const page: CSSProperties = { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b2545', fontFamily: "'Inter', system-ui, sans-serif", padding: 16 };
const box: CSSProperties = { background: '#fff', borderRadius: 14, padding: 28, width: '100%', maxWidth: 380, boxShadow: '0 10px 40px rgba(0,0,0,.35)' };
const input: CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, marginBottom: 10 };
const btn: CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 8, border: 'none', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
const link: CSSProperties = { background: 'none', border: 'none', color: '#1c7293', cursor: 'pointer', fontSize: 13, padding: 0 };

export default function AccessGate({ children }: { children: (user: User) => ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!auth || !db) {
      setChecking(false);
      return;
    }
    const firestore = db;
    return onAuthStateChanged(auth, async (u) => {
      if (u?.isAnonymous) {
        await signOut(auth!); // sesiones anónimas antiguas: ya no se aceptan
        return;
      }
      setUser(u);
      setAuthorized(null);
      if (u) {
        try {
          const snap = await getDoc(doc(firestore, 'usuarios_autorizados', u.uid));
          setAuthorized(snap.exists());
        } catch {
          setAuthorized(false);
        }
      }
      setChecking(false);
    });
  }, []);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const loginGoogle = () => run(() => signInWithPopup(auth!, new GoogleAuthProvider()));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() =>
      mode === 'login'
        ? signInWithEmailAndPassword(auth!, email.trim(), password)
        : createUserWithEmailAndPassword(auth!, email.trim(), password),
    );
  };
  const resetPass = () =>
    run(async () => {
      if (!email.trim()) throw { code: 'custom/need-email' };
      await sendPasswordResetEmail(auth!, email.trim());
      setMsg('Te enviamos un correo para restablecer la contraseña.');
    });

  if (!auth || !db) return <div style={page}><div style={box}>Firebase no está configurado en este entorno.</div></div>;
  if (checking || (user && authorized === null)) return <div style={page}><div style={{ ...box, textAlign: 'center' }}>Verificando acceso…</div></div>;

  if (!user) {
    return (
      <div style={page}>
        <div style={box}>
          <h2 style={{ margin: '0 0 4px', color: '#0b2545' }}>Diagrama de Instalaciones</h2>
          <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 14 }}>Acceso solo para usuarios autorizados</p>
          <button style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#0b2545', marginBottom: 14 }} onClick={loginGoogle} disabled={busy}>
            Continuar con Google
          </button>
          <form onSubmit={submit}>
            <input style={input} type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            <input style={input} type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
            <button style={{ ...btn, background: '#1c7293', color: '#fff' }} type="submit" disabled={busy}>
              {mode === 'login' ? 'Entrar' : 'Crear cuenta'}
            </button>
          </form>
          {msg && <p style={{ color: '#b45309', fontSize: 13, margin: '12px 0 0' }}>{msg}</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
            <button style={link} onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg(''); }}>
              {mode === 'login' ? 'Crear cuenta' : 'Ya tengo cuenta'}
            </button>
            <button style={link} onClick={resetPass}>Olvidé mi contraseña</button>
          </div>
        </div>
      </div>
    );
  }

  if (authorized === false) {
    return (
      <div style={page}>
        <div style={box}>
          <h2 style={{ margin: '0 0 8px', color: '#0b2545' }}>Acceso pendiente</h2>
          <p style={{ color: '#475569', fontSize: 14 }}>Tu cuenta aún no está autorizada. Envía estos datos al administrador:</p>
          <p style={{ fontSize: 13, margin: '8px 0' }}><b>Correo:</b> {user.email}</p>
          <p style={{ fontSize: 13, wordBreak: 'break-all', margin: '8px 0 16px' }}><b>UID:</b> {user.uid}</p>
          <button style={{ ...btn, background: '#1c7293', color: '#fff', marginBottom: 8 }} onClick={() => navigator.clipboard?.writeText(user.uid)}>Copiar UID</button>
          <button style={{ ...btn, background: '#e2e8f0', color: '#0b2545' }} onClick={() => signOut(auth!)}>Cerrar sesión</button>
        </div>
      </div>
    );
  }

  return (
    <>
      {children(user)}
      <div style={{ position: 'fixed', left: 8, bottom: 8, zIndex: 60, background: 'rgba(11,37,69,.9)', color: '#fff', fontSize: 12, padding: '6px 10px', borderRadius: 8, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span>{user.email}</span>
        <button style={{ background: '#e4572e', color: '#fff', border: 'none', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontSize: 12 }} onClick={() => signOut(auth!)}>
          Cerrar sesión
        </button>
      </div>
    </>
  );
}
