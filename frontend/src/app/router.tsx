import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/shared/layouts/AppLayout";
import { NotFound } from "@/shared/components/NotFound";
import { SongsPage } from "@/features/songs/pages/SongsPage";
import { PracticePage } from "@/features/practice/pages/PracticePage";
import { CalibrationPage } from "@/features/practice/pages/CalibrationPage";
import { ProgressPage } from "@/features/progress/pages/ProgressPage";

export const router = createBrowserRouter([
  {
    path: "/",
    lazy: async () => ({ Component: (await import("@/features/landing/pages/LandingPage")).LandingPage }),
    hydrateFallbackElement: <p role="status">Đang mở trang giới thiệu…</p>,
  },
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
]);
