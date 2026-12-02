type Coordinate = readonly [longitude: number, latitude: number];
type Bounds = readonly [west: number, south: number, east: number, north: number];
type Vector = readonly [number, number, number];
type Camera = { longitude: number; latitude: number; radius: number; x: number; y: number };
type Place = { name: string; at: Coordinate; left?: boolean; below?: boolean; accent?: boolean };
type AtlasView = { name: string; bounds: Bounds; grid: number; places: readonly Place[] };

export const atlasViews = {
  vietnam: {
    name: "Việt Nam", bounds: [100.8, 4.5, 119.5, 24.8], grid: 5,
    places: [
      { name: "Hoàng Sa", at: [112.3333, 16.6667], accent: true },
      { name: "Trường Sa", at: [114, 10], accent: true },
      { name: "Phú Quốc", at: [103.95, 10.2333], left: true, below: true, accent: true },
      { name: "Hà Nội", at: [105.85, 21], left: true },
      { name: "Đà Nẵng", at: [108.2097, 16.0694], left: true },
      { name: "TP. Hồ Chí Minh", at: [106.7019, 10.7756], below: true },
    ],
  },
  "hoang-sa": {
    name: "Hoàng Sa", bounds: [110.95, 15.53, 113.14, 17.21], grid: 0.5,
    places: [
      { name: "Phú Lâm", at: [112.3375, 16.8342], accent: true },
      { name: "Đảo Cây", at: [112.2711, 16.98], left: true },
      { name: "Đảo Hoàng Sa", at: [111.6083, 16.5347], left: true, accent: true },
      { name: "Tri Tôn", at: [111.1978, 15.7839], below: true, accent: true },
      { name: "Đá Bông Bay", at: [112.5183, 16.0447], below: true },
    ],
  },
  "truong-sa": {
    name: "Trường Sa", bounds: [109.35, 4.8, 117.8, 12.3], grid: 2,
    places: [
      { name: "Song Tử Tây", at: [114.3314, 11.4294], left: true },
      { name: "Thị Tứ", at: [114.2833, 11.0522] },
      { name: "Sơn Ca", at: [114.48, 10.3750], left: true },
      { name: "Nam Yết", at: [114.3667, 10.1794], below: true },
      { name: "Sinh Tồn", at: [114.3297, 9.8853], left: true, below: true },
      { name: "Đá Vành Khăn", at: [115.5333, 9.9167] },
      { name: "Đá Chữ Thập", at: [112.8892, 9.5492], left: true },
      { name: "Đảo Trường Sa", at: [111.92, 8.6447], left: true, accent: true },
      { name: "Đá Thuyền Chài", at: [113.3, 8.1667], below: true },
    ],
  },
  "phu-quoc": {
    name: "Phú Quốc", bounds: [103.74, 9.84, 104.18, 10.49], grid: 0.1,
    places: [{ name: "Đảo Phú Quốc", at: [103.95, 10.2333], accent: true }],
  },
} as const satisfies Record<string, AtlasView>;

export type AtlasLocation = keyof typeof atlasViews;
export type AtlasFrame = { camera: Camera; location: AtlasLocation; labels: number };
export type AtlasData = {
  world: Coordinate[];
  land: Coordinate[][][];
  vietnam: Coordinate[][][];
  reefs: Coordinate[][];
  features: Record<"hoang-sa" | "truong-sa", Coordinate[]>;
};

const radians = Math.PI / 180;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (start: number, end: number, t: number) => start + (end - start) * t;
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function vector([longitude, latitude]: Coordinate): Vector {
  const lon = longitude * radians;
  const lat = latitude * radians;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}

function projector(camera: Camera) {
  const lon = camera.longitude * radians;
  const lat = camera.latitude * radians;
  const cosLon = Math.cos(lon);
  const sinLon = Math.sin(lon);
  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  return ([x, y, z]: Vector) => {
    const horizontal = x * cosLon + y * sinLon;
    return {
      x: camera.x + camera.radius * (y * cosLon - x * sinLon),
      y: camera.y - camera.radius * (z * cosLat - horizontal * sinLat),
      depth: horizontal * cosLat + z * sinLat,
    };
  };
}

export function projectPoint(camera: Camera, point: Coordinate) {
  return projector(camera)(vector(point));
}

function fitBounds(bounds: Bounds, width: number, height: number) {
  const [west, south, east, north] = bounds;
  const longitude = (west + east) / 2;
  const latitude = (south + north) / 2;
  const base = { longitude, latitude, radius: 1, x: 0, y: 0 };
  const points = [west, longitude, east].flatMap((lon) => [south, latitude, north].map((lat) => projectPoint(base, [lon, lat])));
  const left = Math.min(...points.map(({ x }) => x));
  const right = Math.max(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  const bottom = Math.max(...points.map(({ y }) => y));
  const radius = Math.min(width * 0.79 / (right - left), height * 0.81 / (bottom - top));
  return {
    longitude, latitude, radius,
    x: (width - radius * (left + right)) / 2,
    y: (height - radius * (top + bottom)) / 2,
  };
}

export function globeCamera(progress: number, location: AtlasLocation, width: number, height: number): Camera {
  const close = fitBounds(atlasViews[location].bounds, width, height);
  if (progress >= 1) return close;
  const rotation = ease(progress / 0.8);
  const zoom = ease((progress - 0.28) / 0.72);
  const radius = Math.min(width, height) * 0.39;
  return {
    longitude: mix(12, close.longitude, rotation),
    latitude: mix(24, close.latitude, rotation),
    radius: radius * (close.radius / radius) ** zoom,
    x: mix(width * 0.5, close.x, zoom),
    y: mix(height * 0.5, close.y, zoom),
  };
}

export function moveAtlasFrame(from: AtlasFrame, to: AtlasFrame, progress: number, span: number): AtlasFrame {
  if (progress <= 0) return from;
  if (progress >= 1) return to;
  const start = from.camera;
  const end = to.camera;
  const time = ease(progress);
  const ratio = end.radius / start.radius;
  let radius = start.radius * ratio ** time;
  // Pan most while the view is wide so the destination stays in view on close zooms.
  let pan = Math.abs(ratio - 1) < 1e-6 ? time : (1 - ratio ** -time) / (1 - 1 / ratio);
  const separation = Math.hypot(end.longitude - start.longitude, end.latitude - start.latitude) * radians;
  const overview = span / (1.25 * separation);
  if (overview < Math.min(start.radius, end.radius)) {
    const pullBack = Math.log(Math.sqrt(start.radius * end.radius) / overview);
    radius *= Math.exp(-4 * time * (1 - time) * pullBack);
    pan = ease(time);
  }
  return {
    camera: {
      longitude: mix(start.longitude, end.longitude, pan),
      latitude: mix(start.latitude, end.latitude, pan),
      x: mix(start.x, end.x, pan),
      y: mix(start.y, end.y, pan),
      radius,
    },
    location: progress < 0.5 ? from.location : to.location,
    labels: progress < 0.5 ? from.labels * (1 - ease(progress / 0.28)) : to.labels * ease((progress - 0.68) / 0.32),
  };
}

type Project = ReturnType<typeof projector>;
type Line = readonly Vector[];

function boundLine(coordinates: Coordinate[]) {
  const line = coordinates.map(vector);
  const center: Vector = line[0] ?? [0, 0, 0];
  const radius = line.reduce((max, [x, y, z]) => Math.max(max, Math.hypot(x - center[0], y - center[1], z - center[2])), 0);
  return { line, center, radius };
}

function visibleLines(lines: ReturnType<typeof boundLine>[], project: Project, scale: number, width: number, height: number) {
  return lines.filter(({ center, radius }) => {
    const point = project(center);
    const margin = radius * scale + 6;
    return point.depth > -radius && point.x >= -margin && point.x <= width + margin && point.y >= -margin && point.y <= height + margin;
  }).map(({ line }) => line);
}

function grid(bounds: Bounds, spacing: number, sample: number): Line[] {
  const [west, south, east, north] = bounds;
  const lines: Vector[][] = [];
  for (let lon = Math.ceil(west / spacing) * spacing; lon <= east; lon += spacing) {
    const line = lines[lines.push([]) - 1];
    for (let lat = south; lat <= north; lat += sample) line.push(vector([lon, lat]));
  }
  for (let lat = Math.ceil(south / spacing) * spacing; lat <= north; lat += spacing) {
    const line = lines[lines.push([]) - 1];
    for (let lon = west; lon <= east; lon += sample) line.push(vector([lon, lat]));
  }
  return lines;
}

function trace(context: CanvasRenderingContext2D, project: Project, lines: readonly Line[], close = false) {
  context.beginPath();
  for (const line of lines) {
    let connected = false;
    for (const vertex of line) {
      const point = project(vertex);
      if (point.depth <= 0) connected = false;
      else {
        if (connected) context.lineTo(point.x, point.y);
        else context.moveTo(point.x, point.y);
        connected = true;
      }
    }
    if (close && connected) context.closePath();
  }
}

function drawPlaces(context: CanvasRenderingContext2D, project: Project, places: readonly Place[], width: number, height: number) {
  const labelBoxes: { x: number; y: number; width: number }[] = [];
  const fontSize = width < 440 ? 11 : 13;
  context.font = `650 ${fontSize}px Inter, sans-serif`;
  context.textBaseline = "middle";
  for (const place of places) {
    const point = project(vector(place.at));
    if (point.depth <= 0 || point.x < 2 || point.x > width - 2 || point.y < 2 || point.y > height - 2) continue;
    const size = place.accent ? 3.6 : 2.4;
    if (place.accent) {
      context.strokeStyle = "#e4c08666";
      context.lineWidth = 1;
      context.beginPath();
      context.arc(point.x, point.y, 8.5, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = place.accent ? "#f7d99f" : "#c4e2ce";
    context.beginPath();
    context.arc(point.x, point.y, size, 0, Math.PI * 2);
    context.fill();

    const textWidth = Math.ceil(context.measureText(place.name).width) + 12;
    const offsets = place.below ? [13, -13, 26, -26] : [-12, 12, -24, 24];
    const left = point.x - textWidth - 9;
    const right = point.x + 9;
    const rows = offsets.flatMap((offset) => (place.left ? [left, right] : [right, left]).map((x) => ({ x, y: point.y + offset })));
    const box = rows.find(({ x, y }) => x >= 3 && x + textWidth < width - 3 && y >= 11 && y < height - 11
      && !labelBoxes.some((other) => Math.abs(other.y - y) < 19 && x < other.x + other.width + 3 && x + textWidth + 3 > other.x));
    if (!box) continue;
    labelBoxes.push({ ...box, width: textWidth });
    context.strokeStyle = "#dbe2c254";
    context.lineWidth = 0.65;
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(box.x < point.x ? box.x + textWidth : box.x, box.y);
    context.stroke();
    context.fillStyle = "#101f1bef";
    context.beginPath();
    context.roundRect(box.x, box.y - 8.5, textWidth, 17, 4);
    context.fill();
    context.fillStyle = place.accent ? "#f8dba7" : "#d7e4da";
    context.fillText(place.name, box.x + 6, box.y + 0.5);
  }
}

export function createAtlasPainter(data: AtlasData) {
  const world = data.world.map(vector);
  const coast = data.land.flatMap((polygon) => polygon.map(boundLine));
  const country = data.vietnam.flatMap((polygon) => polygon.map(boundLine));
  const reefs = data.reefs.map((line) => line.map(vector));
  const hoangSa = data.features["hoang-sa"].map(vector);
  const truongSa = data.features["truong-sa"].map(vector);
  const features = { vietnam: [...hoangSa, ...truongSa], "hoang-sa": hoangSa, "truong-sa": truongSa, "phu-quoc": [] };
  const worldGrid = grid([-180, -85, 180, 85], 30, 3);
  const regionalGrids = Object.fromEntries(Object.entries(atlasViews).map(([key, { bounds, grid: spacing }]) => {
    const [west, south, east, north] = bounds;
    return [key, grid([west - spacing * 3, south - spacing, east + spacing * 3, north + spacing], spacing, spacing / 8)];
  }));

  return (context: CanvasRenderingContext2D, width: number, height: number, progress: number, { camera: view, location, labels }: AtlasFrame) => {
    const project = projector(view);
    const detail = ease((progress - 0.52) / 0.38);
    const radius = view.radius;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = 1;

    if (radius < Math.max(width, height) * 0.9) {
      const halo = context.createRadialGradient(view.x, view.y, radius * 0.8, view.x, view.y, radius * 1.26);
      halo.addColorStop(0, "#dfba7d36");
      halo.addColorStop(1, "#dfba7d00");
      context.fillStyle = halo;
      context.beginPath();
      context.arc(view.x, view.y, radius * 1.26, 0, Math.PI * 2);
      context.fill();
    }
    const water = context.createRadialGradient(view.x - radius * 0.23, view.y - radius * 0.3, radius * 0.08, view.x, view.y, radius);
    water.addColorStop(0, "#173c36");
    water.addColorStop(0.7, "#122a24");
    water.addColorStop(1, "#0b1815");
    context.fillStyle = water;
    context.beginPath();
    context.arc(view.x, view.y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#e4c08660";
    context.lineWidth = 1;
    context.stroke();

    if (detail < 1) {
      context.globalAlpha = 1 - detail;
      trace(context, project, worldGrid);
      context.strokeStyle = "#d8ddba28";
      context.stroke();
      context.fillStyle = "#c9d5b4";
      for (const vertex of world) {
        const point = project(vertex);
        if (point.depth <= 0 || point.x < 0 || point.y < 0 || point.x > width || point.y > height) continue;
        const size = Math.min(3, 0.9 + point.depth * radius * 0.006);
        context.globalAlpha = (1 - detail) * (0.23 + point.depth * 0.64);
        context.fillRect(point.x - size / 2, point.y - size / 2, size, size);
      }
    }
    if (detail > 0) {
      context.globalAlpha = detail;
      trace(context, project, visibleLines(coast, project, radius, width, height), true);
      context.fillStyle = "#29483d";
      context.fill("evenodd");
      context.strokeStyle = "#99b8a16e";
      context.lineWidth = 0.65;
      context.stroke();
      if (labels) {
        context.globalAlpha = detail * labels;
        trace(context, project, regionalGrids[location]);
        context.strokeStyle = "#bce4cf17";
        context.stroke();
        context.globalAlpha = detail;
      }
      trace(context, project, visibleLines(country, project, radius, width, height), true);
      context.fillStyle = "#75976b";
      context.fill("evenodd");
      context.strokeStyle = "#d4d5a8";
      context.lineWidth = 1;
      context.stroke();
      trace(context, project, reefs);
      context.strokeStyle = "#ecc582c7";
      context.lineWidth = 1.05 + (location === "vietnam" ? 0 : 0.35 * labels);
      context.stroke();
      if (labels) {
        context.globalAlpha = detail * labels;
        context.fillStyle = "#f4cd867d";
        const size = location === "vietnam" ? 1.55 : 2.8;
        for (const feature of features[location]) {
          const point = project(feature);
          if (point.depth > 0) context.fillRect(point.x - size / 2, point.y - size / 2, size, size);
        }
        if (location === "vietnam" && progress > 0.88 && width >= 460) {
          const sea = project(vector([115.7, 19.1]));
          context.font = "650 12px Inter, sans-serif";
          context.fillStyle = "#9cbeb0aa";
          context.textAlign = "center";
          context.fillText("BIỂN ĐÔNG", sea.x, sea.y);
          context.textAlign = "start";
        }
      }
    }

    const labelProgress = ease((progress - 0.13) / 0.29);
    context.globalAlpha = labelProgress;
    if (progress < 0.89) {
      drawPlaces(context, project, [{ name: "Việt Nam", at: [108.2, 15.3], accent: true }], width, height);
    } else if (labels) {
      context.globalAlpha = ease((progress - 0.89) / 0.1) * labels;
      drawPlaces(context, project, atlasViews[location].places, width, height);
    }
    context.globalAlpha = 1;
  };
}
