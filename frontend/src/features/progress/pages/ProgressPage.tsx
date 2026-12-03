import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Music2, Timer } from "lucide-react";
import repeatVisual from "@/features/landing/assets/3d/lesson-repeat.webp";
import { instruments } from "@/features/songs/notation";
import { attempts, percent } from "@/lib/practiceStorage";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function ProgressPage() {
  const [history, setHistory] = useState(attempts);
  useEffect(() => {
    const refresh = () => setHistory(attempts());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const latest = history[0];
  const unique = new Set(history.map(({ songId }) => songId)).size;

  return (
    <div className="page-narrow">
      <header className="page-intro">
        <h1>Tiến độ luyện tập</h1>
        <p>Xem kết quả đã lưu trên trình duyệt này và tập lại đúng đoạn đã chọn.</p>
      </header>
      {latest && <dl className="stats-grid" aria-label="Tổng quan tiến độ">
        <div className="stat"><dt><Music2 size={18} aria-hidden="true" /> Bài đã luyện</dt><dd>{unique}</dd></div>
        <div className="stat"><dt><Timer size={18} aria-hidden="true" /> Lượt hoàn thành</dt><dd>{history.length}</dd></div>
        <div className="stat"><dt><CalendarDays size={18} aria-hidden="true" /> Lần luyện gần nhất</dt><dd className="stat-date">{dateFormat.format(latest.finishedAt)}</dd></div>
      </dl>}
      <section className="panel history" aria-labelledby="history-title">
        <h2 id="history-title">Lịch sử luyện</h2>
        {history.length === 0 ? (
          <div className="history-empty">
            <div>
              <h3>Chưa có lượt luyện</h3>
              <p>Hoàn thành một lượt có chấm để xem nhịp và cao độ tại đây.</p>
              <Link className="button primary" to="/thu-vien">Chọn bài tập <ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
            <img src={repeatVisual} width={960} height={456} alt="" />
          </div>
        ) : (
          <ul className="history-list">
            {history.map((attempt) => (
              <li key={attempt.id} className="history-row">
                <div className="history-title">
                  <strong>{attempt.songTitle}</strong>
                  <span>{attempt.sectionName} · {instruments[attempt.instrument].name} · {attempt.speed * 100}%</span>
                  <time dateTime={new Date(attempt.finishedAt).toISOString()}>{dateFormat.format(attempt.finishedAt)}</time>
                </div>
                <div className="history-scores">
                  <span>Nhịp <strong>{percent(attempt.rhythmCorrect, attempt.total)}%</strong></span>
                  <span>Cao độ <strong>{percent(attempt.pitchCorrect, attempt.total)}%</strong></span>
                </div>
                <Link className="button secondary compact" to={`/luyen/${attempt.songId}?${new URLSearchParams({
                  doan: attempt.sectionId, tocdo: String(attempt.speed * 100), dan: attempt.instrument,
                })}`}>Tập lại <ArrowRight size={15} /></Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
