import "@fontsource-variable/anek-latin/wght.css";
import "@fontsource-variable/anek-telugu/wght.css";
import "@fontsource-variable/anek-devanagari/wght.css";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./style.css";

createRoot(document.getElementById("root")!).render(<App />);
