import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  define: ["smoke", "demo"].includes(mode)
    ? {
        "import.meta.env.VITE_API_URL": JSON.stringify(
          mode === "smoke"
            ? "http://127.0.0.1:5101/api"
            : "http://127.0.0.1:" +
                (process.env.DEMO_API_PORT || 5000) +
                "/api",
        ),
      }
    : {},
}));
