import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/styles/index.css";
import "./gallery.css";
import { Gallery } from "./gallery";

const root = document.querySelector("#root");
if (!root) throw new Error("The gallery page has no #root element");
createRoot(root).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
