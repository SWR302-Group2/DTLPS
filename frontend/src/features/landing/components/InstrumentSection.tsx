import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import instrumentPhoto from "../assets/dan-tranh-cau-tao.webp";
import saigonPhoto from "../assets/tai-tu-sai-gon-1911.webp";
import marseillePhoto from "../assets/tai-tu-marseille-1906.webp";
import pluckingPhoto from "../assets/tay-phai.webp";
import pressingPhoto from "../assets/tay-trai.webp";

type InstrumentView = "waiting" | "ready" | "fallback";

export function InstrumentSection() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const [view, setView] = useState<InstrumentView>("waiting");

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const grid = stage?.parentElement;
    const track = grid?.parentElement;
    const chapter = track?.closest<HTMLElement>(".landing-instrument");
    if (!canvas || !stage || !grid || !track || !chapter) return;
    if (!window.IntersectionObserver || !window.ResizeObserver) {
      setView("fallback");
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const notes = Array.from(stage.querySelectorAll<HTMLElement>(".landing-pluck-note"));
    let scene: ReturnType<typeof import("../instrument/scene").createInstrumentScene> = null;
    let active = true;
    let started = false;
    let visible = false;
    let inFocus = false;
    let played = false;
    let phraseStart: number | null = null;
    let frame = 0;
    let drawnProgress = -1;

    const scrollProgress = () => {
      if (motion.matches) return 0.26;
      const chapterTop = chapter.getBoundingClientRect().top;
      const start = Number.parseFloat(getComputedStyle(chapter).scrollMarginTop) || 0;
      const beforePin = track.getBoundingClientRect().top - chapterTop;
      const pinned = track.offsetHeight - grid.offsetHeight;
      const travel = beforePin + (pinned || stage.offsetHeight * 0.42);
      return Math.max(0, Math.min(1, (start - chapterTop) / Math.max(1, travel)));
    };
    const elapsed = (now: number) => motion.matches || phraseStart === null ? -1 : Math.max(0, (now - phraseStart) / 1000);

    function fallback() {
      canvas?.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
      scene = null;
      setView("fallback");
    }

    function resizeScene() {
      if (!scene) return;
      drawnProgress = scrollProgress();
      scene.resize(drawnProgress, elapsed(performance.now()));
    }

    function draw(now: number) {
      frame = 0;
      if (!scene || !visible) return;
      const progress = scrollProgress();
      if (!played && inFocus && !motion.matches && progress >= 0.56) {
        played = true;
        phraseStart = now;
      }
      if (progress === drawnProgress && phraseStart === null) return;
      drawnProgress = progress;
      if (scene.draw(progress, elapsed(now))) schedule();
      else phraseStart = null;
    }

    function schedule() {
      if (scene && visible && !frame) frame = window.requestAnimationFrame(draw);
    }

    async function load() {
      started = true;
      try {
        const { createInstrumentScene } = await import("../instrument/scene");
        if (!active || !canvas) return;
        scene = createInstrumentScene(canvas, notes);
        if (!scene) {
          fallback();
          return;
        }
        resizeScene();
        setView("ready");
        schedule();
      } catch {
        if (active) fallback();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      inFocus = entry.intersectionRatio >= 0.55;
      if (!visible) {
        played = false;
        phraseStart = null;
        drawnProgress = -1;
      }
      if (visible && !started) void load();
      else schedule();
    }, { threshold: [0, 0.55] });
    observer.observe(stage);
    const resize = new ResizeObserver(resizeScene);
    resize.observe(stage);
    canvas.addEventListener("webglcontextlost", fallback);
    motion.addEventListener("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      canvas.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
    };
  }, []);

  return (
    <section id="dan-tranh" className="landing-instrument" aria-labelledby="instrument-title">
      <div className="landing-wrap landing-section">
        <div className="landing-instrument-track">
          <div className="landing-instrument-grid" data-instrument={view}>
            <div className="landing-instrument-copy">
              <h2 id="instrument-title">Đàn tranh <span>Việt Nam</span></h2>
              <p>Đàn tranh là nhạc cụ dây gảy có thân dài bằng gỗ. Mỗi dây đi qua một ngựa đàn nhỏ có thể dịch chuyển để chỉnh cao độ.</p>
            </div>
            <figure className="landing-instrument-stage" ref={stageRef}>
              <canvas ref={canvasRef} role="img" aria-label="Mô hình 3D đàn tranh 16 dây, minh họa gảy từng dây" aria-hidden={view !== "ready"} />
              <div className="landing-pluck-notes" aria-hidden="true">
                {noteNames.map((note) => <span className="landing-pluck-note" key={note}>♪ {note}</span>)}
              </div>
              {view === "fallback" && <img src={instrumentPhoto} width={473} height={650} decoding="async" alt="Các dây đàn tranh chạy qua một hàng ngựa đàn nhỏ trên thân gỗ" />}
            </figure>
          </div>
        </div>
        <div className="landing-history" data-reveal>
          <h3>Bối cảnh lịch sử</h3>
          <div className="landing-history-layout">
            <figure className="landing-history-photo landing-history-featured">
              <img src={saigonPhoto} alt="Ban nhạc tài tử Sài Gòn cùng các nhạc cụ trong ảnh tư liệu năm 1911" width={1200} height={835} loading="lazy" decoding="async" />
              <figcaption>
                <strong>Sài Gòn, <time dateTime="1911">1911</time></strong>
                <span>Ban nhạc tài tử Sài Gòn. <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg" target="_blank" rel="noreferrer">Ảnh tư liệu</a></span>
              </figcaption>
            </figure>
            <ol>
              <li>
                <strong>Thế kỷ XIX</strong>
                <p>Kiểu đàn tranh 16 dây được ghi nhận và trở thành dạng đàn phổ biến trong diễn tấu truyền thống.</p>
                <a href="https://openlibrary.org/works/OL1660867W" target="_blank" rel="noreferrer">Nghiên cứu của Lê Tuấn Hùng</a>
              </li>
              <li>
                <strong><time dateTime="2013">2013</time></strong>
                <p>UNESCO ghi danh Đờn ca tài tử Nam Bộ, loại hình âm nhạc có đàn tranh trong dàn nhạc, vào danh sách Di sản văn hóa phi vật thể đại diện của nhân loại.</p>
                <a href="https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733" target="_blank" rel="noreferrer">Hồ sơ UNESCO</a>
              </li>
            </ol>
            <figure className="landing-history-photo landing-history-detail">
              <img src={marseillePhoto} alt="Ban tài tử Nguyễn Tống Triều trong ảnh đoàn dự hội chợ Marseille năm 1906" width={500} height={317} loading="lazy" decoding="async" />
              <figcaption>
                <strong>Marseille, <time dateTime="1906">1906</time></strong>
                <span>Ban tài tử Nguyễn Tống Triều dự hội chợ ở Pháp. <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg" target="_blank" rel="noreferrer">Ảnh tư liệu</a></span>
              </figcaption>
            </figure>
          </div>
        </div>
        <div className="landing-playing" data-reveal>
          <h3>Cách chơi đàn tranh</h3>
          <p>Đặt đàn nằm ngang trước mặt. Hai tay thao tác ở hai phía của hàng ngựa đàn.</p>
          <div className="landing-techniques">
            <figure>
              <img src={pluckingPhoto} alt="Bàn tay gảy dây ở phía đầu đàn" width={480} height={270} loading="lazy" decoding="async" />
              <figcaption><strong>Tay phải</strong><p>Gảy dây phía bên phải ngựa đàn để phát nốt, thường dùng móng gảy.</p></figcaption>
            </figure>
            <figure>
              <img src={pressingPhoto} alt="Các đầu ngón tay nhấn dây cạnh hàng ngựa đàn" width={480} height={270} loading="lazy" decoding="async" />
              <figcaption><strong>Tay trái</strong><p>Nhấn dây phía bên trái ngựa đàn để uốn cao độ, rung nhẹ để làm tiếng ngân.</p></figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
