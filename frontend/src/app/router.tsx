import { createBrowserRouter } from "react-router-dom";
import { LandingPage } from "@/features/landing/pages/LandingPage";
import { ProjectPage } from "@/features/landing/pages/ProjectPage";
import { AppLayout } from "@/shared/layouts/AppLayout";
import { NotFound } from "@/shared/components/NotFound";
import { SongsPage } from "@/features/songs/pages/SongsPage";
import { PracticePage } from "@/features/practice/pages/PracticePage";
import { CalibrationPage } from "@/features/practice/pages/CalibrationPage";
import { ProgressPage } from "@/features/progress/pages/ProgressPage";
import { AdminPage } from "@/features/admin/AdminPage";
import { AuthPage } from "@/features/auth/AuthPage";
import { AccountPage } from "@/features/auth/AccountPage";
import { RequireAccount } from "@/features/auth/RequireAccount";

export const router = createBrowserRouter([
  { path: "/", Component: LandingPage },
  { path: "/gioi-thieu", Component: ProjectPage },
  { path: "/dang-nhap", element: <AuthPage key="login" /> },
  { path: "/dang-ky", element: <AuthPage key="register" register /> },
  {
    Component: AppLayout,
    children: [
      {
        Component: RequireAccount,
        children: [
          { path: "thu-vien", Component: SongsPage },
          { path: "luyen/:songId", Component: PracticePage },
          { path: "tai-khoan", Component: AccountPage },
        ],
      },
      { path: "hieu-chinh", Component: CalibrationPage },
      { path: "tien-do", Component: ProgressPage },
      { path: "quan-tri", Component: AdminPage },
      { path: "*", Component: NotFound },
    ],
  },
]);
