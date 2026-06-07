/* global React */
const { useState, useEffect, useRef, useCallback } = React;

/* ───────────────────────── Icons ───────────────────────── */
const I = {
  mark: (p) => (
    <svg viewBox="0 0 120 120" {...p}>
      <g transform="translate(12,0) skewX(-13)" fill="currentColor">
        <rect x="14" y="64" width="22" height="32" rx="7" />
        <rect x="44" y="44" width="22" height="52" rx="7" />
        <rect x="74" y="24" width="22" height="72" rx="7" />
      </g>
    </svg>
  ),
  eye: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>),
  eyeoff: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 3l18 18" /><path d="M10.6 5.2A9.9 9.9 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.3 4.1" /><path d="M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4.4-1" /><path d="M9.5 9.5a3 3 0 0 0 4.2 4.2" /></svg>),
  check: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 13l4 4L19 7" /></svg>),
  alert: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>),
  login: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /></svg>),
  arrow: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>),
  sun: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>),
  moon: (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>),
  google: (p) => (<svg viewBox="0 0 24 24" {...p}><path fill="#4285F4" d="M22.5 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.2-4.8 3.2-7.9Z" /><path fill="#34A853" d="M12 23c2.9 0 5.4-1 7.2-2.6l-3.6-2.7c-1 .7-2.3 1-3.6 1-2.8 0-5.1-1.9-6-4.4H2.3v2.8A11 11 0 0 0 12 23Z" /><path fill="#FBBC05" d="M6 14.3a6.6 6.6 0 0 1 0-4.2V7.3H2.3a11 11 0 0 0 0 9.8L6 14.3Z" /><path fill="#EA4335" d="M12 5.5c1.6 0 3 .5 4.1 1.6l3.1-3.1A11 11 0 0 0 12 1 11 11 0 0 0 2.3 7.3L6 10.1c.9-2.6 3.2-4.6 6-4.6Z" /></svg>),
  apple: (p) => (<svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M16.4 12.6c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.3.8-.7 0-1.7-.8-2.8-.8-1.4 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.6.7 2.8.7c1.2 0 1.9-1 2.6-2 .8-1.2 1.2-2.3 1.2-2.4-.1 0-2.3-.9-2.3-3.6ZM14.3 5.8c.6-.7 1-1.7.9-2.8-.9.1-1.9.6-2.5 1.3-.6.6-1 1.7-.9 2.7 1 .1 2-.5 2.5-1.2Z" /></svg>),
};

/* ───────────────────────── Live chart ───────────────────────── */
function Spark() {
  const shopee = "0,78 40,69 80,61 120,49 160,45 200,32 240,29 280,17 320,9";
  const insta  = "0,85 40,81 80,77 120,72 160,67 200,63 240,58 280,53 320,49";
  const area = "M0,78 40,69 80,61 120,49 160,45 200,32 240,29 280,17 320,9 L320,96 L0,96 Z";
  return (
    <svg className="spark" viewBox="0 0 320 96" preserveAspectRatio="none">
      <defs>
        <linearGradient id="gradA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00E599" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#00E599" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="area-a" d={area} />
      <polyline className="line-b" points={insta} pathLength="1" />
      <polyline className="line-a" points={shopee} pathLength="1" />
      <circle className="dot-live" cx="320" cy="9" r="4.5" />
    </svg>
  );
}

/* ───────────────────────── Field ───────────────────────── */
function Field({ id, label, type = "text", value, onChange, placeholder, autoComplete, error, valid, tail, hasEye, inputRef, onBlur, tabIndex }) {
  return (
    <div className={`field ${hasEye ? "has-eye" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="inwrap">
        <input
          id={id} ref={inputRef} type={type} value={value}
          onChange={onChange} onBlur={onBlur}
          placeholder={placeholder} autoComplete={autoComplete} tabIndex={tabIndex}
          className={`input ${tail || hasEye ? "has-tail" : ""} ${error ? "invalid" : ""} ${valid && !error ? "valid" : ""}`}
        />
        <span className={`valid-tick ${valid && !error ? "show" : ""}`}><I.check /></span>
        {tail}
      </div>
      <div className={`err-msg ${error ? "show" : ""}`}>
        <I.alert />{error}
      </div>
    </div>
  );
}

/* ───────────────────────── Strength ───────────────────────── */
function scorePassword(pw) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}
const STRENGTH = [
  { lvl: "", color: "var(--border)", hint: "" },
  { lvl: "Fraca", color: "#E0564A", hint: "Use 8+ caracteres" },
  { lvl: "Razoável", color: "#E0A23A", hint: "Adicione números" },
  { lvl: "Boa", color: "#5BC98A", hint: "Quase lá" },
  { lvl: "Forte", color: "var(--green-600)", hint: "Senha excelente" },
];
function Strength({ pw, show }) {
  const score = scorePassword(pw);
  const cfg = STRENGTH[score];
  return (
    <div className={`strength ${show ? "show" : ""}`}>
      <div className="strength-bars">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ background: i < score ? cfg.color : "var(--border)" }} />
        ))}
      </div>
      <div className="strength-meta">
        <span className="lvl" style={{ color: score ? cfg.color : "var(--text-faint)" }}>{cfg.lvl || "—"}</span>
        <span className="hint">{cfg.hint}</span>
      </div>
    </div>
  );
}

/* ───────────────────────── App ───────────────────────── */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const THEME_KEY = "fs_auth_theme";

function App() {
  const [mode, setMode] = useState("login"); // login | register
  const [theme, setTheme] = useState("light");
  const [entered, setEntered] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(false);

  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState("idle"); // idle | loading | success
  const [banner, setBanner] = useState("");
  const [shakeKey, setShakeKey] = useState(0);

  const cardRef = useRef(null);
  const emailRef = useRef(null);
  const isReg = mode === "register";

  /* theme init + persist */
  useEffect(() => {
    let t = "light";
    try { t = localStorage.getItem(THEME_KEY) || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch {}
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
  }, []);
  const toggleTheme = () => {
    setTheme((p) => {
      const n = p === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", n);
      try { localStorage.setItem(THEME_KEY, n); } catch {}
      return n;
    });
  };

  /* entrance */
  useEffect(() => {
    const t = requestAnimationFrame(() => setEntered(true));
    setTimeout(() => emailRef.current?.focus(), 700);
    return () => cancelAnimationFrame(t);
  }, []);

  /* validation */
  const errors = {
    name: isReg && touched.name && !name.trim() ? "Informe seu nome" : "",
    email: touched.email && email && !EMAIL_RE.test(email) ? "Email inválido" : (touched.email && !email ? "Informe seu email" : ""),
    pw: touched.pw && !pw ? "Informe a senha" : (isReg && touched.pw && scorePassword(pw) < 2 ? "Senha muito fraca" : ""),
    confirm: isReg && touched.confirm && confirm !== pw ? "As senhas não conferem" : "",
  };
  const valid = {
    name: isReg && name.trim().length > 1,
    email: EMAIL_RE.test(email),
    pw: isReg ? scorePassword(pw) >= 2 : pw.length > 0,
    confirm: isReg && confirm.length > 0 && confirm === pw,
  };

  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setBanner("");
    setStatus("idle");
    setTouched({});
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (status !== "idle") return;
    const fieldsToCheck = isReg ? ["name", "email", "pw", "confirm"] : ["email", "pw"];
    setTouched(Object.fromEntries(fieldsToCheck.map((f) => [f, true])));

    // recompute synchronously
    const ok =
      EMAIL_RE.test(email) &&
      (isReg ? (name.trim().length > 1 && scorePassword(pw) >= 2 && confirm === pw) : pw.length > 0);

    if (!ok) {
      setShakeKey((k) => k + 1);
      setBanner(isReg ? "Revise os campos destacados para continuar." : "Verifique seu email e senha.");
      return;
    }
    setBanner("");
    setStatus("loading");
    setTimeout(() => {
      setStatus("success");
      setTimeout(() => setStatus("idle"), 2200);
    }, 1500);
  };

  const mark = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  const eyeBtn = (
    <button type="button" className="tail-btn" tabIndex={-1}
      onClick={() => setShowPw((s) => !s)}
      aria-label={showPw ? "Esconder senha" : "Mostrar senha"}>
      {showPw ? <I.eyeoff /> : <I.eye />}
    </button>
  );

  const submitLabel = isReg ? "Criar conta" : "Entrar";

  return (
    <div className={`auth ${entered ? "is-entered" : ""}`}>
      {/* ============ LEFT — brand / data ============ */}
      <aside className="brandside">
        <div className="aurora" aria-hidden="true" />
        <div className="grid-bg" aria-hidden="true" />

        <div className="brand-row reveal-l" style={{ transitionDelay: "0.05s" }}>
          <I.mark className="mk" />
          <span className="wm">Fast<span className="soft">Shopping</span></span>
        </div>

        <div className="brand-mid">
          <div>
            <p className="eyebrow reveal-l" style={{ transitionDelay: "0.15s", marginBottom: 16 }}>Painel administrativo</p>
            <h2 className="headline reveal-l" style={{ transitionDelay: "0.22s" }}>
              O sistema operacional do <span className="hl">lucro</span>.
            </h2>
            <p className="sub reveal-l" style={{ transitionDelay: "0.3s" }}>
              Pagamentos, campanhas e canais num só lugar — devolvidos em forma de decisão.
            </p>
          </div>

          <div className="glasscard reveal-l" style={{ transitionDelay: "0.42s" }}>
            <div className="gc-head">
              <div>
                <div className="gc-label">Receita · últimos 30 dias</div>
                <div className="gc-value">R$ 184.920</div>
                <div className="gc-delta"><I.arrow style={{ width: 13, height: 13, transform: "rotate(-45deg)" }} />+12,4% vs. período anterior</div>
              </div>
              <span className="gc-chip"><span className="dot" />ao vivo</span>
            </div>
            <Spark />
          </div>

          <div className="kpi-row reveal-l" style={{ transitionDelay: "0.52s" }}>
            <div className="kpi"><div className="k-label">Margem</div><div className="k-value">28,6%</div><div className="k-delta">▲ 3,1pp</div></div>
            <div className="kpi"><div className="k-label">Ticket médio</div><div className="k-value">R$ 142</div><div className="k-delta down">▼ 1,8%</div></div>
            <div className="kpi"><div className="k-label">Pedidos</div><div className="k-value">1.302</div><div className="k-delta">▲ 9,7%</div></div>
          </div>
        </div>

        <div className="brand-foot reveal-l" style={{ transitionDelay: "0.62s" }}>
          <p className="quote">"Cada número tem um próximo passo."</p>
          <span className="meta">v2.0 · 2026</span>
        </div>
      </aside>

      {/* ============ RIGHT — form ============ */}
      <main className="formside">
        <button className="theme-toggle reveal" style={{ transitionDelay: "0.2s" }} onClick={toggleTheme} aria-label="Alternar tema">
          {theme === "light" ? <I.moon /> : <I.sun />}
        </button>

        <div className="formwrap">
          <div className={`seg ${isReg ? "register" : ""} reveal`} style={{ transitionDelay: "0.1s" }} role="tablist">
            <span className="seg-thumb" />
            <button className={!isReg ? "active" : ""} onClick={() => switchMode("login")} role="tab" aria-selected={!isReg}>Entrar</button>
            <button className={isReg ? "active" : ""} onClick={() => switchMode("register")} role="tab" aria-selected={isReg}>Criar conta</button>
          </div>

          <div className="head reveal" style={{ transitionDelay: "0.18s" }}>
            <h1 key={mode + "-h"} className="swap">{isReg ? "Comece em minutos" : "Acesse sua operação"}</h1>
            <p key={mode + "-p"} className="swap">{isReg ? "Crie sua conta e conecte sua primeira loja." : "Gestão direta, segura e pronta para vender mais."}</p>
          </div>

          <div className="reveal" style={{ transitionDelay: "0.26s" }}>
            <div className="social">
              <button type="button" className="social-btn"><I.google />Google</button>
              <button type="button" className="social-btn"><I.apple />Apple</button>
            </div>
            <div className="divider"><span>ou com email</span></div>
          </div>

          {banner && (
            <div className="banner swap"><I.alert />{banner}</div>
          )}

          <form onSubmit={onSubmit} noValidate key={shakeKey} className={shakeKey ? "" : ""}>
            <div className={`fields reveal ${shakeKey ? "shake" : ""}`} style={{ transitionDelay: "0.32s" }}>
              {/* name (register only) */}
              <div className={`collapse ${isReg ? "open" : ""}`}>
                <div className="collapse-inner">
                  <div style={{ paddingBottom: 16 }}>
                    <Field id="name" label="Nome completo" value={name}
                      onChange={(e) => setName(e.target.value)} onBlur={mark("name")}
                      placeholder="Ana Souza" autoComplete="name" tabIndex={1}
                      error={errors.name} valid={valid.name} />
                  </div>
                </div>
              </div>

              <Field id="email" label="Email" type="email" value={email} inputRef={emailRef}
                onChange={(e) => setEmail(e.target.value)} onBlur={mark("email")}
                placeholder="admin@fastshopping.com.br" autoComplete="email" tabIndex={2}
                error={errors.email} valid={valid.email} />

              <div>
                <Field id="password" label="Senha" type={showPw ? "text" : "password"} value={pw}
                  onChange={(e) => setPw(e.target.value)} onBlur={mark("pw")}
                  placeholder={isReg ? "Crie uma senha forte" : "Sua senha"} hasEye tail={eyeBtn}
                  autoComplete={isReg ? "new-password" : "current-password"} tabIndex={3}
                  error={errors.pw} valid={valid.pw} />
                <Strength pw={pw} show={isReg} />
              </div>

              {/* confirm (register only) */}
              <div className={`collapse ${isReg ? "open" : ""}`}>
                <div className="collapse-inner">
                  <div style={{ paddingTop: 0 }}>
                    <Field id="confirm" label="Confirmar senha" type={showPw ? "text" : "password"} value={confirm}
                      onChange={(e) => setConfirm(e.target.value)} onBlur={mark("confirm")}
                      placeholder="Repita a senha" autoComplete="new-password" tabIndex={4}
                      error={errors.confirm} valid={valid.confirm} />
                  </div>
                </div>
              </div>
            </div>

            {/* remember + forgot (login only) */}
            <div className={`collapse ${!isReg ? "open" : ""}`}>
              <div className="collapse-inner">
                <div className="row-between reveal" style={{ transitionDelay: "0.4s", paddingTop: 16 }}>
                  <label className="checkbox">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} tabIndex={5} />
                    <span className="box"><I.check /></span>
                    <span className="lbl">Lembrar-me</span>
                  </label>
                  <a className="link" href="#" onClick={(e) => e.preventDefault()}>Esqueceu a senha?</a>
                </div>
              </div>
            </div>

            <button type="submit"
              className={`submit ${status === "loading" ? "loading" : ""} ${status === "success" ? "success" : ""}`}
              disabled={status !== "idle"} tabIndex={6}>
              {status === "idle" && (<span className="s-label">{isReg ? <I.arrow /> : <I.login />}{submitLabel}</span>)}
              {status === "loading" && (<span className="s-label"><span className="spinner" />{isReg ? "Criando..." : "Entrando..."}</span>)}
              {status === "success" && (<span className="s-label"><I.check className="check-pop" />{isReg ? "Conta criada!" : "Bem-vindo de volta!"}</span>)}
            </button>
          </form>

          <p className="foot-note reveal" style={{ transitionDelay: "0.5s" }}>
            {isReg
              ? "Ao criar a conta você concorda com os Termos e a Política de Privacidade."
              : "FastShopping © 2026 — Plataforma de e-commerce"}
          </p>
        </div>
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
