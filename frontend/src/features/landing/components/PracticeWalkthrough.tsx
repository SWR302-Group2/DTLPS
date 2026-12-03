import { useEffect, useRef, useState } from "react";
import { Repeat2 } from "lucide-react";
import { songs } from "@/features/songs/catalog";
import { noteNames, notePitch } from "@/features/songs/notation";
import { percent } from "@/lib/practiceStorage";
import practiceSetup from "../assets/3d/practice-setup.webp";
import { gsap, ScrollTrigger } from "../motion";

const song = songs[0];
const beatDuration = 60 / song.bpm;
const reference = notePitch(1, 0, "dan-tranh");
const steps = [
  { title: "Nghe mẫu", description: "Chọn tốc độ vừa sức rồi nghe cách các nốt rơi vào từng phách.", preview: song.title },
  { title: "Hiệu chỉnh micro", description: "Gảy dây mốc theo 8 nhịp trên màn hình để căn độ trễ.", preview: "Tín hiệu micro" },
  { title: "Gảy và xem điểm", description: "Xem điểm nhịp và cao độ để biết nốt nào cần tập lại.", preview: "Kết quả lượt tập" },
];
const wave = [12, 18, 30, 22, 42, 60, 48, 72, 98, 63, 86, 50, 66, 36, 45, 28, 19, 32, 17, 22, 11, 15, 8, 11];
const exampleResults = [
  { label: "Đúng nhịp", correct: 6 },
  { label: "Đúng cao độ", correct: 5 },
];

export function PracticeWalkthrough() {
  const [selected, select] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const { description, preview } = steps[selected];

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || selected !== 0) return;
    const notes = panel.querySelectorAll<HTMLElement>(".landing-demo-note");
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const sequence = gsap.timeline({ paused: true });
      for (const note of notes) {
        const start = Number(note.dataset.beat) * beatDuration;
        const idleColor = getComputedStyle(note).color;
        sequence
          .set(note, { color: "#f5ce83", textShadow: "0 0 20px #efc66c85" }, start)
          .to(note, { color: idleColor, textShadow: "0 0 0 transparent", duration: beatDuration * 0.28, ease: "power1.out" },
            start + beatDuration * 0.72);
      }
      ScrollTrigger.create({
        trigger: panel,
        start: "top bottom-=16",
        once: true,
        onEnter: () => sequence.play(),
      });
    });
    return () => media.revert();
  }, [selected]);

  return (
    <section className="landing-walkthrough" id="cach-luyen-tung-doan" aria-labelledby="walkthrough-title">
      <header className="landing-walkthrough-heading">
        <h3 id="walkthrough-title">Cách luyện từng đoạn</h3>
        <p>Minh họa ba bước luyện một câu nhạc.</p>
      </header>
      <div className="landing-walkthrough-stage" id="walkthrough-preview" role="region" aria-label="Minh họa bước luyện">
        <article className="landing-walkthrough-panel" ref={panelRef} aria-labelledby="walkthrough-preview-title" data-reveal>
          <h4 id="walkthrough-preview-title">{preview}</h4>
          {selected === 0 && (
            <>
              <p className="landing-walkthrough-detail">Câu 1 · Nhịp {song.beatsPerBar}/4 · {song.bpm} BPM</p>
              <div className="landing-demo-measures">
                {song.measures.slice(0, 2).map((measure, index) => (
                  <div className="landing-demo-measure" key={index}>
                    <span>Ô {index + 1}</span>
                    <div>
                      {measure.map((note) => (
                        <strong className="landing-demo-note" key={note.id} data-beat={index * song.beatsPerBar + note.beat}>
                          {note.degree ? noteNames[note.degree - 1] : "Nghỉ"}
                        </strong>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {selected === 1 && (
            <>
              <p className="landing-walkthrough-detail">Dây mốc {reference.name} · {reference.pitch}</p>
              <div className="landing-demo-wave" aria-hidden="true">
                {wave.map((level, index) => <i key={index} style={{ height: `${level}%` }} />)}
              </div>
              <div className="landing-demo-beats">
                <strong>Nhịp 1 / 8</strong>
                <div aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <i key={index} />)}</div>
              </div>
            </>
          )}
          {selected === 2 && (
            <>
              <dl className="landing-demo-results">
                {exampleResults.map(({ label, correct }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <strong>{percent(correct, 7)}<small>%</small></strong>
                      <span>{correct}/7 nốt</span>
                      <div className="landing-demo-meter" aria-hidden="true"><i style={{ width: `${percent(correct, 7)}%` }} /></div>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="landing-demo-review"><Repeat2 size={16} aria-hidden="true" /> Tập lại ô 2 · Nốt Xang</p>
            </>
          )}
        </article>
        <img className="landing-walkthrough-art" src={practiceSetup} alt="" width={815} height={477} loading="lazy" decoding="async" />
      </div>
      <fieldset className="landing-walkthrough-steps" aria-label="Chọn bước luyện">
        {steps.map(({ title }, index) => (
          <label className="landing-walkthrough-step" key={title}>
            <input type="radio" name="landing-practice-step" checked={index === selected}
              aria-controls="walkthrough-preview" onChange={() => select(index)} />
            <span className="landing-walkthrough-index" aria-hidden="true">{index + 1}</span>
            <span>{title}</span>
          </label>
        ))}
      </fieldset>
      <p className="landing-walkthrough-description" aria-live="polite">{description}</p>
    </section>
  );
}
