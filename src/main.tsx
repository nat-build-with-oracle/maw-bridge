import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { stateVars } from "../kit/states.ts";
import App from "./App";
import "./styles.css";

// The board is dark by day and by night.
for (const [name, colour] of Object.entries(stateVars("dark"))) document.documentElement.style.setProperty(name, colour);

createRoot(document.getElementById("root")!).render(
  <StrictMode><App /></StrictMode>,
);
