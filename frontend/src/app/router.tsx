import { createBrowserRouter } from "react-router-dom";
import { SongsPage } from "@/features/songs/pages/SongsPage";

export const router = createBrowserRouter([
  { path: "/", Component: SongsPage },
]);
