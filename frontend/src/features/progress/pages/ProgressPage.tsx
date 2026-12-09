import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, AudioLines, CalendarDays, ChartNoAxesCombined, Music2, Timer } from "lucide-react";
import { instruments } from "@/features/songs/notation";
import { attempts, percent, type Attempt } from "@/lib/practiceStorage";
import { useAccount } from "@/features/auth/account";
import { catalogApi, useCatalog } from "@/features/songs/useCatalog";
import { LearningPlan } from "../components/LearningPlan";
import { loadProgress } from "../practiceSync";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function ProgressPage() {
  const { user } = useAccount();
  const ownerId = user?.id;
  const { songs, loading } = useCatalog();
  const [local, setLocal] = useState(attempts);
  const [server, setServer] = useState<{ ownerId: string; attempts: Attempt[] }>();
  const [issue, setIssue] = useState("");
  useEffect(() => {
    const refresh = () => setLocal(attempts());
    window.addEventListener("storage", refresh);
    window.addEventListener("practice-history-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("practice-history-change", refresh);
    };
  }, []);
  useEffect(() => {
    if (!catalogApi || !ownerId) return;
    const controller = new AbortController();
    const refresh = () => {
      setIssue("");
      void loadProgress(ownerId, songs, controller.signal).then((history) => {
        if (!controller.signal.aborted) setServer({ ownerId, attempts: history });
      }).catch(() => {
        if (!controller.signal.aborted) setIssue("Chưa tải được lịch sử máy chủ. Đang hiển thị dữ liệu sẵn có.");
      });
    };
    refresh();
    window.addEventListener("online", refresh);
    return () => { controller.abort(); window.removeEventListener("online", refresh); };
  }, [ownerId, songs]);
  const combined = new Map((server?.ownerId === ownerId ? server?.attempts ?? [] : []).map((item) => [item.id, item]));
  for (const attempt of local) {
    if (!attempt.ownerId || attempt.ownerId === ownerId) combined.set(attempt.remoteId ?? attempt.id, attempt);
  }
  const history = [...combined.values()].sort((a, b) => b.finishedAt - a.finishedAt);
  const latest = history[0];
  const unique = new Set(history.map(({ songId }) => songId)).size;

  return (
    <div className="page-narrow">
      <header className="page-intro">
        <span className="eyebrow"><ChartNoAxesCombined size={16} /> TIẾN ĐỘ</span>
        <h1>Tiến độ luyện tập</h1>
        <p>Xem kết quả luyện tập và tập lại đúng đoạn đã chọn.</p>
        {issue && <p role="status">{issue}</p>}
      </header>
      <div className="stats-grid">
        <div className="panel stat"><span className="feature-icon"><Music2 size={19} /></span><span>Bài đã luyện</span><strong>{unique}</strong></div>
        <div className="panel stat"><span className="feature-icon"><Timer size={19} /></span><span>Lượt hoàn thành</span><strong>{history.length}</strong></div>
        <div className="panel stat"><span className="feature-icon"><CalendarDays size={19} /></span><span>Lần luyện gần nhất</span><strong className="stat-date">{latest ? dateFormat.format(latest.finishedAt) : "—"}</strong></div>
      </div>
      <LearningPlan history={history} songs={songs} loading={loading} />
      <section className="panel history" aria-labelledby="history-title">
        <h2 id="history-title">Lịch sử luyện</h2>
        {history.length === 0 ? (
          <div className="empty">
            <span className="empty-icon"><AudioLines size={28} /></span>
            <h3>Chưa có lượt luyện</h3>
            <p>Chọn bài và hoàn thành một lượt Tập với micro để xem kết quả ở đây.</p>
            <Link className="button primary" to="/thu-vien">Chọn bài tập <ArrowRight size={17} /></Link>
          </div>
        ) : (
          <ul className="history-list">
            {history.map((attempt) => (
              <li key={attempt.id} className="history-row">
                <div className="history-title">
                  <strong>{attempt.songTitle}</strong>
                  <span>{attempt.sectionName} · {instruments[attempt.instrument].name} · {attempt.speed * 100}%</span>
                  <time dateTime={new Date(attempt.finishedAt).toISOString()}>{dateFormat.format(attempt.finishedAt)}</time>
                  {attempt.pendingMeasures && <span>Đang chờ đồng bộ</span>}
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
