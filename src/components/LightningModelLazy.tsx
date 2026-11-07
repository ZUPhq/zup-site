"use client";

import dynamic from "next/dynamic";

// The 3D logo (three.js + R3F) is split out of the page bundle so the page
// hydrates without waiting for ~1 MB of WebGL code. The import starts as soon
// as this module runs (ssr:false emits no preload on its own).
const load = () => import("./LightningModel");
if (typeof window !== "undefined") void load();

export default dynamic(load, { ssr: false });
