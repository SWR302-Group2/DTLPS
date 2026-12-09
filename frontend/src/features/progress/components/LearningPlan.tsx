import { useState } from "react";
import { Link } from "react-router-dom";
import { auth, useAccount } from "@/features/auth/account";
import { catalogApi } from "@/features/songs/useCatalog";
import type { Song } from "@/features/songs/notation";
import type { Attempt } from "@/lib/practiceStorage";

export function LearningPlan({ history, songs, loading }: {
  history: Attempt[]; songs: readonly Song[]; loading: boolean;
}) {
  const { user } = useAccount();
  const [feedback, setFeedback] = useState<{ id: string; advice: string; error: string }>();
  const [busy, setBusy] = useState(false);
  const latest = history[0];
  const next = history.find((attempt) => songs.some((song) => song.id === attempt.songId &&
    song.graded !== false && song.sections.some((section) => section.id === attempt.sectionId)));
  const beginner = songs.find((song) => song.graded !== false);
  const needsRhythm = next && next.rhythmCorrect <= next.pitchCorrect;
  const mastered = next && next.rhythmCorrect === next.total && next.pitchCorrect === next.total;
  const practiced = new Set(history.map((attempt) => attempt.songId));
  const newSong = mastered && next.speed === 1 && next.sectionId === "ca-bai"
    ? songs.find((song) => song.graded !== false && !practiced.has(song.id)) : undefined;

  async function requestAdvice(attempt: Attempt) {
    setBusy(true);
    setFeedback(undefined);
    try {
      const session = (await auth?.getSession())?.data.session;
      if (!session || session.user.id !== user?.id) throw new Error("Hãy đăng nhập lại.");
      const { total, rhythmCorrect, pitchCorrect, missed, extras } = attempt;
      const response = await fetch(`${catalogApi}/api/coaching`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ total, rhythmCorrect, pitchCorrect, missed, extras }),
        signal: AbortSignal.timeout(25000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.detail ?? "Chưa nhận được lời khuyên. Hãy thử lại.");
      setFeedback({ id: attempt.id, advice: result.advice, error: "" });
    } catch (error) {
      setFeedback({ id: attempt.id, advice: "", error: error instanceof TypeError
        ? "Chưa kết nối được trợ giảng." : (error as Error).message });
    } finally { setBusy(false); }
  }

  return <section className="panel history" aria-labelledby="plan-title">
    <h2 id="plan-title">Lộ trình luyện tập</h2>
    {loading ? <p>Đang tải thư viện…</p> : newSong ? <p>Thử bài mới ở 75% tốc độ.{" "}
      <Link to={`/luyen/${newSong.id}?tocdo=75`}>{newSong.title}</Link></p> : next ? <>
      <p>{mastered
        ? "Lượt gần nhất đã đúng nhịp và cao độ. Thử tập cả bài ở tốc độ gốc."
        : needsRhythm
          ? "Ưu tiên nhịp. Nghe mẫu rồi gảy theo phách ở 75% tốc độ."
          : "Ưu tiên cao độ. Kiểm tra dây đàn rồi gảy chậm từng nốt ở 75% tốc độ."}</p>
      <Link className="button secondary" to={`/luyen/${next.songId}?${new URLSearchParams(
        mastered ? { tocdo: "100" }
          : { doan: next.sectionId, tocdo: "75", dan: next.instrument },
      )}`}>{next.songTitle}</Link>
    </> : beginner ? <p>Bắt đầu với <Link to={`/luyen/${beginner.id}?tocdo=75`}>{beginner.title}</Link>.</p>
      : <p>Thư viện chưa có bài chấm điểm.</p>}
    {latest && <div>
      <h3>Trợ giảng AI</h3>
      <p>Gửi số liệu điểm của lượt gần nhất để nhận lời khuyên luyện tập.</p>
      {user && catalogApi ? <button type="button" className="button secondary" disabled={busy}
        onClick={() => void requestAdvice(latest)}>{busy ? "Đang phân tích…" : "Xin lời khuyên AI"}</button>
        : catalogApi ? <Link to="/dang-nhap">Đăng nhập để xin lời khuyên</Link> : <p>Chưa kết nối máy chủ trợ giảng.</p>}
      {feedback?.id === latest.id && (feedback.error
        ? <p role="alert">{feedback.error}</p>
        : <p role="status" style={{ whiteSpace: "pre-line" }}>{feedback.advice}</p>)}
    </div>}
  </section>;
}
