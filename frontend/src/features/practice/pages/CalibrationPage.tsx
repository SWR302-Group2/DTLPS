import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, AudioLines, Check, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import setupVisual from "@/features/landing/assets/3d/microphone-setup.webp";
import { latestCalibration, saveCalibration } from "@/lib/practiceStorage";
import { instruments, notePitch, type Degree, type InstrumentId } from "@/features/songs/notation";
import { analysisDelay, type Meter } from "../audio/dsp";
import { microphoneError, type openMicrophone } from "../audio/input";
import { useMicrophone } from "../hooks/useMicrophone";
import { useSample } from "../hooks/useSample";
import { calculateOffset, centsFrom } from "../scoring";

const degrees: readonly Degree[] = [1, 2, 3, 4, 5];
const frequencyFormat = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
type OpenMic = NonNullable<Awaited<ReturnType<typeof openMicrophone>>>;
type Phase = "idle" | "opening" | "checking" | "calibrating";

export function CalibrationPage() {
  const [params] = useSearchParams();
  const requestedReturn = params.get("ve");
  const back = requestedReturn?.startsWith("/luyen/") ? requestedReturn : "/thu-vien";
  const backToLibrary = back === "/thu-vien";
  const [instrument, setInstrument] = useState<InstrumentId>("dan-tranh");
  const [phase, setPhase] = useState<Phase>("idle");
  const [saved, setSaved] = useState(latestCalibration);
  const [issue, setIssue] = useState("");
  const [meter, setMeter] = useState<Meter | null>(null);
  const [heard, setHeard] = useState<number | null>(null);
  const [beat, setBeat] = useState(-1);
  const mic = useRef<OpenMic | null>(null);
  const cycle = useRef<{ start: number; onsets: number[] } | null>(null);
  const animation = useRef(0);
  const { open, stop: closeMic } = useMicrophone();
  const sample = useSample();

  const release = useCallback(() => {
    cancelAnimationFrame(animation.current);
    cycle.current = null;
    mic.current = null;
    closeMic();
  }, [closeMic]);
  useEffect(() => release, [release]);

  function stop() {
    release();
    setPhase("idle");
    setMeter(null);
    setHeard(null);
  }

  async function checkMic() {
    sample.stop();
    release();
    setIssue("");
    setHeard(null);
    setMeter(null);
    setPhase("opening");
    try {
      const input = await open((reading) => {
        const run = cycle.current;
        if (reading.kind === "pluck") {
          if (reading.hz !== null) {
            setHeard(reading.hz);
            if (run) run.onsets.push(reading.at);
          }
          return;
        }
        setMeter(reading);
        if (run && reading.at - analysisDelay > run.start + 7.3 && mic.current) {
          const offset = calculateOffset(run.onsets, run.start);
          cycle.current = null;
          cancelAnimationFrame(animation.current);
          if (offset === null) {
            setPhase("checking");
            setIssue("Chưa đo được độ trễ ổn định. Kiểm tra tín hiệu micro rồi thử hiệu chỉnh lại.");
          } else if (!saveCalibration(mic.current.key, mic.current.label, offset)) {
            setPhase("checking");
            setIssue("Chưa lưu được hiệu chỉnh. Kiểm tra cài đặt lưu dữ liệu của trình duyệt rồi thử lại.");
          } else {
            setSaved(latestCalibration());
            stop();
          }
        }
      }, (reason) => {
        stop();
        setIssue(reason);
      });
      if (!input) return;
      mic.current = input;
      setPhase("checking");
    } catch (error) {
      stop();
      setIssue(microphoneError(error));
    }
  }

  function startCalibration() {
    const input = mic.current;
    if (!input) return;
    setIssue("");
    setBeat(-1);
    setPhase("calibrating");
    const run = { start: input.context.currentTime + 0.9, onsets: [] };
    cycle.current = run;
    const tick = () => {
      if (cycle.current !== run) return;
      setBeat(Math.min(7, Math.floor(input.context.currentTime - run.start)));
      animation.current = requestAnimationFrame(tick);
    };
    tick();
  }

  const mark = notePitch(1, 0, instrument);
  const heardFrequency = heard === null ? "" : frequencyFormat.format(heard);
  const difference = heard === null ? null : Math.round(centsFrom(heard, mark.hz));
  const tooLoud = (meter?.peak ?? 0) >= 0.98;
  const tooNoisy = (meter?.noise ?? 0) > 0.035;
  const busy = phase !== "idle";
  const canCalibrate = phase === "checking" && heard !== null && !tooLoud && !tooNoisy;

  return (
    <div className="page-narrow">
      <Link to={back} className="back-link"><ArrowLeft size={16} /> {backToLibrary ? "Về thư viện" : "Về bài tập"}</Link>
      <header className="page-intro setup-intro">
        <div>
          <h1>Thiết lập micro</h1>
          <p>Nghe dây mẫu để so cao độ. Sau đó gảy theo 8 nhịp trên màn hình để đo độ trễ.</p>
        </div>
        <img src={setupVisual} alt="" width={960} height={520} />
      </header>

      <div className="setup-grid">
        <section className="panel setup-panel" aria-labelledby="tuning-title">
          <div className="panel-heading"><span className="setup-step" aria-hidden="true">1</span><h2 id="tuning-title">So dây đàn</h2></div>
          <label className="field">Nhạc cụ
            <select value={instrument} disabled={busy} onChange={(event) => {
              sample.stop();
              setInstrument(event.target.value === "co-tranh" ? "co-tranh" : "dan-tranh");
            }}>
              <option value="dan-tranh">Đàn tranh</option>
              <option value="co-tranh">Cổ tranh · nghe mẫu</option>
            </select>
          </label>
          <p className="muted">Nghe từng nốt mẫu ở quãng giữa và so với dây tương ứng trên đàn.</p>
          <div className="reference-notes">
            {degrees.map((degree) => {
              const pitch = notePitch(degree, 0, instrument);
              return (
                <button key={degree} type="button" className="reference-note" disabled={busy} aria-label={`Nghe ${pitch.name} ${pitch.pitch}`}
                  onClick={() => void sample.play([{ hz: pitch.hz, start: 0, duration: 0.6 }], 0.78)}>
                  <Volume2 size={15} /><strong>{pitch.name}</strong><span>{pitch.pitch}</span>
                </button>
              );
            })}
          </div>
          <p className="small muted">Dây mẫu <strong>{mark.name} {mark.pitch}</strong> · {frequencyFormat.format(mark.hz)} Hz</p>
          {sample.error && <p className="notice warning" role="alert">{sample.error}</p>}
        </section>

        <section className="panel setup-panel" aria-labelledby="mic-title">
          <div className="panel-heading"><span className="setup-step" aria-hidden="true">2</span><h2 id="mic-title">Hiệu chỉnh độ trễ</h2></div>
          {saved && (
            <p className="notice success" role="status">
              <Check size={18} /> <span>Đã hiệu chỉnh · <strong>{saved.offset > 0 ? "+" : ""}{saved.offset} ms</strong><br /><small>{saved.label}</small></span>
            </p>
          )}
          {!instruments[instrument].acceptsMicrophone ? <p className="notice">Bạn có thể nghe mẫu và so dây cho cổ tranh. Chọn Đàn tranh để hiệu chỉnh micro.</p> : (
            <>
              <p className="muted">Chọn chỗ yên tĩnh để micro nghe rõ tiếng đàn. Âm thanh được xử lý ngay trong trình duyệt.</p>
              {busy && phase !== "opening" && (
                <div className="mic-reading">
                  <div className="reading-caption"><span><AudioLines size={16} /> Tín hiệu micro</span><span>{tooLoud ? "Vỡ tiếng" : tooNoisy ? "Nhiễu" : heard === null ? "Chờ tiếng gảy" : "Đã nhận nốt"}</span></div>
                  <progress className={tooLoud || tooNoisy ? "level warning-level" : "level"} aria-label="Mức tín hiệu micro" value={Math.min(1, (meter?.rms ?? 0) * 7)} max={1} />
                  <p className="small muted">
                    {tooLoud ? "Đưa đàn xa micro một chút rồi gảy lại." : tooNoisy ? "Giảm tiếng ồn xung quanh rồi gảy lại một nốt." :
                      difference === null ? `Gảy dây ${mark.name} (${mark.pitch}) để kiểm tra.` :
                        Math.abs(difference) <= 45 ? `Đo được ${heardFrequency} Hz, gần cao độ dây mẫu.` :
                          `Đo được ${heardFrequency} Hz. ${difference > 0 ? "Cao" : "Thấp"} hơn dây mẫu ${Math.abs(difference)} cent.`}
                  </p>
                </div>
              )}
              {phase === "calibrating" && (
                <div className="calibration-beats">
                  <p>{beat < 0 ? "Chuẩn bị" : <>Nhịp <strong>{beat + 1} / 8</strong></>}</p>
                  <div className="beat-dots" aria-label="8 nhịp hiệu chỉnh">
                    {Array.from({ length: 8 }, (_, index) => <span key={index} className={index === beat ? "current" : index < beat ? "past" : ""} aria-current={index === beat ? "step" : undefined} />)}
                  </div>
                  <p className="small muted">Gảy một lần khi mỗi chấm sáng lên.</p>
                </div>
              )}
              <div className="button-row">
                {!busy && <button className="button primary" onClick={() => void checkMic()}><Mic size={17} /> {saved ? "Kiểm tra lại micro" : "Bật và kiểm tra micro"}</button>}
                {phase === "checking" && <button className="button primary" onClick={startCalibration} disabled={!canCalibrate}><RotateCcw size={17} /> Hiệu chỉnh 8 nhịp</button>}
                {busy && <button className="button secondary" onClick={stop}><Square size={15} /> {phase === "opening" ? "Hủy mở micro" : "Tắt micro"}</button>}
              </div>
              {phase === "opening" && <p className="small muted" role="status">Đang mở micro. Cho phép truy cập khi trình duyệt hỏi.</p>}
            </>
          )}
          {issue && <p className="notice warning" role="alert">{issue}</p>}
        </section>
      </div>
      <Link className="button secondary" to={back}>{backToLibrary ? "Chọn bài tập" : "Quay lại bài tập"} <ArrowRight size={17} /></Link>
    </div>
  );
}
