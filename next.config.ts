import type { NextConfig } from "next";

// Fully static: there is no server that could receive a listening history.
const config: NextConfig = { output: "export" };
export default config;
