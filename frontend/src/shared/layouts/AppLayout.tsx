import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, ChartNoAxesCombined, LaptopMinimal, Mic } from "lucide-react";
import { AccountLink } from "@/features/auth/AccountLink";

const logoUrl = `${import.meta.env.BASE_URL}bridges-logo.png`;
const navigation = [
  { to: "/thu-vien", label: "Thư viện", icon: BookOpen },
  { to: "/tien-do", label: "Tiến độ", icon: ChartNoAxesCombined },
  { to: "/hieu-chinh", label: "Thiết lập micro", icon: Mic },
];

export function AppLayout() {
  const { pathname } = useLocation();
  const library = pathname === "/thu-vien" || pathname.startsWith("/luyen/");
  const current = library ? "Thư viện bài tập"
    : pathname === "/tai-khoan" ? "Tài khoản"
      : navigation.find(({ to }) => to === pathname)?.label ?? "Phòng luyện";
  useEffect(() => {
    if (!document.querySelector("dialog.guide-layer[open]")) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Đến nội dung</a>
      <aside className="sidebar">
        <Link to="/" className="wordmark" aria-label="Tiếng Tranh, về trang giới thiệu">
          <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
          <span>Tiếng Tranh</span>
        </Link>
        <nav className="main-nav" aria-label="Điều hướng chính">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end className={({ isActive }) => isActive || (to === "/thu-vien" && library) ? "nav-link selected" : "nav-link"}>
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="local-note"><LaptopMinimal size={18} aria-hidden="true" /><span>Tiến độ được lưu<br />trên thiết bị này</span></div>
      </aside>
      <div className="app-content">
        <div className="topbar">
          <span className="desktop-title">{current}</span>
          <Link to="/" className="mobile-wordmark" aria-label="Về trang giới thiệu">
            <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
          </Link>
          <div className="button-row">
            <Link to="/hieu-chinh" className="top-mic" aria-label="Mở thiết lập micro"><Mic size={16} /> Thiết lập micro</Link>
            <AccountLink className="topbar-login" />
          </div>
        </div>
        <main id="main-content" className="content" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}
