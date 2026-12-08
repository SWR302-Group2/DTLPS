import { useState, type FormEvent } from "react";
import { auth, useAccount } from "./account";
import { PasswordField } from "./PasswordField";
import "./auth.css";

type Action = "profile" | "password" | "logout";

export function AccountPage() {
  const { user } = useAccount();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ action: Action; text: string; error: boolean }>();
  if (!user || !auth) return null;
  const client = auth;
  const { display_name: name, bio } = user.user_metadata;

  function showFeedback(action: Action) {
    if (feedback?.action !== action) return null;
    return <p className="account-feedback" role={feedback.error ? "alert" : "status"}>{feedback.text}</p>;
  }

  async function save(event: FormEvent<HTMLFormElement>, action: "profile" | "password") {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const displayName = String(values.get("displayName") ?? "").trim();
    const password = String(values.get("password") ?? "");
    const changingPassword = action === "password";
    if (!changingPassword && !displayName) {
      setFeedback({ action, error: true, text: "Nhập tên người dùng." });
      return;
    }
    if (changingPassword && password !== values.get("confirmPassword")) {
      setFeedback({ action, error: true, text: "Mật khẩu nhập lại chưa khớp." });
      return;
    }
    setBusy(true);
    setFeedback(undefined);
    try {
      const { error } = await client.updateUser(changingPassword
        ? { password, current_password: String(values.get("currentPassword") ?? "") }
        : { data: { display_name: displayName, bio: String(values.get("bio") ?? "").trim() } });
      if (error) {
        const text = error.code === "current_password_invalid"
          ? "Mật khẩu hiện tại chưa đúng."
          : error.code === "same_password"
            ? "Hãy dùng mật khẩu mới khác mật khẩu hiện tại."
            : error.code === "weak_password"
              ? "Mật khẩu mới quá yếu. Hãy chọn mật khẩu khác."
              : changingPassword ? "Chưa đổi được mật khẩu. Hãy thử lại." : "Chưa lưu được trang cá nhân. Hãy thử lại.";
        setFeedback({ action, error: true, text });
        return;
      }
      if (changingPassword) form.reset();
      setFeedback({ action, error: false, text: changingPassword ? "Đã đổi mật khẩu." : "Đã lưu trang cá nhân." });
    } catch {
      setFeedback({ action, error: true, text: "Không kết nối được với máy chủ. Hãy thử lại." });
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      const { error } = await client.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setFeedback({ action: "logout", error: true, text: "Chưa đăng xuất được. Hãy thử lại." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-narrow">
      <header className="page-intro button-row account-heading">
        <h1>Cài đặt tài khoản</h1>
        <button className="button secondary" type="button" onClick={signOut} disabled={busy}>Đăng xuất</button>
      </header>
      {showFeedback("logout")}
      <div className="account-forms" key={user.id}>
        <section className="panel" aria-labelledby="profile-title">
          <h2 id="profile-title">Trang cá nhân</h2>
          <form className="auth-form" onSubmit={(event) => save(event, "profile")}>
            <label className="field">Email đăng nhập<input type="email" value={user.email ?? ""} readOnly /></label>
            <label className="field">Tên người dùng
              <input name="displayName" autoComplete="nickname" defaultValue={typeof name === "string" ? name : ""}
                maxLength={80} required readOnly={busy} />
            </label>
            <label className="field">Giới thiệu bản thân
              <textarea name="bio" defaultValue={typeof bio === "string" ? bio : ""} maxLength={160} rows={3} readOnly={busy} />
            </label>
            {showFeedback("profile")}
            <button className="button primary" type="submit" disabled={busy}>Lưu trang cá nhân</button>
          </form>
        </section>
        <section className="panel" aria-labelledby="password-title">
          <h2 id="password-title">Đổi mật khẩu</h2>
          <form className="auth-form" onSubmit={(event) => save(event, "password")}>
            <PasswordField name="currentPassword" label="Mật khẩu hiện tại" newPassword={false} busy={busy} />
            <PasswordField name="password" label="Mật khẩu mới" newPassword busy={busy} />
            <PasswordField name="confirmPassword" label="Nhập lại mật khẩu mới" newPassword busy={busy} />
            {showFeedback("password")}
            <button className="button primary" type="submit" disabled={busy}>Lưu mật khẩu</button>
          </form>
        </section>
      </div>
    </div>
  );
}
