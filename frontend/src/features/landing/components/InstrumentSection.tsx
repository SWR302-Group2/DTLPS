import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import instrumentRender from "../assets/3d/instrument-hero.webp";
import saigonPhoto from "../assets/tai-tu-sai-gon-1911.webp";
import marseillePhoto from "../assets/tai-tu-marseille-1906.webp";
import { TechniqueDemo } from "./TechniqueDemo";
import { gsap } from "../motion";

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
    let phrase: gsap.core.Tween | undefined;
    const playback = { progress: 0, elapsed: -1 };
    let drawnProgress = -1;
    const cameraStart = () => {
      const chapterTop = chapter.getBoundingClientRect().top;
      return window.scrollY + chapterTop - (parseFloat(getComputedStyle(chapter).scrollMarginTop) || 0);
    };
    const cameraEnd = () => cameraStart() + Math.max(1, track.getBoundingClientRect().top - chapter.getBoundingClientRect().top
      + (track.offsetHeight - grid.offsetHeight || stage.offsetHeight * 0.42));
    const pose = () => motion.matches ? 0.26 : playback.progress;
    const stopPhrase = () => {
      phrase?.kill();
      playback.elapsed = -1;
    };

    function fallback() {
      canvas?.removeEventListener("webglcontextlost", fallback);
      stopPhrase();
      scene?.dispose();
      scene = null;
      setView("fallback");
    }

    function resizeScene() {
      if (!scene) return;
      drawnProgress = pose();
      scene.resize(drawnProgress, playback.elapsed);
    }

    function draw() {
      if (!active || !scene || !visible) return;
      const progress = pose();
      if (!played && inFocus && !motion.matches && progress >= 0.56) {
        played = true;
        playback.elapsed = 0;
        phrase = gsap.to(playback, {
          elapsed: scene.duration,
          duration: scene.duration,
          ease: "none",
          onUpdate: draw,
          onComplete: () => { playback.elapsed = -1; },
        });
      }
      if (progress === drawnProgress && playback.elapsed < 0) return;
      drawnProgress = progress;
      scene.draw(progress, playback.elapsed);
    }

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(playback, { progress: 0 }, {
        progress: 1,
        ease: "none",
        onUpdate: draw,
        scrollTrigger: { start: cameraStart, end: cameraEnd, scrub: true, onRefresh: draw },
      });
    });
    const syncMotion = () => {
      stopPhrase();
      drawnProgress = -1;
      played = false;
      draw();
    };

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
        draw();
      } catch {
        if (active) fallback();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      inFocus = entry.intersectionRatio >= 0.55;
      if (!visible) {
        played = false;
        stopPhrase();
        drawnProgress = -1;
      }
      if (visible && !started) void load();
      else draw();
    }, { threshold: [0, 0.55] });
    observer.observe(stage);
    const resize = new ResizeObserver(resizeScene);
    resize.observe(stage);
    canvas.addEventListener("webglcontextlost", fallback);
    motion.addEventListener("change", syncMotion);
    return () => {
      active = false;
      stopPhrase();
      media.revert();
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", syncMotion);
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
              {view !== "ready" && <img src={instrumentRender} width={1200} height={900} loading="lazy" decoding="async" alt="Bản dựng 3D đàn tranh 16 dây" />}
            </figure>
          </div>
        </div>
        <section className="landing-history" aria-labelledby="history-title" data-reveal>
          <h3 id="history-title">Bối cảnh lịch sử</h3>
          <p>Đàn tranh thuộc cùng họ đàn dây gảy Á Đông với cổ tranh Trung Quốc, koto Nhật Bản và gayageum Triều Tiên. Ở Việt Nam, tiếng đàn gắn bó với nghệ thuật đờn ca tài tử Nam Bộ.</p>
          <div className="landing-history-layout">
            <figure className="landing-history-visual">
              <img src={saigonPhoto} alt="Ban đờn ca tài tử Sài Gòn cùng các nhạc cụ trong ảnh tư liệu" width={1200} height={835} loading="lazy" decoding="async" />
              <figcaption>
                <strong>Sài Gòn, <time dateTime="1911">1911</time></strong>
                <span>Ban đờn ca tài tử Sài Gòn. <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg" target="_blank" rel="noreferrer" aria-label="Xem ảnh gốc ban tài tử Sài Gòn">Ảnh gốc</a></span>
              </figcaption>
            </figure>
            <figure className="landing-history-visual">
              <img src={marseillePhoto} alt="Ban tài tử Nguyễn Tống Triều tại hội chợ Marseille" width={500} height={317} loading="lazy" decoding="async" />
              <figcaption>
                <strong>Marseille, <time dateTime="1906">1906</time></strong>
                <span>Ban tài tử Nguyễn Tống Triều dự hội chợ ở Pháp. <a href="https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg" target="_blank" rel="noreferrer" aria-label="Xem ảnh gốc ban tài tử Nguyễn Tống Triều">Ảnh gốc</a></span>
              </figcaption>
            </figure>
            <ol role="list">
              <li>
                <strong>Thế kỷ XIX</strong>
                <p>Kiểu đàn 16 dây xuất hiện và trở thành dạng phổ biến trong diễn tấu truyền thống. Số dây này cũng là nguồn gốc của tên gọi đàn thập lục.</p>
                <a href="https://openlibrary.org/works/OL1660867W" target="_blank" rel="noreferrer">Nghiên cứu của Lê Tuấn Hùng</a>
              </li>
              <li>
                <strong>Đầu thế kỷ XX</strong>
                <p>Trong các ban tài tử Nam Bộ, đàn tranh hòa cùng đàn kìm, đàn cò và đàn bầu. Người đờn dựa vào lòng bản, tức giai điệu cốt lõi, để thêm nhấn, rung và biến tấu theo giọng ca.</p>
              </li>
              <li>
                <strong>Giữa thế kỷ XX</strong>
                <p>Nghệ nhân Nguyễn Vĩnh Bảo phát triển các mẫu đàn 17, 19 và 21 dây, mở rộng âm vực và giúp chuyển hơi, điệu dễ hơn khi hòa đàn.</p>
                <a href="https://nld.com.vn/van-hoa-van-nghe/cuoc-doi-thang-tram-cua-nhac-su-vinh-bao-20160203220433418.htm" target="_blank" rel="noreferrer">Tư liệu về Nguyễn Vĩnh Bảo</a>
              </li>
              <li>
                <strong><time dateTime="2013">2013</time></strong>
                <p>UNESCO ghi danh nghệ thuật Đờn ca tài tử Nam Bộ vào Danh sách Di sản văn hóa phi vật thể đại diện của nhân loại. Hồ sơ ghi nhận đàn tranh 16 dây trong dàn nhạc tài tử.</p>
                <a href="https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733" target="_blank" rel="noreferrer">Hồ sơ UNESCO</a>
              </li>
            </ol>
          </div>
        </section>
      </div>
      <section className="landing-playing" id="cach-choi" aria-labelledby="cach-choi-title">
        <div className="landing-wrap landing-section">
          <header className="landing-playing-heading">
            <h3 id="cach-choi-title">Cách chơi đàn tranh</h3>
            <p>Đặt đàn nằm ngang trước mặt. Dùng hàng ngựa đàn làm mốc xác định vị trí hai tay.</p>
          </header>
          <TechniqueDemo />
        </div>
      </section>
    </section>
  );
}
