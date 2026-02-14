import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const path = window.location.pathname;

if (path.startsWith("/master")) {
  import("./components/MasterDashboard").then(({ default: MasterDashboard }) => {
    createRoot(document.getElementById("root")!).render(<MasterDashboard />);
  });
} else if (path.startsWith("/pos")) {
  import("./components/POSPanel").then(({ default: POSPanel }) => {
    createRoot(document.getElementById("root")!).render(<POSPanel />);
  });
} else {
  createRoot(document.getElementById("root")!).render(<App />);
}
