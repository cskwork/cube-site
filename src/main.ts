import "@fontsource/do-hyeon/400.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import { bootstrap } from "./app/bootstrap";
import { showStartFailure } from "./ui/startFailure";

const root = document.getElementById("app") as HTMLElement;
try {
  bootstrap(root);
} catch (e) {
  console.error("[cube-site] could not start", e);
  showStartFailure(root);
}
