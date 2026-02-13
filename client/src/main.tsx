import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const isPOS = window.location.pathname.startsWith("/pos");

if (isPOS) {
  import("./components/POSPanel").then(({ default: POSPanel }) => {
    createRoot(document.getElementById("root")!).render(<POSPanel />);
  });
} else {
  createRoot(document.getElementById("root")!).render(<App />);
}
