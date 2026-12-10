import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import instrumentRender from "../assets/3d/instrument-hero.webp";
import { HistoryTimeline } from "./HistoryTimeline";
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
        <HistoryTimeline />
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
