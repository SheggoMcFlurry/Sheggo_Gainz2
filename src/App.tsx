import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabaseClient';
import FitnessApp from './FitnessApp';

export default function App() {
  const [session, setSession] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCheckingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setErrorMsg(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setInfoMsg(
          'Account erstellt. Falls Supabase Email-Bestätigung aktiv ist, prüfe dein Postfach und bestätige die Adresse, bevor du dich anmeldest.'
        );
        setMode('login');
      }
    }
    setSubmitting(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Lade…
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center font-black text-white text-lg tracking-wider shadow-lg shadow-indigo-600/20">
              SG
            </div>
            <div>
              <h1 className="font-bold text-base leading-none text-white">Sheggo Gainz</h1>
              <span className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">
                {mode === 'login' ? 'Anmelden' : 'Account erstellen'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                E-Mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-800 text-white text-sm px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500"
                placeholder="du@example.com"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                Passwort
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-800 text-white text-sm px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500"
                placeholder="mindestens 6 Zeichen"
              />
            </div>

            {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
            {infoMsg && <p className="text-xs text-emerald-400">{infoMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-sm text-white font-bold rounded-xl transition disabled:opacity-50"
            >
              {submitting ? 'Bitte warten…' : mode === 'login' ? 'Anmelden' : 'Account erstellen'}
            </button>
          </form>

          <button
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className="w-full mt-4 text-[11px] text-slate-400 hover:text-slate-200 transition"
          >
            {mode === 'login' ? 'Noch keinen Account? Registrieren' : 'Schon registriert? Anmelden'}
          </button>
        </div>
      </div>
    );
  }

  return <FitnessApp userId={session.user.id} onLogout={handleLogout} />;
}
