import { createRoot } from "react-dom/client";
import "./ui/fonts.css";
import "./ui/styles.css";
import { installTextures } from "./ui/art/textures";
import { ArtDefs } from "./ui/art/ArtDefs";
import { Gallery } from "./gallery";
import { App } from "./ui/App";

installTextures();

const root = createRoot(document.getElementById("root")!);
root.render(
  <>
    <ArtDefs />
    {location.hash === "#gallery" ? <Gallery /> : <App />}
  </>,
);
