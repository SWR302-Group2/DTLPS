import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import atlasUrl from "./atlas-data.json?url";
import { atlasViews, createAtlasPainter, globeCamera, moveAtlasFrame, type AtlasData, type AtlasFrame, type AtlasLocation } from "./globe";
import "./atlas.css";

const locations = Object.keys(atlasViews) as AtlasLocation[];
const zoomDuration = 950;
type Scene = "globe" | "flight" | "map";

export function GlobeSection() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const selected = useRef<AtlasLocation>("vietnam");
  const requestPaint = useRef<() => void>(() => {});
  const [location, setLocation] = useState<AtlasLocation>("vietnam");
  const [scene, setScene] = useState<Scene>("globe");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const chapter = section.current;
    const sticky = stage.current;
    const canvas = surface.current;
    const context = canvas?.getContext("2d");
    if (!chapter || !sticky || !canvas || !context) {
      setStatus("error");
      return;
    }
    const controller = new AbortController();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const staticView = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 620px)");
    let painter: ReturnType<typeof createAtlasPainter> | undefined;
    let animation = 0;
    let previousScene: Scene = "globe";
    let lastFrame = "";
    let lastSize = "";
    let mapFrame: AtlasFrame | undefined;
    let zoom: { from: AtlasFrame; to: AtlasLocation; start: number } | undefined;

    const draw = (now: number) => {
      animation = 0;
      const bounds = chapter.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) return;
      const stickyTop = Number.parseFloat(getComputedStyle(sticky).top) || 0;
      const travel = Math.max(1, chapter.offsetHeight - sticky.offsetHeight);
      const progress = staticView.matches ? 1 : Math.max(0, Math.min(1, (stickyTop - bounds.top) / travel));
      const nextScene: Scene = progress >= 0.985 ? "map" : progress > 0.33 ? "flight" : "globe";
      if (previousScene !== nextScene) {
        if (nextScene !== "map" && previousScene === "map") {
          selected.current = "vietnam";
          setLocation("vietnam");
        }
        previousScene = nextScene;
        setScene(nextScene);
      }
      if (!painter) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio, 1.75);
      const scale = nextScene === "map" ? 1 : progress;
      const place = nextScene === "map" ? selected.current : "vietnam";
      const size = `${width}/${height}/${dpr}`;
      if (nextScene !== "map" || size !== lastSize) mapFrame = undefined;
      if (!mapFrame || reducedMotion.matches) zoom = undefined;
      else if (place !== (zoom?.to ?? mapFrame.location)) zoom = { from: mapFrame, to: place, start: now };
      const part = zoom ? (now - zoom.start) / zoomDuration : 1;
      if (part >= 1) zoom = undefined;
      const key = `${size}/${scale}/${place}`;
      if (!zoom && key === lastFrame) return;
      const pixelsWide = Math.round(width * dpr);
      const pixelsHigh = Math.round(height * dpr);
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const destination: AtlasFrame = { camera: globeCamera(scale, place, width, height), location: place, labels: 1 };
      const frame = zoom ? moveAtlasFrame(zoom.from, destination, part, Math.min(width, height)) : destination;
      painter(context, width, height, scale, frame);
      if (nextScene === "map") mapFrame = frame;
      lastSize = size;
      lastFrame = zoom ? "" : key;
      if (zoom) schedule();
    };

    const schedule = () => {
      if (!animation) animation = window.requestAnimationFrame(draw);
    };
    requestPaint.current = schedule;
    async function load() {
      try {
        const response = await fetch(atlasUrl, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load the atlas");
        const data = await response.json() as AtlasData;
        if (controller.signal.aborted) return;
        painter = createAtlasPainter(data);
        setStatus("ready");
        schedule();
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }

    const near = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        observer.disconnect();
        void load();
      }
    }, { rootMargin: "650px 0px" }) : null;
    if (near) near.observe(chapter);
    else void load();
    const resize = "ResizeObserver" in window ? new ResizeObserver(schedule) : null;
    resize?.observe(canvas);
    reducedMotion.addEventListener("change", schedule);
    staticView.addEventListener("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      controller.abort();
      near?.disconnect();
      resize?.disconnect();
      reducedMotion.removeEventListener("change", schedule);
      staticView.removeEventListener("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(animation);
      requestPaint.current = () => {};
    };
  }, []);

  function choose(place: AtlasLocation) {
    selected.current = place;
    setLocation(place);
    requestPaint.current();
  }

  function jumpToVietnam() {
    const chapter = section.current;
    const sticky = stage.current;
    if (!chapter || !sticky) return;
    const offset = Number.parseFloat(getComputedStyle(sticky).top) || 0;
    const end = window.scrollY + chapter.getBoundingClientRect().top + chapter.offsetHeight - sticky.offsetHeight - offset;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: end, behavior: reduced ? "instant" : "smooth" });
  }

  const shown = atlasViews[location];
  return (
    <section className="atlas-chapter" id="viet-nam" ref={section} data-scene={scene} aria-labelledby="atlas-title">
      <div className="atlas-sticky" ref={stage}>
        <div className="landing-wrap atlas-layout">
          <div className="atlas-copy">
            <h2 id="atlas-title">Từ địa cầu <span>về Việt Nam</span></h2>
            <p>{scene === "map" ? "Chọn địa danh để xem cận cảnh đường bờ, đảo và rạn san hô." : "Cuộn để xoay quả địa cầu và phóng vào Việt Nam."}</p>
            <button className="button primary atlas-jump" onClick={jumpToVietnam} hidden={scene === "map"}>
              Xem Việt Nam <ArrowDown size={18} />
            </button>
          </div>
          <figure className="atlas-frame" data-location={location} data-status={status}>
            <div className="atlas-viewport">
              <canvas ref={surface} role="img" aria-label={scene === "map"
                ? `Bản đồ ${shown.name}. ${shown.places.map((place) => place.name).join(", ")}.`
                : "Quả địa cầu xoay và phóng vào Việt Nam"} />
              {status !== "ready" && <p className="atlas-loading" role="status">{status === "error" ? "Chưa mở được bản đồ." : "Đang mở bản đồ…"}</p>}
            </div>
            <div className="atlas-locations" role="group" aria-label="Chọn vị trí trên bản đồ" hidden={scene !== "map" || status !== "ready"}>
              {locations.map((key) => <button key={key} type="button" aria-pressed={location === key}
                onClick={() => choose(key)}>{atlasViews[key].name}</button>)}
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
