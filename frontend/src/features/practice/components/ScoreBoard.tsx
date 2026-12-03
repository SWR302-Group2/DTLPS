import { useEffect, useMemo, useRef } from "react";
import { noteNames } from "@/features/songs/notation";
import { feedbackLabels, type Exercise, type Feedback } from "../scoring";

export function ScoreBoard({ exercise, beats, cursor, feedback }: {
  exercise: Exercise;
  beats: number;
  cursor: number | null;
  feedback: Record<string, Feedback>;
}) {
  const grouped = useMemo(() => {
    const bars = Array.from(new Set(exercise.events.map(({ note }) => note.bar)));
    return bars.map((bar) => [bar, exercise.events.filter(({ note }) => note.bar === bar)] as const);
  }, [exercise]);
  const active = cursor === null ? undefined : exercise.events.find((event) => cursor >= event.start && cursor < event.start + event.duration);
  const viewport = useRef<HTMLDivElement>(null);
  const highlighted = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = viewport.current;
    const note = highlighted.current;
    if (!box || !note) return;
    const bounds = box.getBoundingClientRect();
    const target = note.getBoundingClientRect();
    if (target.bottom > bounds.bottom - 8) box.scrollTop += target.bottom - bounds.bottom + 16;
    if (target.top < bounds.top + 8) box.scrollTop += target.top - bounds.top - 16;
  }, [active?.note.bar]);

  return (
    <div className="score-viewport" ref={viewport} role="region" aria-label="Các ô nhịp" tabIndex={0}>
      <div className="measures">
        {grouped.map(([bar, events]) => (
          <div className="measure" key={bar} ref={active?.note.bar === bar ? highlighted : undefined}>
            <div className="measure-title">Ô {bar}</div>
            <div className="measure-grid" style={{ gridTemplateColumns: `repeat(${beats * 2}, minmax(0, 1fr))` }}>
              {events.map((event) => {
                const { note } = event;
                const result = feedback[note.id];
                const labels = result ? feedbackLabels(result) : null;
                const rest = note.degree === 0;
                const label = rest ? "Nghỉ" : noteNames[note.degree - 1];
                const selected = active?.note.id === note.id;
                const color = result
                  ? (result.rhythm === "on" && result.pitch === "right" ? "matched" : result.rhythm === "missed" ? "missed" : "needs-review")
                  : "";
                return (
                  <div key={note.id} className={`score-note ${rest ? "rest" : ""} ${color}`.trim()} data-note-id={note.id}
                    aria-current={selected ? "step" : undefined}
                    style={{ gridColumn: `${note.beat * 2 + 1} / span ${note.length * 2}` }}>
                    <strong>{label}{note.octave !== 0 && !rest && <sup aria-label={note.octave > 0 ? "quãng cao" : "quãng thấp"}>{note.octave > 0 ? "↑" : "↓"}</sup>}</strong>
                    <span className="note-detail">{labels?.rhythm ?? `${note.length.toLocaleString("vi-VN")} phách`}</span>
                    {labels?.pitch && <span className="note-detail">{labels.pitch}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
