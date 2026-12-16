import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "./styles.css";
import { App } from "./App";
import { UpdateNote } from "./Update";
import { adminFromUrl } from "./admin";

adminFromUrl().finally(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
      <UpdateNote />
    </StrictMode>,
  ),
);
