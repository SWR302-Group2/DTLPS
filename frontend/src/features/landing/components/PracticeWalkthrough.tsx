import { useState, type CSSProperties } from "react";
import { ChevronRight, Headphones, Mic, Repeat2, Target } from "lucide-react";
import { songs } from "@/features/songs/catalog";
import { noteNames, notePitch } from "@/features/songs/notation";
import { percent } from "@/lib/practiceStorage";

const song = songs[0];
const reference = notePitch(1, 0, "dan-tranh");
const steps = [
  { title: "Nghe mẫu", description: "Chọn đoạn và tốc độ rồi bấm Nghe mẫu. Nốt đang phát sẽ sáng trên bản tập.", preview: song.title, icon: Headphones },
  { title: "Hiệu chỉnh micro", description: "Bật micro và gảy thử. Khi thấy Đã nhận nốt, bấm Hiệu chỉnh 8 nhịp.", preview: "Tín hiệu micro", icon: Mic },
  { title: "Tập với micro", description: "Gảy theo nốt sáng. Cuối lượt, xem nốt nào gảy sớm, trễ hoặc lệch cao độ.", preview: "Kết quả lượt tập", icon: Target },
];
const wave = [12, 18, 30, 22, 42, 60, 48, 72, 98, 63, 86, 50, 66, 36, 45, 28, 19, 32, 17, 22, 11, 15, 8, 11];
const exampleResults = [
  { label: "Đúng nhịp", correct: 6 },
  { label: "Đúng cao độ", correct: 5 },
];

export function PracticeWalkthrough() {
  const [selected, select] = useState(0);
  const { description, preview } = steps[selected];

  return (
    <section className="landing-walkthrough" id="cach-luyen-tung-doan" aria-labelledby="walkthrough-title">
      <div className="landing-walkthrough-copy">
        <h3 id="walkthrough-title">Cách luyện từng đoạn</h3>
        <fieldset className="landing-walkthrough-steps" aria-label="Chọn bước luyện">
          {steps.map(({ title, icon: Icon }, index) => (
            <label className="landing-walkthrough-step" key={title}>
              <input type="radio" name="landing-practice-step" checked={index === selected}
                aria-controls="walkthrough-preview" onChange={() => select(index)} />
              <Icon size={19} aria-hidden="true" />
              <span>{title}</span>
              <ChevronRight size={16} className="landing-walkthrough-chevron" aria-hidden="true" />
            </label>
          ))}
        </fieldset>
        <p className="landing-walkthrough-description" aria-live="polite">{description}</p>
      </div>
      <div className="landing-walkthrough-stage" id="walkthrough-preview" role="region" aria-label="Minh họa bước luyện" data-reveal>
        <article className="landing-walkthrough-paper" key={selected} aria-labelledby="walkthrough-preview-title">
          <header>
            <h4 id="walkthrough-preview-title">{preview}</h4>
            <span>Minh họa</span>
          </header>
          {selected === 0 && (
            <>
              <p className="landing-walkthrough-detail">Câu 1 · Nhịp {song.beatsPerBar}/4 · {song.bpm} BPM</p>
              <div className="landing-demo-measures">
                {song.measures.slice(0, 2).map((measure, index) => (
                  <div className="landing-demo-measure" key={index}>
                    <span>Ô {index + 1}</span>
                    <div>
                      {measure.map((note) => (
                        <strong className="landing-demo-note" key={note.id}
                          style={{ "--note-delay": `${(index * song.beatsPerBar + note.beat) * 60 / song.bpm}s` } as CSSProperties}>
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
      </div>
    </section>
  );
}
