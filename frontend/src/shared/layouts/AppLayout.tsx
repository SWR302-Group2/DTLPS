import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AudioLines, BookOpen, ChartNoAxesCombined, LaptopMinimal, Mic } from "lucide-react";

const navigation = [
  { to: "/thu-vien", label: "Thư viện", icon: BookOpen },
  { to: "/tien-do", label: "Tiến độ", icon: ChartNoAxesCombined },
  { to: "/hieu-chinh", label: "Thiết lập micro", icon: Mic },
];

export function AppLayout() {
  const { pathname } = useLocation();
  const library = pathname === "/thu-vien" || pathname.startsWith("/luyen/");
  const current = library ? "Thư viện bài tập" : navigation.find(({ to }) => to === pathname)?.label ?? "Phòng luyện";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Đến nội dung</a>
      <aside className="sidebar">
        <Link to="/" className="wordmark" aria-label="DTLPS, trang giới thiệu">
          <span className="brand-icon"><AudioLines size={23} strokeWidth={1.9} /></span>
          <span><strong>DTLPS</strong><small>PHÒNG LUYỆN ĐÀN TRANH</small></span>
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
          <Link to="/" className="mobile-wordmark"><span className="brand-icon"><AudioLines size={19} /></span> DTLPS</Link>
          <Link to="/hieu-chinh" className="top-mic" aria-label="Mở thiết lập micro"><Mic size={16} /> Thiết lập micro</Link>
        </div>
        <main id="main-content" className="content" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}
