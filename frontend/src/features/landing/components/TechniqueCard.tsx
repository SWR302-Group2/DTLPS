import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import rightRender from "../assets/3d/technique-right.webp";
import leftRender from "../assets/3d/technique-left.webp";
import type { TechniqueSide } from "../instrument/technique";

const techniques = {
  right: {
    image: rightRender, title: "Tay phải",
    description: "Gảy dây phía bên phải ngựa đàn. Mỗi lần chạm dây, một nốt bật lên.",
    label: "Minh họa 3D tay phải gảy qua năm dây đàn tranh",
  },
  left: {
    image: leftRender, title: "Tay trái",
    description: "Nhấn dây phía bên trái ngựa đàn để uốn cao độ, rung nhẹ để làm tiếng ngân.",
    label: "Minh họa 3D tay trái nhấn và rung trên dây đàn tranh",
  },
};

export function TechniqueCard({ side }: { side: TechniqueSide }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "fallback">("waiting");
  const { image, title, description, label } = techniques[side];

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = stage?.querySelector("canvas");
    if (!stage || !canvas || !window.IntersectionObserver || !window.ResizeObserver) {
      setState("fallback");
      return;
    }
    const notes = Array.from(stage.querySelectorAll<HTMLElement>(".landing-pluck-note"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const playRatio = 0.56;
    let view: Awaited<ReturnType<typeof import("../instrument/technique").createTechniqueScene>>;
    let active = true;
    let started = false;
    let failed = false;
    let visible = false;
    let played = false;
    let start: number | null = null;
    let frame = 0;
    const elapsed = (now: number) => start === null ? -1 : Math.max(0, (now - start) / 1000);

    function draw(now: number) {
      frame = 0;
      if (view?.draw(elapsed(now))) frame = requestAnimationFrame(draw);
      else start = null;
    }

    function play() {
      if (!view || !visible || played || motion.matches) return;
      played = true;
      start = performance.now();
      frame = requestAnimationFrame(draw);
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      start = null;
      played = false;
      view?.draw(-1);
    }

    function syncMotion() {
      if (motion.matches) reset();
      else play();
    }

    function fallback() {
      failed = true;
      canvas?.removeEventListener("webglcontextlost", fallback);
      cancelAnimationFrame(frame);
      view?.dispose();
      view = null;
      setState("fallback");
    }

    const resize = new ResizeObserver(() => view?.resize(elapsed(performance.now())));
    resize.observe(stage);
    const observer = new IntersectionObserver(async ([entry]) => {
      visible = entry.intersectionRatio >= playRatio;
      if (entry.intersectionRatio === 0) {
        reset();
        return;
      }
      if (started) {
        play();
        return;
      }
      started = true;
      try {
        const { createTechniqueScene } = await import("../instrument/technique");
        if (!active) return;
        const next = await createTechniqueScene(canvas, side, notes);
        if (!active || failed) {
          next?.dispose();
          return;
        }
        if (!next) {
          fallback();
          return;
        }
        view = next;
        view.resize(-1);
        setState("ready");
        play();
      } catch {
        if (active && !failed) fallback();
      }
    }, { threshold: [0, playRatio] });
    observer.observe(stage);
    canvas.addEventListener("webglcontextlost", fallback);
    motion.addEventListener("change", syncMotion);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      motion.removeEventListener("change", syncMotion);
      view?.dispose();
    };
  }, [side]);

  return (
    <figure>
      <div className="landing-technique-stage" ref={stageRef} data-technique={state}>
        {state === "fallback" && <img src={image} alt={label} width={960} height={480} decoding="async" />}
        <canvas role="img" aria-label={label} aria-hidden={state !== "ready"} />
        {side === "right" && <div className="landing-pluck-notes" aria-hidden="true">
          {noteNames.map((note) => <span className="landing-pluck-note" key={note}>♪ {note}</span>)}
        </div>}
      </div>
      <figcaption>
        <strong>{title}</strong>
        <p>{description}</p>
      </figcaption>
    </figure>
  );
}
