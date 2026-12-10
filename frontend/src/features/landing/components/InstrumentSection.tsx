import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import instrumentRender from "../assets/3d/instrument-hero.webp";
import saigonPhoto from "../assets/tai-tu-sai-gon-1911.webp";
import marseillePhoto from "../assets/tai-tu-marseille-1906.webp";
import { TechniqueCard } from "./TechniqueCard";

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
              {view === "fallback" && <img src={instrumentRender} width={1200} height={900} decoding="async" alt="Bản dựng 3D đàn tranh 16 dây" />}
            </figure>
          </div>
        </div>
        <section id="boi-canh-lich-su" className="landing-history" aria-labelledby="history-title" data-reveal>
          <header className="landing-history-intro">
            <h3 id="history-title">Bối cảnh lịch sử</h3>
            <p>Đàn tranh thuộc cùng họ đàn dây gảy Á Đông với cổ tranh Trung Quốc, koto Nhật Bản và gayageum Triều Tiên. Ở Việt Nam, tiếng đàn gắn bó với nghệ thuật đờn ca tài tử Nam Bộ.</p>
          </header>
          <div className="landing-history-layout">
            <figure className="landing-history-visual">
              <img src={marseillePhoto} alt="Ban tài tử Nguyễn Tống Triều tại hội chợ Marseille" width={500} height={317} loading="lazy" decoding="async" />
              <figcaption>
                <strong><time dateTime="1906">1906</time> Marseille</strong>
                <p>Ban tài tử Nguyễn Tống Triều dự hội chợ ở Pháp.</p>
                <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg" target="_blank" rel="noreferrer" aria-label="Xem ảnh gốc ban tài tử Nguyễn Tống Triều">Xem ảnh gốc</a>
              </figcaption>
            </figure>
            <figure className="landing-history-visual">
              <img src={saigonPhoto} alt="Ban đờn ca tài tử Sài Gòn cùng các nhạc cụ trong ảnh tư liệu" width={1200} height={835} loading="lazy" decoding="async" />
              <figcaption>
                <strong><time dateTime="1911">1911</time> Sài Gòn</strong>
                <p>Ban đờn ca tài tử Sài Gòn.</p>
                <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg" target="_blank" rel="noreferrer" aria-label="Xem ảnh gốc ban tài tử Sài Gòn">Xem ảnh gốc</a>
              </figcaption>
            </figure>
          </div>
          <div className="landing-history-milestones">
            <h4>Các mốc lịch sử</h4>
            <ol role="list">
              <li>
                <strong>Thế kỷ XIX</strong>
                <div>
                  <p>Kiểu đàn 16 dây xuất hiện và trở thành dạng phổ biến trong diễn tấu truyền thống. Số dây này cũng là nguồn gốc của tên gọi đàn thập lục.</p>
                  <a href="https://openlibrary.org/works/OL1660867W" target="_blank" rel="noreferrer">Nghiên cứu của Lê Tuấn Hùng</a>
                </div>
              </li>
              <li>
                <strong>Đầu thế kỷ XX</strong>
                <div>
                  <p>Trong các ban tài tử Nam Bộ, đàn tranh hòa cùng đàn kìm, đàn cò và đàn bầu. Người đờn dựa vào lòng bản, tức giai điệu cốt lõi, để thêm nhấn, rung và biến tấu theo giọng ca.</p>
                </div>
              </li>
              <li>
                <strong>Giữa thế kỷ XX</strong>
                <div>
                  <p>Nghệ nhân Nguyễn Vĩnh Bảo phát triển các mẫu đàn 17, 19 và 21 dây, mở rộng âm vực và giúp chuyển hơi, điệu dễ hơn khi hòa đàn.</p>
                  <a href="https://nld.com.vn/van-hoa-van-nghe/cuoc-doi-thang-tram-cua-nhac-su-vinh-bao-20160203220433418.htm" target="_blank" rel="noreferrer">Tư liệu về Nguyễn Vĩnh Bảo</a>
                </div>
              </li>
              <li>
                <strong><time dateTime="2013">2013</time></strong>
                <div>
                  <p>UNESCO ghi danh nghệ thuật Đờn ca tài tử Nam Bộ vào Danh sách Di sản văn hóa phi vật thể đại diện của nhân loại. Hồ sơ ghi nhận đàn tranh 16 dây trong dàn nhạc tài tử.</p>
                  <a href="https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733" target="_blank" rel="noreferrer">Hồ sơ UNESCO</a>
                </div>
              </li>
            </ol>
          </div>
        </section>
      </div>
      <section className="landing-playing" id="cach-choi" aria-labelledby="cach-choi-title">
        <div className="landing-wrap landing-section">
          <h3 id="cach-choi-title">Cách chơi đàn tranh</h3>
          <p>Đặt đàn nằm ngang trước mặt. Hai tay thao tác ở hai phía của hàng ngựa đàn.</p>
          <div className="landing-techniques">
            <TechniqueCard side="right" />
            <TechniqueCard side="left" />
          </div>
        </div>
      </section>
    </section>
  );
}
