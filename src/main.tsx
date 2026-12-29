import React from "react";
import ReactDOM from "react-dom/client";
import { LazyMotion, MotionConfig } from "motion/react";
import "./style.css";
import App from "./App";

const loadMotionFeatures = () => import("motion/react").then(({ domAnimation }) => domAnimation);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <LazyMotion features={loadMotionFeatures} strict>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
      <React.StrictMode><App /></React.StrictMode>
    </MotionConfig>
  </LazyMotion>
);

// Register the static-shell PWA worker only in production. Supabase/API data is never cached.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" })
      .catch(error => console.warn("GMS service worker registration failed:", error));
  });
}
