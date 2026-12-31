import { api } from "./api";
import { useEffect, useRef, useState } from "react";
import { UserRound, X, MailCheck, ArrowRight } from "lucide-react";

const primary = "flex w-full items-center justify-center gap-2 rounded-full bg-[#050865] px-5 py-3 font-semibold text-white hover:bg-[#087953] disabled:opacity-60";
const field = "mt-2 mb-4 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:outline-2 focus:outline-emerald-700";

export default function CustomerLogin() {
  const [enabled,setEnabled]=useState(null);
  const dialog = useRef(null);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState("");

  const checkId = useRef(0);
  function refreshSession() {
    const id = ++checkId.current;
    api("me").then(data => {
      if (id !== checkId.current) return;
      setUser(data.user);
      setEnabled(data.loginEnabled);
    }).catch(() => {
      if (id === checkId.current) setEnabled(false);
    });
  }

  useEffect(() => {
    refreshSession();
    const recheck = () => {
      if (!dialog.current?.open) refreshSession();
    };
    window.addEventListener("focus", recheck);
    return () => {
      ++checkId.current;
      window.removeEventListener("focus", recheck);
    };
  }, []);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  async function run(action) {
    if (busy || (!enabled && action !== "logout")) return;
    setError("");
    setNotice("");
    ++checkId.current;
    setBusy(true);
    try {
      if (action === "logout") {
        await api("logout",{});
        setUser(null); if (window.location.pathname==="/admin") window.location.replace("/");
        setSeconds(0);
        dialog.current?.close();
      } else if (action === "send") {
        const address = email.trim();
        await api("send",{email:address});
        setEmail(address);
        setCode("");
        setSent(true);
        setSeconds(60);
        setNotice("Check your inbox and spam folder for a new code.");
      } else {
        const data=await api("verify",{email,code});
        setUser(data.user);
        if (/^\/(admin|dashboard)\/?$/i.test(location.pathname)) location.reload();
        else if (!data.user.admin) location.assign("/dashboard");
        setEmail("");
        setCode("");
        setNotice("");
        setSent(false);
      }
    } catch (err) {
      setError(err?.status === 429 ? "Too many requests. Please wait before trying again."
        : action === "verify" ? "Could not verify this code. Check the latest email or request a new code."
        : action === "logout" ? "Could not sign out. Check your connection and try again."
        : "Could not send a code. Check your email address and connection, then try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" aria-haspopup="dialog" aria-label={user ? "My account" : "Customer login"}
      onClick={() => {
        if (!busy && !sent) {
          setEnabled(null);
          refreshSession();
        }
        dialog.current.showModal();
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#050865]/30 px-3 py-2.5 text-sm font-semibold text-[#050865] hover:bg-white lg:px-4">
      <UserRound size={17} aria-hidden="true" />
      <span className="max-[370px]:sr-only">{enabled === null ? "Account…" : user ? "Account" : <><span className="hidden lg:inline">Customer </span>Login</>}</span>
    </button>
    <dialog ref={dialog} aria-labelledby="customer-title" onClose={() => { setCode(""); setError(""); }}
      className="fixed inset-0 m-auto w-[min(92vw,430px)] max-h-[90dvh] overflow-auto rounded-3xl bg-white p-0 text-slate-700 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <div className="relative bg-gradient-to-b from-[#eafff4] to-white px-6 pt-8 pb-5 sm:px-8">
        <button type="button" aria-label="Close login" onClick={() => dialog.current.close()}
          className="absolute top-4 right-4 rounded-full p-2 text-[#050865] hover:bg-white"><X size={20}/></button>
        <div className="mb-6 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-800">
          <img width="34" height="34" className="rounded-full" src="/optimedia_logo.jpeg" alt=""/> OptiMedia Solutions
        </div>
        <h2 id="customer-title" className="text-3xl font-bold tracking-tight text-[#050865]">
          {user ? "My account" : sent ? "Check your email" : "Customer login"}
        </h2>
      </div>
      <div className="px-6 pb-8 sm:px-8">
        {enabled===null ? <p>Checking account…</p> : !enabled && !user ? <p role="status">Login is temporarily unavailable. Please contact OptiMedia for help.</p>
        : user ? <>
          <p className="flex items-center gap-2 text-sm text-emerald-800"><MailCheck size={18}/> Signed in as</p>
          <p className="mt-2 mb-6 break-all font-semibold text-slate-900">{user.email}</p>
          <a href="/dashboard" className="block text-center text-emerald-800 font-semibold mb-5">Open dashboard</a>
          {user.admin && <a href="/admin" className="block text-center text-emerald-800 font-semibold mb-5">Open admin panel</a>}
          <button className={primary} disabled={busy} onClick={() => run("logout")}>{busy ? "Signing out…" : "Sign out"}</button>
        </> : <form onSubmit={e => { e.preventDefault(); run(sent ? "verify" : "send"); }}>
          <p className="mb-5 text-sm leading-relaxed">{sent ? <>Enter the 8-digit code within 10 minutes. We sent it to <strong className="break-all">{email}</strong>.</> :
            "Sign in with a one-time email code. New here? We'll create your account when you verify your email."}</p>
          {sent ? <label className="text-sm font-semibold">Verification code
            <input key="code" className={field+" tracking-widest"} required inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{8}" maxLength={8} value={code} onChange={e => setCode(e.target.value.replace(/\D/g,""))}/>
          </label> : <label className="text-sm font-semibold">Email address
            <input key="email" className={field} required type="email" autoComplete="email" maxLength={254}
              placeholder="you@example.com" disabled={busy} value={email} onChange={e => setEmail(e.target.value)}/>
          </label>}
          <button className={primary} disabled={busy} type="submit">{busy ? "Please wait…" : sent ? "Verify & sign in" : "Send login code"}<ArrowRight size={17}/></button>
          {sent && <div className="mt-5 flex justify-between gap-3 text-sm font-semibold text-emerald-800">
            <button type="button" disabled={busy} onClick={() => {setSent(false); setError(""); setNotice(""); setCode("");}}>Change email</button>
            <button type="button" disabled={busy || seconds>0} className="disabled:text-slate-500" onClick={() => run("send")}>{seconds ? 'Resend in '+seconds+'s' : 'Resend code'}</button>
          </div>}
          <p className="mt-3 text-sm" role="status">{notice}</p>
        </form>}
        {error && <p className="mt-3 text-sm text-rose-800" role="alert">{error}</p>}
      </div>
    </dialog>
  </>;
}
