import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import instrument from "@/features/landing/assets/3d/instrument-hero.webp";
import { auth, resetPassword, useAccount } from "./account";
import "./auth.css";

function PasswordField({ name, label, newPassword, busy }: { name: string; label: string; newPassword: boolean; busy: boolean }) {
  const [visible, setVisible] = useState(false);
  const purpose = name === "confirmPassword" ? "mật khẩu nhập lại" : label.toLocaleLowerCase("vi");
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    <div className="auth-password-control">
      <input id={name} name={name} type={visible ? "text" : "password"}
        autoComplete={newPassword ? "new-password" : "current-password"}
        spellCheck={false} autoCapitalize="none" autoCorrect="off"
        minLength={newPassword ? 8 : undefined} required readOnly={busy} />
      <button type="button" aria-label={`${visible ? "Ẩn" : "Hiện"} ${purpose}`}
        onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  </div>;
}

export function AuthPage({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams();
  const { user } = useAccount();
  const [sentTo, setSentTo] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const title = sentTo ? "Nhập mã" : recovering ? "Đặt lại mật khẩu" : register ? "Đăng ký" : "Đăng nhập";
  const showPassword = recovering ? Boolean(sentTo) : !sentTo;
  const newPassword = register || recovering;
  const destination = params.get("ve") ?? "";
  const back = /^\/(?:thu-vien|luyen\/[a-z0-9-]+)(?:[?#]|$)/.test(destination) ? destination : "/thu-vien";

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | DTLPS`;
    window.scrollTo({ top: 0, behavior: "instant" });
    return () => { document.title = previousTitle; };
  }, [title]);

  if (user) return <Navigate to={back} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || busy) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");
    const displayName = String(values.get("displayName") ?? "").trim();
    if (register && !sentTo) {
      if (!displayName) { setIssue("Nhập tên người dùng."); return; }
      if (password !== values.get("confirmPassword")) { setIssue("Mật khẩu nhập lại chưa khớp."); return; }
    }
    setBusy(true);
    setIssue("");
    setNotice("");
    try {
      if (sentTo) {
        const token = String(values.get("code"));
        if (recovering) {
          await resetPassword(sentTo, token, password);
          setRecovering(false);
          setSentTo("");
          setNotice("Đã đặt mật khẩu. Hãy đăng nhập bằng mật khẩu mới.");
          return;
        }
        const { error } = await auth.verifyOtp({ email: sentTo, token, type: "email" });
        if (error) throw error;
      } else if (recovering) {
        const { error } = await auth.resetPasswordForEmail(email);
        if (error) throw error;
        setSentTo(email);
      } else if (register) {
        const { data, error } = await auth.signUp({ email, password, options: { data: { display_name: displayName } } });
        if (error) throw error;
        if (!data.session) setSentTo(email);
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error?.code === "email_not_confirmed") {
          setSentTo(email);
        } else if (error) {
          throw error;
        }
      }
    } catch {
      setIssue(sentTo
        ? recovering ? "Chưa đặt lại được mật khẩu. Kiểm tra mã và mật khẩu mới hoặc gửi lại mã."
          : "Không xác nhận được mã. Hãy nhập mã mới nhất trong email."
        : recovering ? "Chưa gửi được mã. Hãy thử lại."
          : register ? "Chưa đăng ký được. Kiểm tra email và mật khẩu rồi thử lại."
            : "Chưa đăng nhập được. Kiểm tra email và mật khẩu.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!auth || !sentTo || busy) return;
    setBusy(true);
    setIssue("");
    setNotice("");
    try {
      const { error } = recovering
        ? await auth.resetPasswordForEmail(sentTo)
        : await auth.resend({ type: "signup", email: sentTo });
      if (error) throw error;
      setNotice("Đã gửi mã mới. Kiểm tra hộp thư.");
    } catch {
      setIssue("Chưa gửi được mã mới. Đợi một lát rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-art">
        <Link className="auth-brand" to="/" aria-label="DTLPS, về trang giới thiệu">
          <img src={`${import.meta.env.BASE_URL}bridges-logo.png`} width={192} height={140} alt="" />
          DTLPS
        </Link>
        <img className="auth-instrument" src={instrument} width={1200} height={900} alt="" />
      </div>
      <main className="auth-main">
        <div className="auth-content">
          <Link to="/" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Về trang chủ</Link>
          <h1>{title}</h1>
          <p>{sentTo ? `Nhập mã 6 chữ số gửi đến ${sentTo}.`
            : recovering ? "Nhập email để nhận mã đặt lại mật khẩu."
              : register ? "Tạo tài khoản, sau đó xác nhận email." : "Dùng email và mật khẩu DTLPS để mở thư viện."}</p>
          {(!auth || notice || issue) && <p className="auth-preview" role={issue ? "alert" : "status"}>
            {issue || notice || "Dịch vụ đăng nhập chưa được cấu hình."}
          </p>}
          <form key={title} className="auth-form" onSubmit={submit} onInput={() => setIssue("")}>
            {register && !sentTo && <label className="field">Tên người dùng
              <input name="displayName" autoComplete="nickname" maxLength={80} required readOnly={busy} />
            </label>}
            {!sentTo && <label className="field">Email
              <input type="email" name="email" autoComplete="username" placeholder="ban@gmail.com" maxLength={254}
                required readOnly={busy} />
            </label>}
            {sentTo && <label className="field">Mã xác nhận
              <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                pattern="[0-9]{6}" required readOnly={busy} />
            </label>}
            {showPassword && <PasswordField name="password" label={recovering ? "Mật khẩu mới" : "Mật khẩu DTLPS"}
              newPassword={newPassword} busy={busy} />}
            {register && !sentTo && <PasswordField name="confirmPassword" label="Nhập lại mật khẩu" newPassword busy={busy} />}
            <button type="submit" className="button primary" disabled={!auth || busy}>
              {showPassword ? <LockKeyhole size={17} aria-hidden="true" /> : <Mail size={17} aria-hidden="true" />}
              {busy ? "Đang xử lý…" : sentTo ? recovering ? "Lưu mật khẩu" : "Xác nhận mã"
                : recovering || register ? "Gửi mã xác nhận" : "Đăng nhập"}
            </button>
            {sentTo && <button type="button" className="button secondary" disabled={busy} onClick={resend}>Gửi lại mã</button>}
            {!register && !recovering && !sentTo && <button type="button" className="button secondary" disabled={busy}
              onClick={() => { setRecovering(true); setIssue(""); setNotice(""); }}>Đặt lại mật khẩu</button>}
          </form>
          {(sentTo || recovering) ? <button type="button" className="button secondary" disabled={busy}
            onClick={() => { setSentTo(""); setRecovering(false); setIssue(""); setNotice(""); }}>
            {register ? "Đổi email" : "Quay lại đăng nhập"}
          </button> : <p className="auth-switch">
            {register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link to={{ pathname: register ? "/dang-nhap" : "/dang-ky", search: params.toString() }}>{register ? "Đăng nhập" : "Đăng ký"}</Link>
          </p>}
        </div>
      </main>
    </div>
  );
}
