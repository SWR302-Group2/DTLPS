import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, AudioLines, ChevronDown } from "lucide-react";
import { songs } from "@/features/songs/catalog";
import { AccountLink } from "@/features/auth/AccountLink";
import { noteNames } from "@/features/songs/notation";
import heroVisual from "../assets/3d/instrument-hero.webp";
import rhythmVisual from "../assets/3d/lesson-rhythm.webp";
import bridgesVisual from "../assets/3d/lesson-bridges.webp";
import repeatVisual from "../assets/3d/lesson-repeat.webp";
import setupVisual from "../assets/3d/microphone-setup.webp";
import { GlobeSection } from "../atlas/GlobeSection";
import { InstrumentSection } from "../components/InstrumentSection";
import { PracticeWalkthrough } from "../components/PracticeWalkthrough";
import { ScoreDemo } from "../components/ScoreDemo";
import { scoreVibration } from "../instrument/vibration";
import "../landing.css";

const sections = [
  { id: "dan-tranh", label: "Đàn tranh" },
  { id: "cach-luyen", label: "Cách luyện" },
  { id: "bai-tap", label: "Bài tập" },
  { id: "viet-nam", label: "Việt Nam" },
  { id: "cau-hoi", label: "Câu hỏi" },
];

const logoUrl = `${import.meta.env.BASE_URL}bridges-logo.png`;
const lessonVisuals = [rhythmVisual, bridgesVisual, repeatVisual];

const questions = [
  { title: "Cần chuẩn bị gì để luyện?", text: "Mở bài để nghe mẫu. Khi muốn tập với micro, đặt điện thoại hoặc máy tính gần đàn và cấp quyền khi trình duyệt hỏi." },
  { title: "Cổ tranh dùng được không?", text: "Chọn Cổ tranh để nghe bài mẫu và so cao độ các dây. Tính năng Tập với micro dành cho đàn tranh." },
  { title: "Chưa bật micro có tập được không?", text: "Có. Chọn đoạn và tốc độ, bấm Nghe mẫu rồi gảy theo các nốt sáng trên màn hình." },
  { title: "Khi nào nên hiệu chỉnh lại?", text: "Khi đổi micro hoặc nhiều nốt vẫn bị báo sớm hay trễ dù bạn gảy theo nhịp. Mở Thiết lập micro để hiệu chỉnh lại." },
  { title: "Âm thanh và tiến độ được lưu ở đâu?", text: "Trình duyệt xử lý tiếng đàn ngay trên thiết bị và chỉ lưu kết quả. Mở Tiến độ trên cùng trình duyệt để xem lại." },
];

export function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    const landing = root.current;
    if (!landing) return;
    const anchor = document.getElementById(window.location.hash.slice(1));
    if (anchor && landing.contains(anchor)) anchor.scrollIntoView({ block: "start", behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });

    const chapters = Array.from(landing.querySelectorAll<HTMLElement>("main > section[id]")).reverse();
    const projectTrack = landing.querySelector<HTMLElement>(".landing-project-track");
    const project = projectTrack?.querySelector<HTMLElement>(".landing-project");
    const score = project?.querySelector<HTMLElement>(".landing-project-demo");
    const vibration = score && scoreVibration(score);
    let frame = 0;
    const update = () => {
      frame = 0;
      const position = window.scrollY;
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      landing.style.setProperty("--landing-progress", String(distance > 0 ? Math.min(1, Math.max(0, position / distance)) : 0));
      landing.style.setProperty("--landing-hero-shift", `${Math.min(54, Math.max(0, position * 0.1))}px`);
      landing.toggleAttribute("data-scrolled", position > 16);
      if (projectTrack && project && score) {
        const travel = projectTrack.offsetHeight - project.offsetHeight;
        const progress = travel > 0
          ? (Number.parseFloat(getComputedStyle(project).top) - projectTrack.getBoundingClientRect().top) / travel
          : (window.innerHeight * 0.62 - score.getBoundingClientRect().top) / (window.innerHeight * 0.32);
        const clamped = Math.max(0, Math.min(1, progress));
        score.style.setProperty("--score-scrub", String(clamped));
        vibration?.update(clamped);
      }
      const line = (header.current?.offsetHeight ?? 0) + 72;
      const chapter = distance > 0 && position >= distance - 2
        ? chapters[0] : chapters.find((item) => item.getBoundingClientRect().top <= line);
      setActiveSection(chapter?.id ?? "");
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const reveal = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
      entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
        target.setAttribute("data-revealed", "");
        observer.unobserve(target);
      });
    }, { threshold: 0.16 }) : null;
    landing.querySelectorAll("[data-reveal]").forEach((item) => reveal?.observe(item));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      vibration?.dispose();
      reveal?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="landing" id="dau-trang" ref={root}>
      <span className="landing-scroll-progress" aria-hidden="true" />
      <a className="skip-link" href="#gioi-thieu">Đến nội dung</a>
      <header className="landing-header" ref={header}>
        <div className="landing-wrap landing-header-inner">
          <a href="#dau-trang" className="landing-logo" aria-label="Về đầu trang">
            <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
          </a>
          <nav className="landing-nav" aria-label="Mục trên trang giới thiệu">
            <Link to="/gioi-thieu">Dự án</Link>
            {sections.map(({ id, label }) => <a href={`#${id}`} key={id} aria-current={activeSection === id ? "location" : undefined}>{label}</a>)}
          </nav>
          <div className="landing-header-actions">
            <AccountLink className="landing-login" />
            <Link className="button primary landing-header-action" to="/thu-vien">Vào luyện <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </header>

      <main id="gioi-thieu" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-wrap landing-hero-inner">
            <div className="landing-hero-copy">
              <h1 id="landing-title">Tự tập <span>đàn tranh</span></h1>
              <p>Chọn bài, nghe mẫu rồi gảy theo từng đoạn. Tập với micro để biết nốt nào gảy sớm, trễ hoặc lệch cao độ.</p>
              <div className="landing-actions">
                <Link to="/thu-vien" className="button primary">Chọn bài tập <ArrowRight size={19} /></Link>
                <a href="#cach-luyen" className="button secondary">Xem cách luyện <ArrowDown size={17} /></a>
              </div>
            </div>
            <figure className="landing-hero-visual">
              <img src={heroVisual} alt="Mô hình đàn tranh 3D với nốt nhạc bay trên dây" width={1200} height={900} fetchPriority="high" />
              <figcaption className="landing-notation">
                <AudioLines size={21} aria-hidden="true" />
                <div aria-label="Năm ký hiệu dùng trong bài tập">
                  {noteNames.map((note) => <span key={note}>{note}</span>)}
                </div>
              </figcaption>
            </figure>
          </div>
        </section>

        <InstrumentSection />

        <section className="landing-methods" id="cach-luyen" aria-labelledby="project-title">
          <div className="landing-wrap landing-section" data-reveal>
            <div className="landing-project-track">
              <div className="landing-project">
                <div className="landing-project-copy">
                  <h2 id="project-title">Tìm chỗ cần tập lại</h2>
                  <p>Sau lượt tập với micro, mở <strong>Vị trí cần tập lại</strong> để biết nốt cần sửa nằm ở ô nhịp nào.</p>
                  <Link className="inline-link" to={`/luyen/${songs[0].id}?doan=cau-1`}>Thử một đoạn <ArrowRight size={16} /></Link>
                </div>
                <ScoreDemo />
              </div>
            </div>
            <PracticeWalkthrough />
          </div>
        </section>

        <section className="landing-wrap landing-section landing-lessons" id="bai-tap" aria-labelledby="lessons-title" data-reveal>
          <div className="landing-lessons-heading">
            <h2 id="lessons-title">Bài tập để bắt đầu</h2>
            <Link className="inline-link" to="/thu-vien">Xem tất cả bài tập <ArrowRight size={16} /></Link>
          </div>
          <div className="landing-lesson-grid">
            {songs.slice(0, 3).map((song, index) => (
              <Link className="landing-lesson" to={`/luyen/${song.id}?doan=cau-1`} key={song.id}>
                <img src={lessonVisuals[index]} alt="" width={960} height={456} loading="lazy" decoding="async" />
                <div className="landing-card-copy">
                  <span>{song.focus}</span>
                  <h3>{song.title}</h3>
                  <p>{song.bpm} BPM · Nhịp {song.beatsPerBar}/4</p>
                  <ArrowUpRight className="landing-lesson-arrow" size={20} aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <GlobeSection />

        <section className="landing-wrap landing-section landing-faq" id="cau-hoi" aria-labelledby="faq-title" data-reveal>
          <div>
            <h2 id="faq-title">Trước khi luyện</h2>
            <p className="landing-faq-intro">Chọn một đoạn ngắn và nghe mẫu ở tốc độ chậm. Khi đã quen nốt và nhịp, thử gảy theo trên đàn thật.</p>
            <figure className="landing-faq-figure">
              <img src={setupVisual} alt="Minh họa 3D đàn tranh và micro đặt bên cạnh" width={960} height={520} loading="lazy" decoding="async" />
              <figcaption>Nếu tín hiệu báo <strong>Nhiễu</strong>, giảm tiếng nền rồi kiểm tra lại micro.</figcaption>
            </figure>
          </div>
          <div className="landing-questions">
            <div className="landing-faq-setup">
              <h3>Chuẩn bị micro</h3>
              <ol>
                <li>Nghe tiếng mẫu rồi so với tiếng dây đàn của bạn.</li>
                <li>Bật micro, gảy thử một nốt và chờ dòng <strong>Đã nhận nốt</strong>.</li>
                <li>Chọn <strong>Hiệu chỉnh 8 nhịp</strong> rồi gảy theo nhịp trên màn hình.</li>
              </ol>
              <Link className="inline-link" to="/hieu-chinh">Thiết lập micro <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            {questions.map(({ title, text }) => (
              <details key={title}>
                <summary>{title}<ChevronDown size={18} aria-hidden="true" /></summary>
                <p>{text}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap">
          <div className="landing-footer-inner">
            <div className="landing-footer-brand">
              <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
              <p>Phòng luyện <strong>đàn tranh</strong></p>
            </div>
            <nav className="landing-footer-links" aria-labelledby="footer-explore-title">
              <h2 id="footer-explore-title">Khám phá</h2>
              <ul role="list">
                <li><Link to="/gioi-thieu">Giới thiệu dự án</Link></li>
                <li><a href="#dan-tranh">Đàn tranh</a></li>
                <li><a href="#cach-choi">Cách chơi</a></li>
                <li><a href="#viet-nam">Việt Nam và năm châu</a></li>
                <li><a href="#cau-hoi">Trước khi luyện</a></li>
              </ul>
            </nav>
            <nav className="landing-footer-links" aria-labelledby="footer-practice-title">
              <h2 id="footer-practice-title">Tự luyện</h2>
              <ul role="list">
                <li><Link to="/thu-vien">Thư viện bài tập</Link></li>
                <li><Link to="/hieu-chinh">Thiết lập micro</Link></li>
                <li><Link to="/tien-do">Tiến độ luyện tập</Link></li>
              </ul>
            </nav>
          </div>
          <div className="landing-footer-bottom">
            <Link to="/thu-vien" className="button primary">Chọn bài tập <ArrowRight size={18} aria-hidden="true" /></Link>
            <a className="landing-footer-top" href="#dau-trang">Về đầu trang <ArrowUp size={17} aria-hidden="true" /></a>
          </div>
        </div>
      </footer>
    </div>
  );
}
