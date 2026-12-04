import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, AudioLines, ChevronDown } from "lucide-react";
import { useSample } from "@/features/practice/hooks/useSample";
import { songs } from "@/features/songs/catalog";
import heroVisual from "../assets/3d/instrument-hero.webp";
import rhythmVisual from "../assets/3d/lesson-rhythm.webp";
import bridgesVisual from "../assets/3d/lesson-bridges.webp";
import repeatVisual from "../assets/3d/lesson-repeat.webp";
import setupVisual from "../assets/3d/microphone-setup.webp";
import footerVisual from "../assets/3d/footer-instrument.webp";
import { GlobeSection } from "../atlas/GlobeSection";
import { InstrumentSection } from "../components/InstrumentSection";
import { PracticeWalkthrough } from "../components/PracticeWalkthrough";
import { ScoreDemo } from "../components/ScoreDemo";
import { mountScoreGuide } from "../instrument/score-guide";
import { referenceStrings } from "../instrument/strings";
import { bindLandingControls, gsap, paintOnTick, ScrollTrigger, scrollLandingTo } from "../motion";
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
  { title: "Cần chuẩn bị gì để luyện?", text: "Chuẩn bị đàn tranh và micro tích hợp trên điện thoại hoặc laptop. Mở trang qua HTTPS hoặc localhost để bật micro." },
  { title: "Cổ tranh dùng được không?", text: "Cổ tranh có cấu hình dây tham chiếu và chế độ nghe mẫu. Chấm trực tiếp qua micro hiện dành cho đàn tranh." },
  { title: "Chưa bật micro có tập được không?", text: "Bạn có thể chọn đoạn và tốc độ rồi bấm Nghe mẫu để đọc nốt, gảy theo. Khi muốn app chấm từng nốt, chọn Luyện có chấm và cấp quyền micro." },
  { title: "Khi nào nên hiệu chỉnh lại?", text: "Hiệu chỉnh lại khi đổi micro. Nếu nhiều nốt thường bị báo sớm hoặc muộn dù bạn gảy theo nhịp nhìn, thử chạy lại 8 nhịp hiệu chỉnh." },
  { title: "Âm thanh và tiến độ được lưu ở đâu?", text: "Trình duyệt xử lý âm thanh khi kiểm tra micro và chấm nốt. Kết quả lượt tập được lưu tại trình duyệt trên thiết bị đang dùng." },
];

function HeroNoteSamples() {
  const [note, setNote] = useState("");
  const { elapsed, error, play } = useSample();

  return (
    <figcaption className="landing-notation">
      <p id="hero-sample-label"><AudioLines size={18} aria-hidden="true" /> Nghe nốt mẫu</p>
      <div className="landing-hero-notes" role="group" aria-labelledby="hero-sample-label">
        {referenceStrings.map(({ name, hz }) => (
          <button key={name} type="button" aria-label={`Nghe nốt ${name}`}
            data-playing={elapsed !== null && note === name ? "true" : undefined}
            onClick={() => { setNote(name); void play([{ start: 0, duration: 0.35, hz }], 0.35); }}>
            {name}
          </button>
        ))}
      </div>
      <span className="landing-note-error" role="status">{error}</span>
    </figcaption>
  );
}

export function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    const landing = root.current;
    if (!landing) return;
    const headerElement = header.current;
    const syncHeaderHeight = () => {
      if (headerElement) landing.style.setProperty("--landing-header-height", `${headerElement.offsetHeight}px`);
    };
    syncHeaderHeight();
    const anchorTop = (target: HTMLElement) => Math.max(0,
      window.scrollY + target.getBoundingClientRect().top - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0));
    const anchor = document.getElementById(window.location.hash.slice(1));
    gsap.set(window, { scrollTo: anchor && landing.contains(anchor) ? anchorTop(anchor) : 0 });

    const chapters = Array.from(landing.querySelectorAll<HTMLElement>("main > section[id]")).reverse();
    const projectTrack = landing.querySelector<HTMLElement>(".landing-project-track");
    const project = projectTrack?.querySelector<HTMLElement>(".landing-project");
    const score = project?.querySelector<HTMLElement>(".landing-project-demo");
    const walkthrough = landing.querySelector<HTMLElement>("#cach-luyen-tung-doan");
    const guide = score && mountScoreGuide(score);
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const disposeControls = bindLandingControls(landing, motion);
    const progressBar = landing.querySelector(".landing-scroll-progress");
    const setScrollProgress = progressBar && gsap.quickSetter(progressBar, "scaleX");
    let scrolled: boolean | undefined;
    const scoreMotion = { progress: 0 };
    const revealMotion = { opacity: 1 };
    let revealTarget: number | undefined;
    const paintReveal = () => walkthrough?.style.setProperty("--walkthrough-reveal", String(revealMotion.opacity));
    const animateReveal = gsap.quickTo(revealMotion, "opacity", {
      duration: 0.18, ease: "power2.out", onUpdate: paintReveal,
    });
    const paintScore = () => {
      const { progress } = scoreMotion;
      score?.style.setProperty("--score-scrub", String(progress));
      guide?.update(progress);
      if (walkthrough) {
        const height = window.innerHeight;
        const reveal = progress === 1 ? (height - walkthrough.getBoundingClientRect().top) / (height * 0.28) : 0;
        const target = Math.max(0, Math.min(1, reveal));
        if (target !== revealTarget) {
          if (motion.matches && revealTarget !== undefined) animateReveal(target, revealMotion.opacity);
          else {
            animateReveal.tween.pause();
            revealMotion.opacity = target;
            paintReveal();
          }
          revealTarget = target;
        }
      }
    };
    const animateScore = gsap.quickTo(scoreMotion, "progress", {
      duration: 0.36, ease: "power3.out", onUpdate: paintScore,
    });
    let scoreTarget: number | undefined;
    const update = () => {
      const height = window.innerHeight;
      const position = window.scrollY;
      const distance = document.documentElement.scrollHeight - height;
      setScrollProgress?.(distance > 0 ? gsap.utils.clamp(0, 1, position / distance) : 0);
      if (headerElement && scrolled !== (position > 16)) {
        gsap.to(headerElement, {
          "--header-scroll": Number(position > 16),
          duration: scrolled !== undefined && motion.matches ? 0.24 : 0,
          ease: "power2.out",
          overwrite: "auto",
        });
        scrolled = position > 16;
      }
      if (projectTrack && project && score) {
        const travel = projectTrack.offsetHeight - project.offsetHeight;
        const progress = travel > 0
          ? (Number.parseFloat(getComputedStyle(project).top) - projectTrack.getBoundingClientRect().top) / travel
          : (height * 0.62 - score.getBoundingClientRect().top) / (height * 0.32);
        const target = Math.max(0, Math.min(1, progress));
        if (target !== scoreTarget) {
          if (motion.matches && scoreTarget !== undefined) animateScore(target, scoreMotion.progress);
          else {
            animateScore.tween.pause();
            scoreMotion.progress = target;
          }
          scoreTarget = target;
        }
        paintScore();
      }
      const line = (headerElement?.offsetHeight ?? 0) + 72;
      const chapter = distance > 0 && position >= distance - 2
        ? chapters[0] : chapters.find((item) => item.getBoundingClientRect().top <= line);
      setActiveSection(chapter?.id ?? "");
    };
    const entrance = motion.matches && window.scrollY < window.innerHeight ? gsap.timeline({
      defaults: { opacity: 0, y: 12, duration: 0.55, ease: "power4.out", clearProps: "opacity,transform" },
    })
      .from(landing.querySelectorAll(".landing-hero-copy > *"), { stagger: 0.1 }, 0)
      .from(landing.querySelector(".landing-hero-visual"), {}, 0) : null;
    const sectionEntrances: gsap.core.Tween[] = [];
    const syncMotion = () => {
      scoreTarget = undefined;
      revealTarget = undefined;
      scrolled = undefined;
      if (!motion.matches) {
        entrance?.progress(1);
        sectionEntrances.forEach((tween) => tween.progress(1));
        gsap.killTweensOf(window, "scrollTo");
      }
      update();
    };
    const reveal = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
      entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
        target.setAttribute("data-revealed", "");
        observer.unobserve(target);
        const visual = target.querySelector(".landing-history-layout, .landing-footer-art");
        if (visual && motion.matches) {
          sectionEntrances.push(gsap.from(visual, {
            opacity: 0, y: 12, duration: 0.55, ease: "power4.out", clearProps: "opacity,transform",
          }));
        }
      });
    }, { threshold: 0.16 }) : null;
    landing.querySelectorAll("[data-reveal]").forEach((item) => reveal?.observe(item));
    const tracker = ScrollTrigger.create({
      start: 0,
      end: () => Math.max(1, ScrollTrigger.maxScroll(window)),
      onUpdate: update,
      onRefresh: update,
    });
    const refresh = paintOnTick(() => ScrollTrigger.refresh());
    const resize = "ResizeObserver" in window ? new ResizeObserver(() => {
      syncHeaderHeight();
      refresh.request();
    }) : null;
    resize?.observe(landing);
    if (headerElement) resize?.observe(headerElement);
    const followAnchor = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href^='#']") : null;
      if (!link || (link.target && link.target !== "_self")) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target || !landing.contains(target)) return;
      event.preventDefault();
      if (link.hash !== window.location.hash) {
        void navigate({ hash: link.hash, search: window.location.search }, { preventScrollReset: true });
      }
      const focusTarget = event.detail === 0 || link.classList.contains("skip-link");
      scrollLandingTo(anchorTop(target), focusTarget ? () => {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      } : undefined);
    };
    const cancelAnchor = () => gsap.killTweensOf(window, "scrollTo");
    landing.addEventListener("click", followAnchor);
    window.addEventListener("popstate", cancelAnchor);
    motion.addEventListener("change", syncMotion);
    update();
    return () => {
      animateScore.tween.kill();
      animateReveal.tween.kill();
      tracker.kill();
      resize?.disconnect();
      refresh.cancel();
      entrance?.kill();
      sectionEntrances.forEach((tween) => tween.kill());
      if (headerElement) gsap.killTweensOf(headerElement);
      disposeControls();
      guide?.dispose();
      reveal?.disconnect();
      cancelAnchor();
      landing.removeEventListener("click", followAnchor);
      window.removeEventListener("popstate", cancelAnchor);
      motion.removeEventListener("change", syncMotion);
    };
  }, [navigate]);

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
            {sections.map(({ id, label }) => <a href={`#${id}`} key={id} aria-current={activeSection === id ? "location" : undefined}>{label}</a>)}
          </nav>
          <Link className="button secondary landing-header-action" to="/thu-vien">Chọn bài tập <ArrowUpRight size={16} /></Link>
        </div>
      </header>

      <main id="gioi-thieu" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-wrap landing-hero-inner">
            <div className="landing-hero-copy">
              <h1 id="landing-title">Luyện đàn tranh{" "}<span>có chấm từng nốt</span></h1>
              <p>Nghe mẫu rồi gảy trên đàn thật. Xem nốt nào lệch nhịp hoặc sai cao độ.</p>
              <div className="landing-actions">
                <Link to="/thu-vien" className="button primary">Chọn bài tập <ArrowRight size={19} /></Link>
                <a href="#cach-luyen" className="button secondary">Xem cách luyện <ArrowDown size={17} /></a>
              </div>
            </div>
            <figure className="landing-hero-visual">
              <img src={heroVisual} alt="Mô hình đàn tranh 3D với nốt nhạc bay trên dây" width={1200} height={900} fetchPriority="high" />
              <HeroNoteSamples />
            </figure>
          </div>
        </section>

        <InstrumentSection />

        <section className="landing-methods" id="cach-luyen" aria-labelledby="project-title">
          <div className="landing-wrap landing-section" data-reveal>
            <div className="landing-project-track">
              <div className="landing-project">
                <div className="landing-project-copy">
                  <h2 id="project-title">Đọc phản hồi từng nốt</h2>
                  <p>Điểm nhịp cho biết lúc gảy sớm hay muộn. Điểm cao độ giúp nhận ra khi cần kiểm tra lại dây đàn.</p>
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
              <h3>Kiểm tra trước lượt chấm</h3>
              <ol>
                <li>Nghe dây mốc để so cao độ trên đàn.</li>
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

      <footer className="landing-footer" id="cuoi-trang">
        <div className="landing-wrap">
          <div className="landing-footer-invitation" data-reveal>
            <div className="landing-footer-copy">
              <h2>Bắt đầu bằng một câu đàn</h2>
              <p>Chọn một bài ngắn, nghe mẫu rồi gảy theo từng phách.</p>
              <Link to="/thu-vien" className="button primary">Chọn bài tập <ArrowRight size={18} aria-hidden="true" /></Link>
            </div>
            <img className="landing-footer-art" src={footerVisual} alt="" width={766} height={355} loading="lazy" decoding="async" />
          </div>
          <div className="landing-footer-inner">
            <div className="landing-footer-brand">
              <img className="brand-icon" src={logoUrl} alt="" width={192} height={140} />
              <p>Phòng luyện <strong>đàn tranh</strong></p>
            </div>
            <nav className="landing-footer-links" aria-labelledby="footer-explore-title">
              <h2 id="footer-explore-title">Khám phá</h2>
              <ul role="list">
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
            <a className="landing-footer-top" href="#dau-trang">
              Về đầu trang <span><ArrowUp size={17} aria-hidden="true" /></span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
