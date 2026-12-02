import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, AudioLines, ChevronDown } from "lucide-react";
import { songs } from "@/features/songs/catalog";
import { noteNames } from "@/features/songs/notation";
import instrumentPhoto from "../assets/dien-tau-dan-tranh.webp";
import boardPhoto from "../assets/mat-dan-tranh.webp";
import bridgePhoto from "../assets/dan-tranh-cau-tao.webp";
import setupPhoto from "../assets/dan-va-micro.webp";
import inlayPhoto from "../assets/hoa-van-mat-dan.webp";
import { GlobeSection } from "../atlas/GlobeSection";
import { InstrumentSection } from "../components/InstrumentSection";
import { PracticeWalkthrough } from "../components/PracticeWalkthrough";
import { ScoreDemo } from "../components/ScoreDemo";
import "../landing.css";

const sections = [
  { id: "dan-tranh", label: "Đàn tranh" },
  { id: "cach-luyen", label: "Cách luyện" },
  { id: "bai-tap", label: "Bài tập" },
  { id: "viet-nam", label: "Việt Nam" },
  { id: "cau-hoi", label: "Câu hỏi" },
];

const lessonPhotos = [boardPhoto, bridgePhoto, inlayPhoto];

const questions = [
  { title: "Cần chuẩn bị gì để luyện?", text: "Chuẩn bị đàn tranh và micro tích hợp trên điện thoại hoặc laptop. Mở trang qua HTTPS hoặc localhost để bật micro." },
  { title: "Cổ tranh dùng được không?", text: "Cổ tranh có cấu hình dây tham chiếu và chế độ nghe mẫu. Chấm trực tiếp qua micro hiện dành cho đàn tranh." },
  { title: "Âm thanh và tiến độ được lưu ở đâu?", text: "Trình duyệt xử lý âm thanh khi kiểm tra micro và chấm nốt. Kết quả lượt tập được lưu tại trình duyệt trên thiết bị đang dùng." },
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
    let frame = 0;
    const update = () => {
      frame = 0;
      const position = window.scrollY;
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      landing.style.setProperty("--landing-progress", String(distance > 0 ? Math.min(1, Math.max(0, position / distance)) : 0));
      landing.style.setProperty("--landing-photo-shift", `${Math.min(54, Math.max(0, position * 0.1))}px`);
      landing.toggleAttribute("data-scrolled", position > 16);
      if (projectTrack && project && score) {
        const travel = projectTrack.offsetHeight - project.offsetHeight;
        const progress = travel > 0
          ? (Number.parseFloat(getComputedStyle(project).top) - projectTrack.getBoundingClientRect().top) / travel
          : (window.innerHeight * 0.62 - score.getBoundingClientRect().top) / (window.innerHeight * 0.32);
        score.style.setProperty("--score-scrub", String(Math.max(0, Math.min(1, progress))));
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
          <a href="#dau-trang" className="landing-logo" aria-label="DTLPS, đầu trang">
            <span className="brand-icon"><AudioLines size={22} aria-hidden="true" /></span>
            <strong>DTLPS</strong>
          </a>
          <nav className="landing-nav" aria-label="Mục trên trang giới thiệu">
            {sections.map(({ id, label }) => <a href={`#${id}`} key={id} aria-current={activeSection === id ? "location" : undefined}>{label}</a>)}
          </nav>
          <Link className="button primary landing-header-action" to="/thu-vien">Vào luyện <ArrowUpRight size={16} /></Link>
        </div>
      </header>

      <main id="gioi-thieu" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-wrap landing-hero-inner">
            <div className="landing-hero-copy">
              <h1 id="landing-title">Luyện đàn tranh{" "}<span>có chấm từng nốt</span></h1>
              <p>Nghe mẫu, đọc ký hiệu Hò–Xự–Xang–Xê–Cống và nhận phản hồi nhịp, cao độ ngay lúc gảy.</p>
              <div className="landing-actions">
                <Link to="/thu-vien" className="button primary">Bắt đầu luyện <ArrowRight size={19} /></Link>
                <a href="#cach-luyen" className="button secondary">Xem cách luyện <ArrowDown size={17} /></a>
              </div>
            </div>
            <figure className="landing-photo">
              <img src={instrumentPhoto} alt="Đôi tay nghệ sĩ đang diễn tấu đàn tranh" width={1024} height={646} fetchPriority="high" />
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
                  <h2 id="project-title">DTLPS giúp gì khi tự luyện?</h2>
                  <p>DTLPS giúp người mới tự tập gảy đơn trên đàn thật. Phản hồi riêng về nhịp và cao độ cho bạn biết nên tập lại với nhịp nhìn hay kiểm tra dây đàn.</p>
                  <p>Sau mỗi lượt, xem lại ô nhịp cần sửa rồi luyện lại cùng đoạn và tốc độ để theo dõi tiến bộ.</p>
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
                <img src={lessonPhotos[index]} alt="" loading="lazy" decoding="async" />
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
            <Link className="inline-link" to="/hieu-chinh">Thiết lập micro <ArrowRight size={16} /></Link>
            <img className="landing-faq-photo" src={setupPhoto} alt="Nghệ sĩ ngồi sau đàn tranh với micro đặt phía trước" width={1040} height={546} loading="lazy" decoding="async" />
          </div>
          <div className="landing-questions">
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
        <div className="landing-wrap landing-footer-inner">
          <div>
            <a href="#dau-trang" className="landing-logo"><AudioLines size={23} aria-hidden="true" /><strong>DTLPS</strong></a>
            <p>
              Ảnh diễn tấu của Jean-Pierre Dalbéra · <a href="https://commons.wikimedia.org/wiki/File:Flickr_-_dalbera_-_Huong_Thanh_Trio,_(mus%C3%A9e_Guimet,_Paris).jpg" target="_blank" rel="noreferrer">Ảnh gốc</a> ·
              {" "}<a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a>
            </p>
            <p>
              Ảnh của Duongdangninh · <a href="https://commons.wikimedia.org/wiki/File:Ps_1404537182_195.jpg" target="_blank" rel="noreferrer">Cấu tạo</a> ·
              {" "}<a href="https://commons.wikimedia.org/wiki/File:Cach-choi-dan-tranh-150714.jpg" target="_blank" rel="noreferrer">Cách chơi</a> ·
              {" "}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
            </p>
            <p>Ảnh đàn và micro của Eustaquio Santimano · <a href="https://commons.wikimedia.org/wiki/File:%C3%90%C3%A0n_Tranh.jpg" target="_blank" rel="noreferrer">Ảnh gốc</a> · <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a></p>
            <p>Ảnh mặt đàn của Gregory M. Genovese · <a href="https://commons.wikimedia.org/wiki/File:Dantranh_top02.jpg" target="_blank" rel="noreferrer">Phạm vi công cộng</a></p>
          </div>
          <Link to="/thu-vien" className="button primary">Chọn bài tập <ArrowRight size={18} /></Link>
        </div>
      </footer>
    </div>
  );
}
