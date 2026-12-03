import { noteRevealAt } from "./strings";
import type { createScoreScene } from "./score-scene";
import { gsap, paintOnTick } from "../motion";

export function mountScoreGuide(score: HTMLElement) {
  const visual = score.querySelector<HTMLElement>(".landing-string-visual");
  const board = visual?.querySelector<HTMLElement>(".landing-string-body");
  const model = visual?.querySelector<HTMLCanvasElement>(".landing-string-model");
  const canvas = board?.querySelector("canvas");
  const context = canvas?.getContext("2d");
  if (!visual || !board || !canvas || !model || !context) return;

  const wires = Array.from(board.querySelectorAll<HTMLElement>("[data-pluck-at]"));
  const notes = Array.from(visual.querySelectorAll<HTMLElement>(".landing-pluck-note"));
  const flying = wires.map((wire) => wire.querySelector<HTMLElement>(".landing-guide-flying-note"));
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const strikes = wires.map(() => ({ age: -1, tween: undefined as gsap.core.Tween | undefined }));
  const flightEase = gsap.parseEase("power2.out");
  let view: ReturnType<typeof createScoreScene> = null;
  let resize: ResizeObserver | undefined;
  let disposed = false;
  let wasVisible = false;
  let previous = 0;
  const clear = () => {
    paint.cancel();
    strikes.forEach((strike, index) => {
      strike.tween?.kill();
      strike.tween = undefined;
      strike.age = -1;
      wires[index].removeAttribute("data-ringing");
    });
    for (const note of flying) if (note?.style.opacity) gsap.set(note, { opacity: 0 });
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const drawDiagram = (ages: readonly number[]) => {
    const width = board.clientWidth;
    const height = board.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, 1.65);
    const pixels = [Math.round(width * density), Math.round(height * density)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      canvas.width = pixels[0];
      canvas.height = pixels[1];
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    context.strokeStyle = "#fff0bd";
    context.lineWidth = 1.45;
    const strength = Math.min(4.2, height * 0.035);
    wires.forEach((wire, index) => {
      const time = ages[index];
      const note = flying[index];
      const progress = gsap.utils.clamp(0, 1, time / 0.7);
      if (note && progress > 0 && progress < 1) {
        const drift = (index - 2.75) * gsap.utils.clamp(24, 37, window.innerWidth * 0.026);
        gsap.set(note, {
          xPercent: -50, x: drift * flightEase(progress), y: -(29 + index % 2 * 11) * flightEase(progress),
          opacity: Math.min(progress / 0.22, (1 - progress) / 0.78),
        });
      } else if (note?.style.opacity && note.style.opacity !== "0") gsap.set(note, { opacity: 0 });
      if (time < 0) return;
      const origin = Number(wire.dataset.pluckAt);
      const y = wire.offsetTop + 0.5;
      const left = wire.offsetLeft;
      const length = wire.offsetWidth;
      context.beginPath();
      for (let step = 0; step <= 64; step += 1) {
        const along = step / 64;
        const age = time - Math.abs(along - origin) * 0.32;
        const envelope = age < 0 ? 0 : Math.max(0, 1 - age / 0.56) ** 2;
        const wave = strength * Math.sin(along * Math.PI) * envelope * Math.sin(age * 94);
        context.lineTo(left + length * along, y + wave);
      }
      context.stroke();
    });
  };

  const draw = () => {
    const ages = strikes.map(({ age }) => age);
    if (view) {
      const note = score.dataset.scoreNote;
      view.draw(motion.matches ? 1 : previous, note === undefined ? null : Number(note), ages);
      if (visual.dataset.model !== "ready") visual.dataset.model = "ready";
    } else {
      drawDiagram(ages);
    }
  };
  const paint = paintOnTick(draw);
  const requestDraw = paint.request;
  const syncMotion = () => {
    clear();
    if (view) requestDraw();
  };
  const showDiagram = () => {
    model.removeEventListener("webglcontextlost", showDiagram);
    resize?.disconnect();
    view?.dispose();
    view = null;
    visual.dataset.model = "fallback";
    requestDraw();
  };
  const prepare = async () => {
    if (!window.ResizeObserver) {
      showDiagram();
      return;
    }
    try {
      const { createScoreScene } = await import("./score-scene");
      if (disposed || visual.dataset.model === "fallback") return;
      view = createScoreScene(model, notes);
      if (!view) {
        showDiagram();
        return;
      }
      view.resize();
      requestDraw();
      resize = new ResizeObserver(() => {
        view?.resize();
        if (view) requestDraw();
      });
      resize.observe(visual);
    } catch {
      if (!disposed) showDiagram();
    }
  };

  const nearby = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    void prepare();
  }, { rootMargin: "200px 0px" }) : null;
  const selection = new MutationObserver(() => {
    if (view) requestDraw();
  });
  visual.dataset.model = "waiting";
  if (nearby) nearby.observe(visual);
  else void prepare();
  selection.observe(score, { attributeFilter: ["data-score-note"] });
  model.addEventListener("webglcontextlost", showDiagram);
  motion.addEventListener("change", syncMotion);
  return {
    update(progress: number) {
      const bounds = score.getBoundingClientRect();
      const visible = bounds.top < window.innerHeight && bounds.bottom > 0;
      if (progress === previous && visible === wasVisible) return;
      wasVisible = visible;
      if (!visible && strikes.some(({ tween }) => tween)) clear();
      let delay = 0;
      let canceled = false;
      wires.forEach((wire, index) => {
        const threshold = noteRevealAt(index);
        const strike = strikes[index];
        if (visible && !motion.matches && progress > threshold && previous <= threshold) {
          strike.tween = gsap.fromTo(strike, { age: 0 }, {
            age: 0.82, duration: 0.82, delay, ease: "none", immediateRender: false,
            onStart: () => wire.setAttribute("data-ringing", ""),
            onUpdate: requestDraw,
            onComplete: () => {
              strike.age = -1;
              strike.tween = undefined;
              wire.removeAttribute("data-ringing");
              requestDraw();
            },
          });
          delay += 0.12;
        } else if (progress <= threshold && strike.tween) {
          strike.tween.kill();
          strike.tween = undefined;
          strike.age = -1;
          wire.removeAttribute("data-ringing");
          canceled = true;
        }
      });
      previous = progress;
      if (visible && (view || canceled)) requestDraw();
    },
    dispose() {
      disposed = true;
      nearby?.disconnect();
      selection.disconnect();
      resize?.disconnect();
      model.removeEventListener("webglcontextlost", showDiagram);
      motion.removeEventListener("change", syncMotion);
      clear();
      view?.dispose();
    },
  };
}
