import { createBrowserRouter } from "react-router-dom";
import { LandingPage } from "@/features/landing/pages/LandingPage";
import { AppLayout } from "@/shared/layouts/AppLayout";
import { NotFound } from "@/shared/components/NotFound";
import { SongsPage } from "@/features/songs/pages/SongsPage";
import { PracticePage } from "@/features/practice/pages/PracticePage";
import { CalibrationPage } from "@/features/practice/pages/CalibrationPage";
import { ProgressPage } from "@/features/progress/pages/ProgressPage";
import { AdminPage } from "@/features/admin/AdminPage";

export const router = createBrowserRouter([
  { path: "/", Component: LandingPage },
  {
    Component: AppLayout,
    children: [
      { path: "thu-vien", Component: SongsPage },
      { path: "luyen/:songId", Component: PracticePage },
      { path: "hieu-chinh", Component: CalibrationPage },
      { path: "tien-do", Component: ProgressPage },
      { path: "quan-tri", Component: AdminPage },
      { path: "*", Component: NotFound },
    ],
  },
]);
