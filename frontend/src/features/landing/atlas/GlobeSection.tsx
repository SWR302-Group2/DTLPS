import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import atlasUrl from "./atlas-data.json?url";
import { atlasViews, continentDestinations, createAtlasPainter, globeCamera, moveAtlasFrame, type AtlasData, type AtlasFrame, type AtlasLocation } from "./globe";
import { gsap, paintOnTick, ScrollTrigger, scrollLandingTo } from "../motion";
import "./atlas.css";

const locations = Object.keys(atlasViews) as AtlasLocation[];
const continentNames = continentDestinations.map(({ name }) => name).join(", ");
const staticMedia = "(prefers-reduced-motion: reduce), (max-height: 620px)";
const departure = 0.13;
type Scene = "map" | "flight" | "world";

function flightDistance(chapter: HTMLElement, sticky: HTMLElement) {
  // Keep the last 18% of the pinned scroll for the finished map.
  return Math.max(1, (chapter.clientHeight - sticky.offsetHeight) * 0.82);
}

export function GlobeSection() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const selected = useRef<AtlasLocation>("vietnam");
  const staticWorld = useRef(false);
  const requestPaint = useRef<() => void>(() => {});
  const [location, setLocation] = useState<AtlasLocation>("vietnam");
  const [scene, setScene] = useState<Scene>("map");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [following] = useState(() => Math.floor(Math.random() * continentDestinations.length));
  const followedContinent = continentDestinations[following].name;

  useEffect(() => {
    const chapter = section.current;
    const sticky = stage.current;
    const canvas = surface.current;
    const viewport = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!chapter || !sticky || !canvas || !viewport || !context) {
      setStatus("error");
      return;
    }
    const controller = new AbortController();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const staticView = window.matchMedia(staticMedia);
    const flight = { progress: 0 };
    let painter: ReturnType<typeof createAtlasPainter> | undefined;
    let previousScene: Scene = "map";
    let lastFrame = "";
    let lastSize = "";
    let mapFrame: AtlasFrame | undefined;
    let zoom: { from: AtlasFrame; to: AtlasLocation; progress: number; tween?: gsap.core.Tween } | undefined;
    const stopZoom = () => {
      zoom?.tween?.kill();
      zoom = undefined;
    };
    const flightStart = () => window.scrollY + chapter.getBoundingClientRect().top + chapter.clientTop
      - (parseFloat(getComputedStyle(sticky).top) || 0);

    const draw = () => {
      const bounds = chapter.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) {
        stopZoom();
        return;
      }
      const progress = staticView.matches ? Number(staticWorld.current) : flight.progress;
      const nextScene: Scene = progress >= 1 ? "world" : progress >= departure ? "flight" : "map";
      if (previousScene !== nextScene) {
        previousScene = nextScene;
        setScene(nextScene);
      }
      if (!painter) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const viewWidth = viewport.clientWidth;
      const viewHeight = viewport.clientHeight;
      if (!width || !height || !viewWidth || !viewHeight) return;
      const canvasBox = canvas.getBoundingClientRect();
      const viewBox = viewport.getBoundingClientRect();
      const focus = { x: viewBox.left - canvasBox.left, y: viewBox.top - canvasBox.top, width: viewWidth, height: viewHeight };
      const dpr = Math.min(window.devicePixelRatio, 1.75);
      const journey = Math.max(0, (progress - departure) / (1 - departure));
      const place = selected.current;
      const size = `${width}/${height}/${viewWidth}/${viewHeight}/${dpr}`;
      if (size !== lastSize) mapFrame = undefined;
      if (nextScene !== "map" || !mapFrame || reducedMotion.matches) stopZoom();
      else if (place !== (zoom?.to ?? mapFrame.location)) {
        stopZoom();
        zoom = { from: mapFrame, to: place, progress: 0 };
        const current = zoom;
        current.tween = gsap.to(current, {
          progress: 1,
          duration: 0.95,
          ease: "none",
          onUpdate: paint.request,
          onComplete: () => {
            zoom = undefined;
            paint.request();
          },
        });
      }
      const key = `${size}/${focus.x}/${focus.y}/${journey}/${place}`;
      if (!zoom && key === lastFrame) return;
      const pixelsWide = Math.round(width * dpr);
      const pixelsHigh = Math.round(height * dpr);
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const destination: AtlasFrame = { camera: globeCamera(1, place, viewWidth, viewHeight), location: place, labels: 1 };
      const frame = zoom ? moveAtlasFrame(zoom.from, destination, zoom.progress, Math.min(viewWidth, viewHeight))
        : nextScene === "map" ? destination : mapFrame ?? destination;
      painter(context, width, height, focus, journey, frame, following);
      if (nextScene === "map") mapFrame = frame;
      lastSize = size;
      lastFrame = zoom ? "" : key;
    };

    const paint = paintOnTick(draw);
    const visibility = ScrollTrigger.create({
      trigger: chapter, start: "top bottom", end: "bottom top",
      onEnter: paint.request, onEnterBack: paint.request,
      onLeave: stopZoom, onLeaveBack: stopZoom,
    });
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference) and (min-height: 621px)", () => {
      gsap.fromTo(flight, { progress: 0 }, {
        progress: 1,
        ease: "none",
        onUpdate: paint.request,
        scrollTrigger: { start: flightStart, end: () => flightStart() + flightDistance(chapter, sticky), scrub: true, onRefresh: paint.request },
      });
    });
    requestPaint.current = paint.request;
    async function load() {
      try {
        const response = await fetch(atlasUrl, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load the atlas");
        const data = await response.json() as AtlasData;
        if (controller.signal.aborted) return;
        painter = createAtlasPainter(data);
        setStatus("ready");
        paint.request();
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
    const resize = "ResizeObserver" in window ? new ResizeObserver(paint.request) : null;
    resize?.observe(canvas);
    resize?.observe(viewport);
    reducedMotion.addEventListener("change", paint.request);
    staticView.addEventListener("change", paint.request);
    window.addEventListener("resize", paint.request);
    paint.request();
    return () => {
      controller.abort();
      near?.disconnect();
      resize?.disconnect();
      reducedMotion.removeEventListener("change", paint.request);
      staticView.removeEventListener("change", paint.request);
      window.removeEventListener("resize", paint.request);
      visibility.kill();
      media.revert();
      stopZoom();
      paint.cancel();
      requestPaint.current = () => {};
    };
  }, [following]);

  function choose(place: AtlasLocation) {
    selected.current = place;
    setLocation(place);
    requestPaint.current();
  }

  function jump() {
    const chapter = section.current;
    const sticky = stage.current;
    if (!chapter || !sticky) return;
    const outward = scene !== "world";
    if (!outward) choose("vietnam");
    if (window.matchMedia(staticMedia).matches) {
      staticWorld.current = outward;
      requestPaint.current();
      return;
    }
    const offset = Number.parseFloat(getComputedStyle(sticky).top) || 0;
    const start = window.scrollY + chapter.getBoundingClientRect().top + chapter.clientTop - offset;
    scrollLandingTo(Math.ceil(start + (outward ? flightDistance(chapter, sticky) : 0)));
  }

  const shown = atlasViews[location];
  return (
    <section className="atlas-chapter" id="viet-nam" ref={section} data-scene={scene} aria-labelledby="atlas-title">
      <div className="atlas-sticky" ref={stage}>
        <div className="landing-wrap atlas-layout">
          <div className="atlas-copy">
            <h2 id="atlas-title">Việt Nam <span>và năm châu</span></h2>
            <p>{scene === "map"
              ? <>Chọn một địa danh để phóng to bản đồ.<span className="atlas-motion-hint"> Cuộn xuống để theo dõi đường bay của cánh hạc.</span></>
              : <>{scene === "world" ? "Cánh hạc đã đến " : "Đang theo cánh hạc đến "}<strong>{followedContinent}</strong>.</>}</p>
            <button className="button primary atlas-jump" type="button" onClick={jump}>
              {scene === "world" ? <>Về Việt Nam <ArrowUp size={18} /></> : <>Xem năm châu <ArrowDown size={18} /></>}
            </button>
          </div>
          <figure className="atlas-frame" data-location={location} data-status={status}>
            <div className="atlas-viewport">
              <canvas ref={surface} role="img" aria-label={scene === "map"
                ? `Bản đồ ${shown.name}. ${shown.places.map((place) => place.name).join(", ")}.`
                : `Quả địa cầu theo cánh hạc đến ${followedContinent}. Năm cánh hạc từ Việt Nam bay đến ${continentNames}.`} />
              {status !== "ready" && <p className="atlas-loading" role="status">{status === "error" ? "Không tải được bản đồ. Hãy tải lại trang." : "Đang tải bản đồ…"}</p>}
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
