import * as THREE from "three";

// Both WebGL canvases (background shader and 3D logo) load /hdr/city.hdr.
// three's in-memory loader cache makes the second request reuse the first
// download instead of fetching 1.5 MB again.
THREE.Cache.enabled = true;
