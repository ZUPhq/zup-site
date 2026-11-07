"use client";

import { useEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  BlendFunction,
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
} from "postprocessing";

// Desktop-only glow around the 3D logo. Same pipeline, settings and pixels as
// the previous <EffectComposer><Bloom/></EffectComposer> from
// @react-three/postprocessing, written directly against "postprocessing" so
// the wrapper's extra effects (n8ao, maath, every effect class) are not shipped.
// Loaded lazily from LightningModel, never downloaded on phones.
export default function LogoBloom() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const [composer, setComposer] = useState<EffectComposer | null>(null);

  // Composer is created and disposed in the same effect, so a remount (React
  // StrictMode in dev, or any future re-mount) never reuses a disposed one.
  useEffect(() => {
    const c = new EffectComposer(gl, {
      // 8-bit buffers instead of half-float: half the memory bandwidth of every
      // full-screen pass; screenshot diff vs half-float < 1/255 per pixel.
      frameBufferType: THREE.UnsignedByteType,
      // Apple GPUs already clamp 8 samples to 4 (MAX_SAMPLES); identical there,
      // indistinguishable under the bloom elsewhere.
      multisampling: 4,
    });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(
      new EffectPass(
        camera,
        new BloomEffect({
          // The wrapper's <Bloom> default blend function (ADD).
          blendFunction: BlendFunction.ADD,
          intensity: 0.3,
          luminanceThreshold: 0.7,
          luminanceSmoothing: 0.6,
          mipmapBlur: true,
          radius: 0.6,
        })
      )
    );
    setComposer(c);
    return () => {
      setComposer(null);
      c.dispose();
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    composer?.setSize(size.width, size.height);
  }, [composer, size]);

  // Like the wrapper: no renderer tone mapping while the composer is active.
  useEffect(() => {
    const prev = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = prev;
    };
  }, [gl]);

  // Priority 1 takes over rendering from R3F's default render loop. Until the
  // composer exists, render the plain scene so no frame is ever blank.
  useFrame((_, delta) => {
    if (!composer) {
      gl.render(scene, camera);
      return;
    }
    const autoClear = gl.autoClear;
    gl.autoClear = true;
    composer.render(delta);
    gl.autoClear = autoClear;
  }, 1);

  return null;
}
