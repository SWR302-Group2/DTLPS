import { noteRevealAt } from "./strings";

export function scoreVibration(score: HTMLElement) {
  const board = score.querySelector<HTMLElement>(".landing-string-body");
  const canvas = board?.querySelector("canvas");
  const context = canvas?.getContext("2d");
  if (!board || !canvas || !context) return;

  const wires = Array.from(board.querySelectorAll<HTMLElement>("[data-pluck-at]"));
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const strikes = new Map<HTMLElement, number>();
  let previous = 0;
  let frame = 0;

  const clear = () => {
    window.cancelAnimationFrame(frame);
    frame = 0;
    strikes.clear();
    for (const wire of wires) wire.removeAttribute("data-ringing");
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const draw = (now: number) => {
    frame = 0;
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
    for (const [wire, start] of strikes) {
      const time = (now - start) / 1000;
      if (time < 0) continue;
      if (time >= 0.82) {
        strikes.delete(wire);
        wire.removeAttribute("data-ringing");
        continue;
      }
      wire.toggleAttribute("data-ringing", true);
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
    }
    if (strikes.size) frame = window.requestAnimationFrame(draw);
  };

  motion.addEventListener("change", clear);
  return {
    update(progress: number) {
      if (progress === previous) return;
      const now = performance.now();
      const bounds = score.getBoundingClientRect();
      const visible = bounds.top < window.innerHeight && bounds.bottom > 0;
      if (!visible && strikes.size) clear();
      let delay = 0;
      wires.forEach((wire, index) => {
        const threshold = noteRevealAt(index);
        if (visible && !motion.matches && progress > threshold && previous <= threshold) {
          strikes.set(wire, now + delay);
          delay += 120;
        } else if (progress <= threshold) {
          strikes.delete(wire);
          wire.removeAttribute("data-ringing");
        }
      });
      previous = progress;
      if (strikes.size && !frame) frame = requestAnimationFrame(draw);
    },
    dispose() {
      motion.removeEventListener("change", clear);
      clear();
    },
  };
}
