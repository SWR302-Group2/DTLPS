import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollToPlugin, ScrollTrigger);

export { gsap, ScrollTrigger };

export function scrollLandingTo(top: number, onComplete?: () => void) {
  return gsap.to(window, {
    scrollTo: { y: top, autoKill: true },
    duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.8,
    ease: "power3.inOut",
    overwrite: "auto",
    onComplete,
  });
}

export function paintOnTick(draw: () => void) {
  const tick = () => {
    gsap.ticker.remove(tick);
    draw();
  };
  return {
    request: () => gsap.ticker.add(tick),
    cancel: () => gsap.ticker.remove(tick),
  };
}

export function bindLandingControls(landing: HTMLElement, motion: MediaQueryList) {
  const events = new AbortController();
  const controls = Array.from(landing.querySelectorAll<HTMLElement>(".landing-nav a, .button"));
  const questions = Array.from(landing.querySelectorAll<HTMLDetailsElement>(".landing-questions details"));
  const arrows = questions.map((question) => question.querySelector("svg")).filter((arrow) => arrow !== null);
  const hover = new Set<HTMLElement>();
  const highlight = (control: HTMLElement) => gsap.to(control, {
    "--control-highlight": Number(hover.has(control) || control.getAttribute("aria-current") === "location"),
    duration: motion.matches ? 0.18 : 0,
    ease: "power2.out",
    overwrite: "auto",
  });
  const activeLinks = new MutationObserver((entries) => {
    for (const { target } of entries) if (target instanceof HTMLElement) highlight(target);
  });
  for (const control of controls) {
    control.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || control.matches(":disabled")) return;
      hover.add(control);
      highlight(control);
    }, { signal: events.signal });
    control.addEventListener("pointerleave", () => {
      hover.delete(control);
      highlight(control);
    }, { signal: events.signal });
    if (control.matches(".landing-nav a")) activeLinks.observe(control, { attributeFilter: ["aria-current"] });
  }
  const turnArrow = (question: HTMLDetailsElement) => gsap.to(question.querySelector("svg"), {
    rotation: question.open ? 180 : 0,
    duration: motion.matches ? 0.18 : 0,
    ease: "power2.out",
    overwrite: "auto",
  });
  for (const question of questions) {
    question.addEventListener("toggle", () => turnArrow(question), { signal: events.signal });
  }
  const sync = () => {
    controls.forEach(highlight);
    questions.forEach(turnArrow);
  };
  motion.addEventListener("change", sync);
  return () => {
    events.abort();
    activeLinks.disconnect();
    motion.removeEventListener("change", sync);
    gsap.killTweensOf([...controls, ...arrows]);
  };
}
