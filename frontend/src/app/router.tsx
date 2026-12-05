import { createBrowserRouter, Outlet, useNavigation } from "react-router-dom";
import { AppLayout } from "@/shared/layouts/AppLayout";
import { NotFound } from "@/shared/components/NotFound";
import { SongsPage } from "@/features/songs/pages/SongsPage";
import { PracticePage } from "@/features/practice/pages/PracticePage";
import { CalibrationPage } from "@/features/practice/pages/CalibrationPage";
import { ProgressPage } from "@/features/progress/pages/ProgressPage";

const loadingContent = (
  <div className="page-loading-content">
    <img src={`${import.meta.env.BASE_URL}bridges-logo.png`} width={192} height={140} alt="" />
    <span>Đang tải trang…</span>
    <span className="page-loading-strings" aria-hidden="true" />
  </div>
);

function RouteLayout() {
  const loading = useNavigation().state !== "idle";

  return (
    <>
      <div inert={loading}><Outlet /></div>
      <div className={loading ? "page-loading" : undefined} role="status">
        {loading && loadingContent}
      </div>
    </>
  );
}

export const router = createBrowserRouter([
  {
    Component: RouteLayout,
    hydrateFallbackElement: <div className="page-loading" role="status">{loadingContent}</div>,
    errorElement: (
      <main className="page-loading">
        <div className="page-loading-content">
          <p role="alert">Không tải được trang.</p>
          <button type="button" className="button secondary" onClick={() => window.location.reload()}>Tải lại trang</button>
        </div>
      </main>
    ),
    children: [
      { index: true, lazy: async () => ({ Component: (await import("@/features/landing/pages/LandingPage")).LandingPage }) },
      {
        Component: AppLayout,
        children: [
          { path: "thu-vien", Component: SongsPage },
          { path: "luyen/:songId", Component: PracticePage },
          { path: "hieu-chinh", Component: CalibrationPage },
          { path: "tien-do", Component: ProgressPage },
          { path: "*", Component: NotFound },
        ],
      },
    ],
  },
]);
