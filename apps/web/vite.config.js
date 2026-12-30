import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "url";
import { resolve } from "path";
import { decide, estilo, marcacao } from "./src/components/landing/omnimobSplash.html.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

// A abertura da landing já no HTML, para começar antes do JavaScript.
const omnimobSplash = {
  name: "omnimob-splash",
  transformIndexHtml: () => [
    { tag: "style", children: estilo, injectTo: "head" },
    { tag: "div", attrs: { id: "splash", "aria-hidden": "true", hidden: true }, children: marcacao, injectTo: "body-prepend" },
    { tag: "script", children: decide, injectTo: "body-prepend" },
  ],
};

export default defineConfig({
  plugins: [react(), tailwindcss(), omnimobSplash],
  server: { port: 5173 },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
