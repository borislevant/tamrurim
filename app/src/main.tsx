import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import "./index.css";
import { bootstrapTheme } from "./theme/useTheme";
import { App } from "./App";
import { Home } from "./routes/Home";
import { Study } from "./routes/Study";
import { Practice } from "./routes/Practice";
import { Theory } from "./routes/Theory";
import { Exam } from "./routes/Exam";
import { WeakPoints } from "./routes/WeakPoints";
import { Manual } from "./routes/Manual";
import { ManualLessonPage } from "./routes/ManualLesson";
import { ManualVisuals } from "./routes/ManualVisuals";

bootstrapTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, refetchOnWindowFocus: false } },
});

// Under GitHub Pages the app lives at /tamrurim/; react-router needs that as its
// basename. BASE_URL is "/tamrurim/" in prod and "/" in dev.
const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <App />,
      children: [
        { index: true, element: <Home /> },
        { path: "study", element: <Study /> },
        { path: "manual", element: <Manual /> },
        { path: "manual/visuals", element: <ManualVisuals /> },
        { path: "manual/:lessonId", element: <ManualLessonPage /> },
        { path: "practice", element: <Practice /> },
        { path: "theory", element: <Theory /> },
        { path: "exam", element: <Exam /> },
        { path: "weak", element: <WeakPoints /> },
      ],
    },
  ],
  { basename: routerBasename },
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
