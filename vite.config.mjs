import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

// Exercise the deployment policy during production browser tests.
const { headers } = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
);
const globalHeaders = headers.find((rule) => rule.source === "/(.*)").headers;
export default defineConfig({
  preview: {
    headers: Object.fromEntries(
      globalHeaders.map(({ key, value }) => [key, value]),
    ),
  },
});
