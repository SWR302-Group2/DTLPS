import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail } from "lucide-react";
import instrument from "@/features/landing/assets/3d/instrument-hero.webp";
import "./auth.css";

export function AuthPage({ register = false }: { register?: boolean }) {
  const [submitted, setSubmitted] = useState(false);
  const title = register ? "Đăng ký" : "Đăng nhập";

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | DTLPS`;
    window.scrollTo({ top: 0, behavior: "instant" });
    return () => { document.title = previousTitle; };
  }, [title]);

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
          <Link to="/thu-vien" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Về thư viện</Link>
          <h1>{title}</h1>
          <p>{register ? "Nhập email để nhận liên kết tạo tài khoản." : "Nhập email để nhận liên kết đăng nhập."}</p>
          <p className="auth-preview" role="status">{submitted
            ? "Email hợp lệ. Bản xem trước chưa gửi liên kết."
            : "Bản xem trước. Dùng email mẫu để thử."}</p>
          <form className="auth-form" onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
          }}>
            <label className="field">Email
              <input type="email" name="email" autoComplete="email" placeholder="ban@example.com" maxLength={254}
                required onInput={() => setSubmitted(false)} />
            </label>
            <button type="submit" className="button primary">
              <Mail size={17} aria-hidden="true" /> Gửi liên kết {register ? "đăng ký" : "đăng nhập"}
            </button>
          </form>
          <p className="auth-switch">
            {register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link to={register ? "/dang-nhap" : "/dang-ky"}>{register ? "Đăng nhập" : "Đăng ký"}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
