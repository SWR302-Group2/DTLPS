import { useId, useLayoutEffect, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import "./guide.css";

export type GuideStep = { target: string; title: string; detail: string };

const shown = new Set<string>();

function seen(key: string) {
  if (shown.has(key)) return true;
  try { return localStorage.getItem(key) === "done"; } catch { return false; }
}

export function Guide({ name, steps, finishLabel = "Hoàn tất", onFinish }: {
  name: string; steps: readonly GuideStep[]; finishLabel?: string; onFinish?: () => void;
}) {
  const key = `luyen-tranh.guide.${name}.v1`;
  const [index, setIndex] = useState(() => seen(key) ? -1 : 0);
  const step = steps[index];

  function dismiss() {
    shown.add(key);
    try { localStorage.setItem(key, "done"); } catch { /* Hướng dẫn vẫn đóng trong phiên này. */ }
    setIndex(-1);
  }

  const last = index === steps.length - 1;
  return <>
    <button type="button" className="button secondary guide-launch" onClick={() => setIndex(0)}>
      <CircleHelp size={16} aria-hidden="true" /> Hướng dẫn
    </button>
    {step && <Spotlight step={step} index={index} count={steps.length} last={last}
      action={last ? finishLabel : "Tiếp theo"} dismiss={dismiss}
      advance={() => {
        if (!last) setIndex(index + 1);
        else { dismiss(); onFinish?.(); }
      }} back={() => setIndex(index - 1)} />}
  </>;
}

function Spotlight({ step, index, count, last, action, dismiss, advance, back }: {
  step: GuideStep; index: number; count: number; last: boolean; action: string;
  dismiss: () => void; advance: () => void; back: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const hole = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const layer = dialog.current!;
    const previous = document.activeElement;
    layer.showModal();
    return () => {
      layer.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const layer = dialog.current!;
    const windowButton = hole.current!;
    const panel = card.current!;
    const target = document.getElementById(step.target);
    target?.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });

    function position() {
      const bounds = layer.getBoundingClientRect();
      const rect = target?.getBoundingClientRect();
      windowButton.hidden = !rect?.width || !rect.height || rect.bottom <= bounds.top + 2 || rect.top >= bounds.bottom - 2;
      if (windowButton.hidden || !rect) {
        panel.style.left = `${Math.max(12, (bounds.width - panel.offsetWidth) / 2)}px`;
        panel.style.top = `${Math.max(12, (bounds.height - panel.offsetHeight) / 2)}px`;
        return;
      }

      const left = Math.max(2, rect.left - bounds.left - 4);
      const top = Math.max(2, rect.top - bounds.top - 4);
      const right = Math.min(bounds.width - 2, rect.right - bounds.left + 4);
      const bottom = Math.min(bounds.height - 2, rect.bottom - bounds.top + 4);
      Object.assign(windowButton.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      const below = bottom + 14;
      const above = top - 14 - panel.offsetHeight;
      const preferredTop = below + panel.offsetHeight <= bounds.height - 12 ? below : above;
      panel.style.top = `${Math.max(12, Math.min(preferredTop, bounds.height - panel.offsetHeight - 12))}px`;
      panel.style.left = `${Math.max(12, Math.min(left, bounds.width - panel.offsetWidth - 12))}px`;
    }

    position();
    const frame = requestAnimationFrame(() => {
      target?.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      position();
    });
    heading.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    if (target) observer.observe(target);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [step.target]);

  function go() {
    if (last) dialog.current?.close();
    advance();
  }

  return <dialog ref={dialog} className="guide-layer" aria-labelledby={id} aria-describedby={`${id}-detail`}
    onCancel={(event) => { event.preventDefault(); dismiss(); }}>
    <button type="button" ref={hole} className="guide-hole" tabIndex={-1} aria-label={`${step.title}. ${action}`} onClick={go} />
    <section ref={card} className="guide-card">
      {count > 1 && <span className="guide-position">Bước {index + 1}/{count}</span>}
      <h2 ref={heading} id={id} tabIndex={-1}>{step.title}</h2>
      <p id={`${id}-detail`}>{step.detail}</p>
      <div className="guide-actions">
        <button type="button" className="button secondary" onClick={dismiss}>Bỏ qua</button>
        {index > 0 && <button type="button" className="button secondary" onClick={back}>Quay lại</button>}
        <button type="button" className="button primary" onClick={go}>{action}</button>
      </div>
    </section>
  </dialog>;
}
