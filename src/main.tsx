import "@fontsource/pixelify-sans/latin-400.css";
import "@fontsource/pixelify-sans/latin-600.css";
import "@fontsource/vt323/latin-400.css";
import "@fontsource/jersey-15/latin-400.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { arrival } from "./ani/api";
import { App } from "./App";

// Coming back from AniList, the key is in the address bar. Get it out of there before anything else.
arrival();
registerSW({ immediate: true });
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
