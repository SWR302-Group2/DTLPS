import { useState, type CSSProperties } from "react";
import { AudioLines } from "lucide-react";
import { feedbackLabels, type Feedback } from "@/features/practice/scoring";
import { bridgeX, noteRevealAt, pluckRatio, referenceStrings, stringCount, stringEnd } from "../instrument/strings";

const exampleFeedback = [
  { note: referenceStrings[0].name, feedback: { rhythm: "on", pitch: "right", timingMs: 15, cents: 6 } },
  { note: referenceStrings[1].name, feedback: { rhythm: "late", pitch: "right", timingMs: 120, cents: 12 } },
  { note: referenceStrings[2].name, feedback: { rhythm: "on", pitch: "flat", timingMs: 20, cents: -58 } },
] satisfies { note: string; feedback: Feedback }[];

export function ScoreDemo() {
  const [selected, select] = useState<number | null>(null);
  const active = selected === null ? undefined : referenceStrings[selected];

  return (
    <div className="landing-project-demo" data-score-note={selected ?? undefined}>
      <div className="landing-score-board">
        <h3><AudioLines size={18} aria-hidden="true" /> Ví dụ kết quả từng nốt</h3>
        <ol className="landing-score-notes" role="list" aria-label="Năm ký hiệu đàn tranh">
          {referenceStrings.map(({ name, pitch, index }, order) => (
            <li key={index} style={{ "--note-start": noteRevealAt(order) } as CSSProperties}>
              <button type="button" aria-pressed={selected === order} aria-controls="landing-string-guide"
                onClick={() => select(selected === order ? null : order)}>
                <strong>{name}</strong>
                <span>{pitch}</span>
              </button>
            </li>
          ))}
        </ol>
        <figure id="landing-string-guide" className="landing-string-guide">
          <div className="landing-string-visual" data-model="waiting" role="img"
            aria-label="Đàn tranh 16 dây với dây mẫu Hò C4">
            <div className="landing-string-body" aria-hidden="true">
              <canvas className="landing-guide-wave" />
              {Array.from({ length: stringCount }, (_, index) => {
                const order = referenceStrings.findIndex((string) => string.index === index);
                const note = referenceStrings[order];
                const bridge = 0.5 + 0.5 * bridgeX(index) / stringEnd;
                const pluck = bridge + (1 - bridge) * pluckRatio;
                return (
                  <span key={index} className="landing-guide-string" data-pluck-at={note ? pluck : undefined}
                    style={{ "--bridge-at": `${bridge * 100}%`, "--pluck-at": `${pluck * 100}%`, "--pluck-offset": `${pluckRatio * 100}%` } as CSSProperties}>
                    {note && <>
                      <span className="landing-guide-pluck" data-note={note.name} data-active={selected === order}
                        data-muted={selected !== null && selected !== order} style={{ "--note-start": noteRevealAt(order) } as CSSProperties} />
                      <span className="landing-guide-flying-note">♪ {note.name}</span>
                    </>}
                  </span>
                );
              })}
            </div>
            <canvas className="landing-string-model" aria-hidden="true" />
            <div className="landing-pluck-notes" aria-hidden="true">
              {referenceStrings.map(({ name }) => <span className="landing-pluck-note" key={name}>♪ {name}</span>)}
            </div>
          </div>
          <figcaption aria-live="polite">
            {active ? `Gảy tại điểm đánh dấu để chơi nốt ${active.name} (${active.pitch}).` : "Chọn một nốt để xem vị trí gảy."}
          </figcaption>
        </figure>
        <ol className="landing-feedback" role="list" aria-label="Nhịp và cao độ của ba nốt đầu">
          {exampleFeedback.map(({ note, feedback }) => {
            const labels = feedbackLabels(feedback);
            return (
              <li key={note} data-correct={feedback.rhythm === "on" && feedback.pitch === "right"}>
                <strong>{note}</strong>
                <span>{labels.rhythm}</span>
                <span>{labels.pitch}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
