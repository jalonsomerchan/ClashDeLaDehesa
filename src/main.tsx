import { createRoot } from "react-dom/client";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource-variable/nunito";
import "./index.css";
import App from "./App";
import { read, useSave } from "./store";
read()
  .then(useSave.setState)
  .catch(() => alert("Almacenamiento local no disponible"))
  .finally(() => createRoot(document.getElementById("root")!).render(<App />));
