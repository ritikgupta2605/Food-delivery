import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  define:
    mode === "demo"
      ? {
          "import.meta.env.VITE_API_URL": JSON.stringify(
            "http://127.0.0.1:5000/api",
          ),
        }
      : {},
}));
