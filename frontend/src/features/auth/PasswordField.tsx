import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({ name, label, newPassword, busy }: { name: string; label: string; newPassword: boolean; busy: boolean }) {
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
