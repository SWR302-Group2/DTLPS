import { useEffect, useRef, useState } from "react";
import { noteNames } from "@/features/songs/notation";
import techniqueRender from "../assets/3d/technique-demo.webp";
import { gsap } from "../motion";

export function TechniqueDemo() {
  const demoRef = useRef<HTMLElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "fallback">("waiting");

  useEffect(() => {
    const demo = demoRef.current;
    const stage = demo?.querySelector(".landing-technique-stage");
    const canvas = stage?.querySelector("canvas");
    if (!demo || !stage || !canvas || !window.IntersectionObserver || !window.ResizeObserver) {
      setState("fallback");
      return;
    }
    const { dataset } = demo;
    const notes = Array.from(stage.querySelectorAll<HTMLElement>(".landing-pluck-note"));
    const cues = Array.from(stage.querySelectorAll<HTMLElement>(".landing-technique-cue"));
    const highlights = demo.querySelectorAll<HTMLElement>("[data-hand]");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const playRatio = 0.56;
    let view: Awaited<ReturnType<typeof import("../instrument/technique").createTechniqueScene>>;
    let active = true;
    let started = false;
    let failed = false;
    let visible = false;
    let played = false;
    let tween: gsap.core.Tween | undefined;
    const playback = { elapsed: -1 };

    function highlight(hand: "right" | "left" | null, immediate = false) {
      if (!immediate && (dataset.action ?? null) === hand) return;
      if (hand) dataset.action = hand;
      else delete dataset.action;
      gsap.to(highlights, {
        "--technique-focus": (_: number, element: HTMLElement) => Number(element.dataset.hand === hand),
        duration: immediate ? 0 : 0.15,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    function play() {
      if (!view || !visible || played || motion.matches) return;
      played = true;
      playback.elapsed = 0;
      tween = gsap.to(playback, {
        elapsed: view.duration,
        duration: view.duration,
        ease: "none",
        onUpdate: () => highlight(view?.draw(playback.elapsed) ?? null),
        onComplete: () => {
          playback.elapsed = -1;
          highlight(null);
        },
      });
    }

    function stop() {
      tween?.kill();
      playback.elapsed = -1;
      highlight(null, true);
    }

    function reset() {
      stop();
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
      stop();
      view?.dispose();
      view = null;
      setState("fallback");
    }

    const resize = new ResizeObserver(() => view?.resize(playback.elapsed));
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
        const next = await createTechniqueScene(canvas, notes, cues);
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
      stop();
      gsap.killTweensOf(highlights);
      observer.disconnect();
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      motion.removeEventListener("change", syncMotion);
      view?.dispose();
    };
  }, []);

  return (
    <figure className="landing-technique-demo" ref={demoRef}>
      <div className="landing-technique-stage" data-technique={state}>
        {state !== "ready" && (
          <img src={techniqueRender} alt="Hai tay đặt ở hai phía hàng ngựa đàn" width={1120} height={470} loading="lazy" decoding="async" />
        )}
        <canvas role="img" aria-label="Minh họa 3D cách gảy, nhấn và rung dây đàn tranh" aria-hidden={state !== "ready"} />
        <div className="landing-technique-cue" data-hand="right" aria-hidden="true"><span>Gảy dây</span></div>
        <div className="landing-technique-cue" data-hand="left" aria-hidden="true"><span>Nhấn dây</span></div>
        <div className="landing-pluck-notes" aria-hidden="true">
          {noteNames.map((note) => <span className="landing-pluck-note" key={note}>♪ {note}</span>)}
        </div>
      </div>
      <figcaption>
        <ol className="landing-technique-steps" role="list">
          <li data-hand="right">
            <span aria-hidden="true">1</span>
            <div>
              <strong>Tay phải gảy dây</strong>
              <p>Dùng móng gảy bật từng dây bên phải hàng ngựa đàn.</p>
            </div>
          </li>
          <li data-hand="left">
            <span aria-hidden="true">2</span>
            <div>
              <strong>Tay trái nhấn và rung</strong>
              <p>Nhấn dây bên trái hàng ngựa đàn để nâng cao độ. Nhấn, nhả nhẹ liên tiếp để tạo tiếng rung.</p>
            </div>
          </li>
        </ol>
      </figcaption>
    </figure>
  );
}
