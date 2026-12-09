import { useCallback, useEffect, useRef, useState } from "react";
import { Guide } from "@/shared/components/Guide";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, AudioLines, Check, Headphones, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { audioInputId, getCalibration, latestCalibration, saveAudioInput, saveCalibration } from "@/lib/practiceStorage";
import { instruments, notePitch, type Degree, type InstrumentId, type Octave } from "@/features/songs/notation";
import { analysisDelay, type Meter } from "../audio/dsp";
import { microphoneError, type openMicrophone } from "../audio/input";
import { useMicrophone } from "../hooks/useMicrophone";
import { useSample } from "../hooks/useSample";
import { calculateOffset, centsFrom } from "../scoring";

const degrees: readonly Degree[] = [1, 2, 3, 4, 5];
type OpenMic = NonNullable<Awaited<ReturnType<typeof openMicrophone>>>;
type Phase = "idle" | "opening" | "checking" | "calibrating";

export function CalibrationPage() {
  const [params] = useSearchParams();
  const requestedReturn = params.get("ve");
  const back = requestedReturn?.startsWith("/luyen/") ? requestedReturn : "/thu-vien";
  const [instrument, setInstrument] = useState<InstrumentId>("dan-tranh");
  const [reference, setReference] = useState<Degree>(1);
  const [octave, setOctave] = useState<Octave>(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [saved, setSaved] = useState(latestCalibration);
  const [deviceId, setDeviceId] = useState(audioInputId);
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [issue, setIssue] = useState("");
  const [meter, setMeter] = useState<Meter | null>(null);
  const [heard, setHeard] = useState<number | null>(null);
  const [beat, setBeat] = useState(-1);
  const mic = useRef<OpenMic | null>(null);
  const cycle = useRef<{ start: number; onsets: number[] } | null>(null);
  const animation = useRef(0);
  const { open, stop: closeMic } = useMicrophone();
  const sample = useSample();
  const checking = phase === "checking";

  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media?.enumerateDevices) return;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      const devices = await media.enumerateDevices().catch(() => []);
      if (current === revision) setInputs(devices.filter(({ kind, deviceId }) => (
        kind === "audioinput" && deviceId && deviceId !== "default" && deviceId !== "communications"
      )));
    }
    void refresh();
    media.addEventListener("devicechange", refresh);
    return () => { revision++; media.removeEventListener("devicechange", refresh); };
  }, [checking]);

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

  async function checkMic(selected = deviceId) {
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
            setIssue("Chưa đo được độ trễ. Bấm Hiệu chỉnh 8 nhịp rồi gảy một lần mỗi khi chấm sáng.");
          } else if (!saveCalibration(mic.current.key, mic.current.label, offset)) {
            setPhase("checking");
            setIssue("Trình duyệt không lưu được hiệu chỉnh. Hãy kiểm tra quyền lưu dữ liệu rồi thử lại.");
          } else {
            setSaved(getCalibration(mic.current.key));
            stop();
          }
        }
      }, (reason) => {
        stop();
        setIssue(reason);
      }, selected);
      if (!input) return;
      mic.current = input;
      setSaved(getCalibration(input.key));
      setPhase("checking");
    } catch (error) {
      stop();
      setIssue(microphoneError(error));
    }
  }

  function selectInput(id: string) {
    if (!saveAudioInput(id)) {
      setIssue("Trình duyệt chưa lưu được nguồn thu. Kiểm tra quyền lưu dữ liệu rồi thử lại.");
      return;
    }
    setDeviceId(id);
    setSaved(latestCalibration(id));
    setIssue("");
    if (checking) void checkMic(id);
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

  const mark = notePitch(reference, octave, instrument);
  const difference = heard === null ? null : Math.round(centsFrom(heard, mark.hz));
  const tooLoud = (meter?.peak ?? 0) >= 0.98;
  const tooNoisy = (meter?.noise ?? 0) > 0.035;
  const busy = phase !== "idle";
  const canCalibrate = phase === "checking" && heard !== null && !tooLoud && !tooNoisy;

  return (
    <div className="page-narrow">
      <Link to={back} className="back-link"><ArrowLeft size={16} /> {requestedReturn ? "Về bài tập" : "Thư viện"}</Link>
      <header className="page-intro">
        <span className="eyebrow"><Mic size={15} /> THIẾT LẬP MICRO</span>
        <h1>Kiểm tra micro và dây đàn</h1>
        <p>Nghe tiếng mẫu rồi so với tiếng dây đàn của bạn. Trước khi tập với micro, gảy thử rồi hiệu chỉnh theo 8 nhịp trên màn hình.</p>
      </header>

      <div className="setup-grid">
        <section className="panel setup-panel" aria-labelledby="tuning-title">
          <div className="panel-heading"><span className="feature-icon"><Headphones size={20} /></span><h2 id="tuning-title">Nghe dây mẫu</h2></div>
          <label className="field">Nhạc cụ
            <select value={instrument} disabled={busy} onChange={(event) => {
              sample.stop();
              setInstrument(event.target.value === "co-tranh" ? "co-tranh" : "dan-tranh");
            }}>
              <option value="dan-tranh">Đàn tranh</option>
              <option value="co-tranh">Cổ tranh · nghe mẫu</option>
            </select>
          </label>
          <label className="field">Quãng
            <select value={octave} disabled={phase === "calibrating"} onChange={(event) => {
              sample.stop();
              setHeard(null);
              setOctave(Number(event.target.value) as Octave);
            }}><option value={-1}>Trầm</option><option value={0}>Giữa</option><option value={1}>Cao</option></select>
          </label>
          <p className="muted">Chọn dây để nghe mẫu, rồi bật micro và gảy dây đó để so cao độ.</p>
          <div className="reference-notes">
            {degrees.map((degree) => {
              const pitch = notePitch(degree, octave, instrument);
              return (
                <button key={degree} type="button" className="reference-note" disabled={phase === "opening" || phase === "calibrating"}
                  aria-pressed={reference === degree} aria-label={`Nghe ${pitch.name} ${pitch.pitch}`} onClick={() => {
                    setReference(degree);
                    setHeard(null);
                    if (!checking) void sample.play([{ hz: pitch.hz, start: 0, duration: 0.6 }], 0.78);
                  }}>
                  <Volume2 size={15} /><strong>{pitch.name}</strong><span>{pitch.pitch}</span>
                </button>
              );
            })}
          </div>
          <p className="small muted">Dây mốc <strong>{mark.name} {mark.pitch}</strong> · {mark.hz.toFixed(1)} Hz</p>
          {sample.error && <p className="notice warning" role="alert">{sample.error}</p>}
        </section>

        <section className="panel setup-panel" aria-labelledby="mic-title">
          <div className="panel-heading"><span className="feature-icon"><Mic size={20} /></span><h2 id="mic-title">Hiệu chỉnh độ trễ</h2></div>
          {saved && (
            <p className="notice success" role="status">
              <Check size={18} /> <span>Đã hiệu chỉnh · <strong>{saved.offset > 0 ? "+" : ""}{saved.offset} ms</strong><br /><small>{saved.label}</small></span>
            </p>
          )}
          {!instruments[instrument].acceptsMicrophone ? <p className="notice">Cổ tranh dùng chế độ nghe mẫu. Chọn Đàn tranh để tập với micro.</p> : (
            <>
              <label className="field">Nguồn thu
                <select value={deviceId} disabled={phase === "opening" || phase === "calibrating"}
                  onChange={(event) => selectInput(event.target.value)}>
                  <option value="">Đầu vào mặc định</option>
                  {deviceId && !inputs.some((input) => input.deviceId === deviceId) &&
                    <option value={deviceId}>Nguồn đã chọn · Chưa thấy thiết bị</option>}
                  {inputs.map((input, index) => <option key={input.deviceId} value={input.deviceId}>{input.label || `Thiết bị thu ${index + 1}`}</option>)}
                </select>
              </label>
              <p className="muted">Cắm card thu âm USB để chọn trong danh sách. Trình duyệt có thể cần quyền micro để hiện tên thiết bị.</p>
              <ol className="mic-steps">
                <li>Bật micro rồi chọn cho phép khi trình duyệt hỏi.</li>
                <li>Gảy thử dây {mark.name}. Khi app báo đã nhận nốt, có thể bấm <strong>Hiệu chỉnh 8 nhịp</strong>.</li>
                <li>Chờ nhịp 1 rồi gảy một lần mỗi khi một chấm sáng.</li>
              </ol>
              {busy && (
                <div className="mic-reading">
                  <div className="reading-caption"><span><AudioLines size={16} /> Tín hiệu micro</span><span>{tooLoud ? "Vỡ tiếng" : tooNoisy ? "Nhiễu" : heard === null ? "Chờ tiếng gảy" : "Đã nhận nốt"}</span></div>
                  <progress className={tooLoud || tooNoisy ? "level warning-level" : "level"} aria-label="Mức tín hiệu micro" value={Math.min(1, (meter?.rms ?? 0) * 7)} max={1} />
                  <p className="small muted">
                    {tooLoud ? "Giảm mức thu trên card USB hoặc đưa micro xa đàn hơn." : tooNoisy ? "Giảm tiếng nền hoặc kiểm tra dây nối." :
                      difference === null ? `Gảy dây ${mark.name} (${mark.pitch}) để kiểm tra.` :
                        Math.abs(difference) <= 5 ? `Đúng cao độ ${mark.name} · ${heard?.toFixed(1)} Hz.` :
                          `Đo được ${heard?.toFixed(1)} Hz · ${difference > 0 ? "cao" : "thấp"} hơn dây mốc ${Math.abs(difference)} cent.`}
                  </p>
                </div>
              )}
              {phase === "calibrating" && (
                <div className="calibration-beats">
                  <p>{beat < 0 ? "Chuẩn bị" : <>Nhịp <strong>{beat + 1} / 8</strong></>}</p>
                  <div className="beat-dots" aria-label="8 nhịp hiệu chỉnh">
                    {Array.from({ length: 8 }, (_, index) => <span key={index} className={index === beat ? "current" : index < beat ? "past" : ""} aria-current={index === beat ? "step" : undefined} />)}
                  </div>
                  <p className="small muted">Gảy một lần mỗi khi chấm chuyển sáng.</p>
                </div>
              )}
              <div className="button-row">
                {!busy && <>
                  <button id="guide-mic-check" className="button primary" onClick={() => void checkMic()}><Mic size={17} /> {saved ? "Kiểm tra lại micro" : "Bật và kiểm tra micro"}</button>
                  <Guide name="microphone" steps={[{ target: "guide-mic-check", title: "Kiểm tra tín hiệu trước", detail: "Cho phép dùng micro rồi gảy thử dây Hò. Khi thấy Đã nhận nốt, bấm Hiệu chỉnh 8 nhịp." }]}
                    finishLabel="Bật và kiểm tra micro" onFinish={() => void checkMic()} />
                </>}
                {phase === "checking" && <button className="button primary" onClick={startCalibration} disabled={!canCalibrate}><RotateCcw size={17} /> Hiệu chỉnh 8 nhịp</button>}
                {busy && <button className="button secondary" onClick={stop}><Square size={15} /> {phase === "opening" ? "Hủy mở micro" : "Tắt micro"}</button>}
              </div>
              {phase === "opening" && <p className="small muted" role="status">Đang mở micro. Cho phép truy cập khi trình duyệt hỏi.</p>}
            </>
          )}
          {issue && <p className="notice warning" role="alert">{issue}</p>}
        </section>
      </div>
      <Link className="button secondary" to={back}>{requestedReturn ? "Quay lại bài tập" : "Chọn một bài tập"} <ArrowRight size={17} /></Link>
    </div>
  );
}
