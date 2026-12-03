import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, ChartNoAxesCombined, LaptopMinimal, Mic } from "lucide-react";

const logoUrl = `${import.meta.env.BASE_URL}bridges-logo.png`;
const navigation = [
  { to: "/thu-vien", label: "Thư viện", icon: BookOpen },
  { to: "/tien-do", label: "Tiến độ", icon: ChartNoAxesCombined },
  { to: "/hieu-chinh", label: "Thiết lập micro", icon: Mic },
];

export function AppLayout() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const practice = pathname.startsWith("/luyen/");
  const library = pathname === "/thu-vien" || practice;
  const current = practice ? "Bài luyện" : navigation.find(({ to }) => to === pathname)?.label ?? "Phòng luyện";
  useEffect(() => {
    window.scrollTo(0, 0);
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      main.current?.focus({ preventScroll: true });
    }
  }, [pathname]);
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${current} | Luyện đàn tranh`;
    return () => { document.title = previousTitle; };
  }, [current]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Đến nội dung</a>
      <aside className="sidebar">
        <Link to="/" className="wordmark" aria-label="Về trang giới thiệu">
          <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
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
          <Link to="/hieu-chinh" className="top-mic" aria-label="Mở thiết lập micro"><Mic size={16} /> Thiết lập micro</Link>
        </div>
        <main id="main-content" className="content" tabIndex={-1} ref={main}><Outlet /></main>
      </div>
    </div>
  );
}
