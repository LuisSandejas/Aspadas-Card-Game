import { createRoot } from "react-dom/client";
import "./ui/fonts.css";
import "./ui/styles.css";
import { installTextures } from "./ui/art/textures";
import { ArtDefs } from "./ui/art/ArtDefs";
import { Gallery } from "./gallery";
import { App } from "./ui/App";
import { Atlas } from "./ui/art/Atlas";
import { prepareAtlases } from "./ui/art/AtlasImage";

installTextures();
prepareAtlases();

const root = createRoot(document.getElementById("root")!);
root.render(
  <>
    <ArtDefs />
    {location.hash === "#gallery" ? <Gallery /> : location.hash === "#atlas" ? <div style={{ position: "fixed", inset: 0 }}><Atlas variant="title" /></div> : <App />}
  </>,
);
