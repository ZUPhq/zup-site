"use client";

import "@/lib/threeCache";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import * as THREE from "three";
import { heroScrollState } from "@/hooks/useHeroScroll";
import { MOBILE_QUERY, useIsMobile } from "@/hooks/useIsMobile";

// The bloom pass is desktop-only, so its code is fetched only on desktop,
// in parallel with the HDR and SVGs instead of inside the main bundle.
const loadBloom = () => import("./LogoBloom");
if (typeof window !== "undefined" && !window.matchMedia(MOBILE_QUERY).matches) {
  void loadBloom();
}

const ENV_HDR = "/hdr/city.hdr";

// Image-based lighting for the logo, same result as drei's <Environment>
// with the "city" preset: equirectangular HDR, linear color space, set as
// scene.environment (intensity 1, no rotation, not used as background).
function EnvHdr() {
  const texture = useLoader(HDRLoader, ENV_HDR);
  const scene = useThree((s) => s.scene);
  useMemo(() => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.LinearSRGBColorSpace;
  }, [texture]);
  useLayoutEffect(() => {
    const prev = scene.environment;
    scene.environment = texture;
    return () => {
      scene.environment = prev;
    };
  }, [scene, texture]);
  useEffect(() => () => texture.dispose(), [texture]);
  return null;
}

const LIGHTNING_SVG = "/lightning.svg";
const LOGO_REST_SVG = "/logo-rest.svg";

// Per-orientation layout. Side-by-side wordmark on both, but portrait shrinks
// the bolt as it joins so the pair fits the narrower viewport.
type Layout = {
  lightningStartHeight: number;
  lightningEndHeight: number;
  upHeight: number;
  lightningX: number;
  lightningY: number;
  upX: number;
  upY: number;
  upStartOffsetX: number;
  upStartOffsetY: number;
};

const LANDSCAPE: Layout = {
  lightningStartHeight: 1.65,
  lightningEndHeight: 1.65,
  upHeight: 1.65,
  lightningX: -1.7,
  lightningY: 0,
  upX: 0.65,
  upY: 0,
  upStartOffsetX: 1.5,
  upStartOffsetY: 0,
};

const PORTRAIT: Layout = {
  lightningStartHeight: 1.4,
  lightningEndHeight: 0.65,
  upHeight: 0.65,
  lightningX: -0.68,
  lightningY: 0,
  upX: 0.26,
  upY: 0,
  upStartOffsetX: 0.6,
  upStartOffsetY: 0,
};

// World-unit depth + bevels applied to every extruded SVG so they all read
// with the same 3D thickness regardless of the source SVG dimensions.
const WORLD_DEPTH = 0.03;
const WORLD_BEVEL_THICKNESS = 0.004;
const WORLD_BEVEL_SIZE = 0.002;

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function useLayout(): Layout {
  const [isPortrait, setIsPortrait] = useState(false);
  useEffect(() => {
    const update = () => {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      // Anything narrower than ~1.2:1 falls back to the stacked layout —
      // the side-by-side wordmark needs ~5 world units of horizontal room.
      setIsPortrait(aspect < 1.2);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return isPortrait ? PORTRAIT : LANDSCAPE;
}

function useSvgExtrudeGeometry(svgPath: string, targetHeight: number) {
  const data = useLoader(SVGLoader, svgPath);
  const result = useMemo(() => {
    const shapes: THREE.Shape[] = [];
    data.paths.forEach((p) => {
      p.toShapes(true).forEach((s) => shapes.push(s));
    });

    // SVG-space height drives depth/bevel values so they map to fixed
    // world-unit thickness after uniform scaling.
    let minY = Infinity;
    let maxY = -Infinity;
    for (const shape of shapes) {
      for (const p of shape.getPoints()) {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    }
    const svgHeight = Math.max(1, maxY - minY);
    const est = targetHeight / svgHeight;

    const geo = new THREE.ExtrudeGeometry(shapes, {
      depth: WORLD_DEPTH / est,
      bevelEnabled: true,
      bevelThickness: WORLD_BEVEL_THICKNESS / est,
      bevelSize: WORLD_BEVEL_SIZE / est,
      bevelSegments: 6,
      curveSegments: 24,
    });
    geo.scale(1, -1, 1);
    geo.computeBoundingBox();

    const box = geo.boundingBox!;
    const c = new THREE.Vector3();
    box.getCenter(c);
    geo.translate(-c.x, -c.y, -c.z);

    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = targetHeight / size.y;

    return { geometry: geo, scale };
  }, [data, targetHeight]);

  // Free the previous geometry's GPU buffers when targetHeight changes.
  useEffect(() => {
    const geo = result.geometry;
    return () => {
      geo.dispose();
    };
  }, [result.geometry]);

  return result;
}

function LightningMesh({ layout }: { layout: Layout }) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  // Build the geometry at the END size; the group scales up at p=0 so the
  // bolt is big while spinning, then shrinks to its final size as p→1. This
  // keeps the joined-state depth matching UP!'s depth exactly.
  const { geometry, scale: baseScale } = useSvgExtrudeGeometry(
    LIGHTNING_SVG,
    layout.lightningEndHeight
  );
  const startScaleFactor =
    layout.lightningStartHeight / layout.lightningEndHeight;

  const freeAngleRef = useRef(0);
  const settleStartRef = useRef<number | null>(null);

  useFrame((state, delta) => {
    const p = heroScrollState.progress;
    const grp = groupRef.current;
    if (grp) {
      if (p <= 0.001) {
        freeAngleRef.current += delta * 0.6;
        settleStartRef.current = null;
        grp.rotation.y = freeAngleRef.current;
      } else {
        if (settleStartRef.current === null) {
          const a =
            ((freeAngleRef.current + Math.PI) % (Math.PI * 2)) - Math.PI;
          settleStartRef.current = a;
        }
        const eased = easeInOutCubic(p);
        grp.rotation.y = settleStartRef.current * (1 - eased);
        freeAngleRef.current = grp.rotation.y;
      }
      const eased = easeInOutCubic(p);
      grp.position.x = layout.lightningX * eased;
      grp.position.y = layout.lightningY * eased;
      const sf = startScaleFactor + (1 - startScaleFactor) * eased;
      grp.scale.setScalar(baseScale * sf);
    }

    if (materialRef.current) {
      const t = state.clock.elapsedTime;
      const flicker =
        0.35 + Math.sin(t * 2.1) * 0.15 + Math.sin(t * 5.7) * 0.07;
      materialRef.current.emissiveIntensity = Math.max(0.1, flicker);
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          ref={materialRef}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.4}
          metalness={0.3}
          roughness={0.3}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function UpMesh({ layout }: { layout: Layout }) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const { geometry, scale } = useSvgExtrudeGeometry(
    LOGO_REST_SVG,
    layout.upHeight
  );

  useFrame((state) => {
    const p = heroScrollState.progress;
    const grp = groupRef.current;
    if (grp) {
      const eased = easeInOutCubic(p);
      const startX = layout.upX + layout.upStartOffsetX;
      const startY = layout.upY + layout.upStartOffsetY;
      grp.position.x = startX + (layout.upX - startX) * eased;
      grp.position.y = startY + (layout.upY - startY) * eased;
    }
    if (materialRef.current) {
      const t = state.clock.elapsedTime;
      // Phase-shifted flicker so bolt and letters don't pulse in lockstep.
      const flicker =
        0.35 +
        Math.sin(t * 2.1 + 1.2) * 0.15 +
        Math.sin(t * 5.7 + 0.7) * 0.07;
      materialRef.current.emissiveIntensity = Math.max(0.1, flicker);
      const visibility = Math.max(0, Math.min(1, (p - 0.15) / 0.6));
      materialRef.current.opacity = visibility;
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          ref={materialRef}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.4}
          metalness={0.3}
          roughness={0.3}
          toneMapped={false}
          transparent
        />
      </mesh>
    </group>
  );
}

// Navbar target: the combined logo center moves here and shrinks down so it
// reads as a wordmark pinned to the top of the viewport. The size is a fixed
// world-unit height (not a fraction of the hero logo) so it stays readable on
// phones too, where the hero logo starts out much smaller.
const NAVBAR_Y_LANDSCAPE = 1.85;
const NAVBAR_Y_PORTRAIT = 1.75;
const NAVBAR_HEIGHT_LANDSCAPE = 0.165;
const NAVBAR_HEIGHT_PORTRAIT = 0.21;
// The mesh-based assembly center sits slightly left of the logo's true visual
// center, so the landed wordmark drifts right. Shift it back by a fraction of
// its own height.
const NAVBAR_X_CORRECTION = -0.33;

function Logo({ layout }: { layout: Layout }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;

    const t = heroScrollState.transit;
    const eased = easeInOutCubic(t);
    const portrait = layout === PORTRAIT;
    const navbarHeight = portrait
      ? NAVBAR_HEIGHT_PORTRAIT
      : NAVBAR_HEIGHT_LANDSCAPE;
    const navbarY = portrait ? NAVBAR_Y_PORTRAIT : NAVBAR_Y_LANDSCAPE;
    const navbarScale = navbarHeight / layout.upHeight;
    const scale = 1 - eased * (1 - navbarScale);

    // The visual center of the assembled logo sits between the two meshes.
    const assemblyCenterX = (layout.lightningX + layout.upX) / 2;
    const assemblyCenterY = (layout.lightningY + layout.upY) / 2;

    // Where we want that visual center to land in world space — lerps from
    // the assembled center (transit=0) to (0, navbarY) at transit=1.
    const targetX =
      assemblyCenterX * (1 - eased) +
      NAVBAR_X_CORRECTION * navbarHeight * eased;
    const targetY = assemblyCenterY * (1 - eased) + navbarY * eased;

    // Because the parent group is scaled, mesh-local positions are scaled
    // too. Subtracting scale*assemblyCenter cancels that so the visual center
    // ends up exactly at (targetX, targetY).
    grp.position.x = targetX - scale * assemblyCenterX;
    grp.position.y = targetY - scale * assemblyCenterY;
    grp.scale.setScalar(scale);
  });

  return (
    <group ref={groupRef}>
      <LightningMesh layout={layout} />
      <UpMesh layout={layout} />
    </group>
  );
}

export default function LightningModel() {
  const layout = useLayout();
  const isMobile = useIsMobile();
  // Desktop renders the logo only once the bloom code is ready, so the logo
  // never shows up for a moment without its glow.
  const [Bloom, setBloom] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (isMobile) return;
    let alive = true;
    loadBloom().then((m) => {
      if (alive) setBloom(() => m.default);
    });
    return () => {
      alive = false;
    };
  }, [isMobile]);
  const showLogo = isMobile || Bloom !== null;
  // The WebGL context is created once, on mount, so its antialias flag must be
  // decided from the real device right away; useIsMobile() starts at `true`
  // until its effect runs, which would turn MSAA on for desktops too.
  // This component is client-only (ssr: false), so window exists here.
  const [mobileAtMount] = useState(() => window.matchMedia(MOBILE_QUERY).matches);

  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 45 }}
      // Cap dpr lower on mobile: high-density phone screens (dpr=3) would
      // otherwise render ~9x as many pixels per frame as a 1x desktop.
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      gl={{
        alpha: true,
        // Desktop: edge antialiasing comes from the EffectComposer's
        // multisampled input buffer, so the default framebuffer needs no MSAA
        // (saves a full-screen resolve and ~130 MB of GPU memory at retina).
        // Phones have no composer (no Bloom), so without MSAA here the bolt's
        // edges are visibly jagged: turn it on for them only.
        antialias: mobileAtMount,
        powerPreference: "high-performance",
      }}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        background: "transparent",
        zIndex: 40,
        // Phones skip the Bloom pass; a CSS glow on the transparent canvas
        // follows the logo's silhouette at a fraction of Bloom's GPU cost.
        filter: isMobile
          ? "drop-shadow(0 0 6px rgba(255,255,255,0.55)) drop-shadow(0 0 18px rgba(255,255,255,0.22))"
          : undefined,
      }}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} />
      <directionalLight position={[-5, -3, -5]} intensity={0.4} />

      {showLogo && (
        <>
          <Suspense fallback={null}>
            <Logo layout={layout} />
          </Suspense>
          {/* Same "city" HDR as drei's preset, downscaled to 512x256 (same
              mean radiance; the bolt's roughness blurs reflections anyway),
              shared with the background canvas. In its own Suspense so the
              logo appears as soon as its SVGs are in, without waiting for
              the HDR; image-based lighting fades in when it arrives. */}
          <Suspense fallback={null}>
            <EnvHdr />
          </Suspense>
        </>
      )}

      {/* Bloom is multi-pass full-screen postprocessing: fine on desktop,
          a major frame-time hit on mobile GPUs. Skip it on touch devices. */}
      {!isMobile && Bloom && <Bloom />}
    </Canvas>
  );
}
