import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, AudioLines, Check, ChevronRight, Headphones, Mic, Music2, Play, RotateCcw, Square, Timer } from "lucide-react";
import { NotFound } from "@/shared/components/NotFound";
import { latestCalibration, percent, saveAttempt } from "@/lib/practiceStorage";
import { songs } from "@/features/songs/catalog";
import { instruments, noteNames, notePitch, type InstrumentId, type Song, type Speed } from "@/features/songs/notation";
import { ScoreBoard } from "../components/ScoreBoard";
import { useGrading } from "../hooks/useGrading";
import { useSample } from "../hooks/useSample";
import { feedbackLabels, makeExercise, type Summary } from "../scoring";

export function PracticePage() {
  const { songId } = useParams();
  const song = songs.find((item) => item.id === songId);
  return song ? <PracticeSong key={song.id} song={song} /> : <NotFound />;
}

function PracticeSong({ song }: { song: Song }) {
  const [params, setParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [calibration] = useState(latestCalibration);
  const transport = useRef<HTMLElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const section = song.sections.find((item) => item.id === params.get("doan")) ?? song.sections[0];
  const speed: Speed = params.get("tocdo") === "75" ? 0.75 : 1;
  const instrument: InstrumentId = params.get("dan") === "co-tranh" ? "co-tranh" : "dan-tranh";
  const exercise = useMemo(() => makeExercise(song, section, speed, instrument), [song, section, speed, instrument]);
  const calibrationPath = `/hieu-chinh?${new URLSearchParams({ ve: pathname + search })}`;

  function complete(summary: Summary) {
    return saveAttempt({
      ...summary, id: crypto.randomUUID(), songId: song.id, songTitle: song.title,
      version: song.version, sectionId: section.id, sectionName: section.name,
      instrument, speed, finishedAt: Date.now(),
    });
  }

  const sample = useSample();
  const grading = useGrading(exercise, complete);
  const { view, clear } = grading;
  const stopSample = sample.stop;
  useEffect(() => {
    clear();
    stopSample();
  }, [exercise, clear, stopSample]);
  useEffect(() => {
    if (view.result) resultHeading.current?.focus();
  }, [view.result]);

  function change(key: string, value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set(key, value);
      return next;
    }, { replace: true });
  }

  const gradingBusy = view.phase === "active" || view.phase === "opening";
  const listening = sample.elapsed !== null;
  const running = gradingBusy || listening;
  useEffect(() => {
    if (running && window.matchMedia("(max-width: 700px)").matches) {
      transport.current?.scrollIntoView({ block: "start" });
    }
  }, [running]);
  const cursor = listening ? sample.elapsed : view.phase === "active" ? view.elapsed : null;
  const counting = view.phase === "active" && view.elapsed < 0;
  const count = Math.min(song.beatsPerBar, Math.floor((view.elapsed + exercise.countIn) / exercise.beatSeconds) + 1);
  const time = Math.max(0, cursor ?? (view.result ? exercise.duration : 0));
  const pitch = notePitch(1, 0, instrument);
  const gradeable = instruments[instrument].acceptsMicrophone;
  const mistakes = view.result ? exercise.targets.filter(({ note }) => {
    const feedback = view.feedback[note.id];
    return feedback?.rhythm !== "on" || feedback?.pitch !== "right";
  }) : [];

  async function startGraded() {
    stopSample();
    if (!calibration || view.needsCalibration) {
      void navigate(calibrationPath);
      return;
    }
    await grading.start();
  }

  return (
    <div className="practice-page">
      <Link className="back-link" to="/thu-vien"><ArrowLeft size={16} /> Thư viện</Link>
      <header className="page-intro practice-intro">
        <h1>{song.title}</h1>
        <p><strong>{song.focus}.</strong> {song.description}</p>
      </header>

      <div className="practice-layout">
        <div className="practice-main">
          <section className="panel transport" ref={transport} aria-label="Điều khiển bài tập">
            <div className="practice-fields">
              <label className="field">Đoạn tập
                <select value={section.id} disabled={gradingBusy || listening} onChange={(event) => change("doan", event.target.value)}>
                  {song.sections.map((item) => <option key={item.id} value={item.id}>{item.name} · Ô {item.firstBar}–{item.lastBar}</option>)}
                </select>
              </label>
              <label className="field">Tốc độ
                <select value={speed * 100} disabled={gradingBusy || listening} onChange={(event) => change("tocdo", event.target.value)}>
                  <option value="100">100%</option>
                  <option value="75">75%</option>
                </select>
              </label>
              <label className="field">Nhạc cụ
                <select value={instrument} disabled={gradingBusy || listening} onChange={(event) => change("dan", event.target.value)}>
                  <option value="dan-tranh">Đàn tranh</option>
                  <option value="co-tranh">Cổ tranh · nghe mẫu</option>
                </select>
              </label>
            </div>
            <div className="button-row">
              <button className="button secondary" disabled={gradingBusy} onClick={() => {
                if (listening) stopSample();
                else {
                  clear();
                  void sample.play(exercise.events, exercise.duration);
                }
              }}>{listening ? <Square size={15} /> : <Headphones size={18} />}{listening ? "Dừng nghe mẫu" : "Nghe mẫu"}</button>
              {gradingBusy ? <button className="button primary" onClick={() => grading.stop()}><Square size={15} /> {view.phase === "opening" ? "Hủy mở micro" : "Dừng tập"}</button> :
                <button className="button primary" disabled={!gradeable} onClick={() => void startGraded()}>
                  {view.result ? <RotateCcw size={17} /> : <Play size={16} />}
                  {view.result ? "Tập lại đoạn này" : "Tập với micro"}
                </button>}
            </div>
            {!gradeable && <p className="small muted">Chọn Đàn tranh để tập với micro.</p>}
            {view.phase === "opening" && <p className="small muted" role="status">Đang mở micro…</p>}
            {(view.message || sample.error) && (
              <div className="notice warning" role="status">
                <span>{view.message || sample.error}</span>
                {view.needsCalibration && <Link to={calibrationPath}>Thiết lập micro <ArrowRight size={15} /></Link>}
              </div>
            )}
          </section>

          {view.result && (
            <section className="panel result" aria-labelledby="result-title">
              <div className="result-heading">
                <span className="feature-icon"><Check size={21} /></span>
                <div><h2 id="result-title" ref={resultHeading} tabIndex={-1}>Kết quả lượt tập</h2>
                  <p>{view.result.saved ? "Đã lưu trong trình duyệt này." : "Chưa lưu được kết quả. Hãy kiểm tra cài đặt lưu dữ liệu trước lượt tập tiếp theo."}</p></div>
              </div>
              <div className="result-scores">
                <div><span>Đúng nhịp</span><strong>{percent(view.result.summary.rhythmCorrect, view.result.summary.total)}%</strong>
                  <small>{view.result.summary.rhythmCorrect}/{view.result.summary.total} nốt</small></div>
                <div><span>Đúng cao độ</span><strong>{percent(view.result.summary.pitchCorrect, view.result.summary.total)}%</strong>
                  <small>{view.result.summary.pitchCorrect}/{view.result.summary.total} nốt</small></div>
              </div>
              <p className="result-counts">
                <span>Nốt bỏ lỡ <strong>{view.result.summary.missed}</strong></span><span>·</span>
                <span>Nốt thừa <strong>{view.result.summary.extras}</strong></span><span>·</span>
                <span>Chưa rõ cao độ <strong>{view.result.summary.unclear}</strong></span>
              </p>
              {mistakes.length > 0 && (
                <details className="mistakes">
                  <summary>Nốt cần tập lại ({mistakes.length})</summary>
                  <ul>{mistakes.map(({ note }) => {
                    const feedback = view.feedback[note.id];
                    const labels = feedback ? feedbackLabels(feedback) : null;
                    return <li key={note.id}>Ô {note.bar} · phách {(note.beat + 1).toLocaleString("vi-VN")} · <strong>{noteNames[note.degree - 1]}</strong>
                      <span>{labels?.rhythm ?? "Bỏ lỡ"}{labels?.pitch ? ` · ${labels.pitch}` : ""}</span>
                    </li>;
                  })}</ul>
                </details>
              )}
              <Link className="inline-link" to="/tien-do">Xem tiến độ <ArrowRight size={16} /></Link>
            </section>
          )}

          <section className="panel score-panel" aria-labelledby="score-title">
            <header className="score-heading">
              <div><h2 id="score-title">Bản ký hiệu</h2><p>{section.name} · {song.beatsPerBar}/4 · {exercise.targets.length} nốt</p></div>
              <div className="beat-display" data-running={view.phase === "active"}>
                <Timer size={16} />
                {counting ? <strong>Đếm vào {count}/{song.beatsPerBar}</strong> :
                  cursor === null ? <span>{Math.round(song.bpm * speed)} BPM</span> :
                    <strong>Phách {Math.min(song.beatsPerBar, Math.floor(time / exercise.beatSeconds) % song.beatsPerBar + 1)}</strong>}
              </div>
            </header>
            <progress className="play-progress" value={time} max={exercise.duration} aria-label="Tiến độ đoạn tập" />
            <ScoreBoard exercise={exercise} beats={song.beatsPerBar} cursor={cursor} feedback={view.feedback} />
            <div className="score-footer">
              <span><AudioLines size={16} /> {view.phase === "active" ? (counting ? "Chờ hết nhịp đếm rồi bắt đầu gảy." : "Đang chấm qua micro") : listening ? "Đang nghe mẫu" : "↑ Quãng cao · ↓ Quãng thấp"}</span>
              <span role="status">{view.latest && <strong>{view.latest}</strong>}{view.extras > 0 && <> · Thừa {view.extras}</>}</span>
            </div>
          </section>
        </div>

        <aside className="practice-aside">
          <section className="panel side-panel">
            <div className="panel-heading"><span className="feature-icon"><Mic size={19} /></span><h2>Micro</h2></div>
            <p>{calibration ? `Đã lưu hiệu chỉnh cho ${calibration.label}.` : "Thiết lập micro trước lượt tập đầu tiên."}</p>
            <Link to={calibrationPath} className="inline-link">Thiết lập micro <ChevronRight size={16} /></Link>
          </section>
          <section className="panel side-panel">
            <div className="panel-heading"><span className="feature-icon"><Music2 size={19} /></span><h2>Cách đọc</h2></div>
            <div className="legend-notes">{noteNames.map((name) => <span key={name}>{name}</span>)}</div>
            <p>Số dưới mỗi nốt là số phách cần giữ. Khi gặp ô Nghỉ, đếm đủ phách rồi gảy nốt tiếp theo.</p>
            <p className="reference-line">Dây mẫu <strong>Hò · {pitch.pitch}</strong></p>
          </section>
        </aside>
      </div>
    </div>
  );
}
