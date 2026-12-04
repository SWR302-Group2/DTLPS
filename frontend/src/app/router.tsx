import { createBrowserRouter, Outlet, useNavigation } from "react-router-dom";
import { AppLayout } from "@/shared/layouts/AppLayout";
import { NotFound } from "@/shared/components/NotFound";
import { SongsPage } from "@/features/songs/pages/SongsPage";
import { PracticePage } from "@/features/practice/pages/PracticePage";
import { CalibrationPage } from "@/features/practice/pages/CalibrationPage";
import { ProgressPage } from "@/features/progress/pages/ProgressPage";

const loadingScreen = (
  <div className="page-loading" role="status">
    <img src={`${import.meta.env.BASE_URL}bridges-logo.png`} width={96} height={70} alt="" />
    <span>Đang tải trang…</span>
  </div>
);

function RouteLayout() {
  const loading = useNavigation().state !== "idle";

  return (
    <>
      <div inert={loading}><Outlet /></div>
      {loading && loadingScreen}
    </>
  );
}

export const router = createBrowserRouter([
  {
    Component: RouteLayout,
    hydrateFallbackElement: loadingScreen,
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
