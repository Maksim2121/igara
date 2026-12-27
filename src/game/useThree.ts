import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { animateLoop, setupScene } from '@/game/scene';

export interface ThreeHandle {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  renderer: THREE.WebGLRenderer;
}

/**
 * Mounts a Three.js renderer into a div, runs an animation loop,
 * and gives the caller a one-time hook to build the scene.
 */
export function useThree(
  build: (handle: ThreeHandle) => void,
  animate: (dt: number, elapsed: number, handle: ThreeHandle) => void,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<ThreeHandle | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const setup = setupScene(container);
    const handle: ThreeHandle = { scene: setup.scene, camera: setup.camera, renderer: setup.renderer };
    handleRef.current = handle;
    build(handle);

    const ro = new ResizeObserver(() => {
      setup.resize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    const stop = animateLoop((dt, elapsed) => {
      animate(dt, elapsed, handle);
      handle.renderer.render(handle.scene, handle.camera);
    });

    return () => {
      stop();
      ro.disconnect();
      setup.dispose();
      container.innerHTML = '';
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return containerRef;
}

/** Raycast helper against a list of objects. */
export function pickObject(
  handle: ThreeHandle,
  clientX: number,
  clientY: number,
  targets: THREE.Object3D[],
): THREE.Object3D | null {
  const rect = handle.renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ndc, handle.camera);
  const hits = raycaster.intersectObjects(targets, true);
  if (hits.length === 0) return null;
  // walk up to the tagged root
  let o: THREE.Object3D | null = hits[0].object;
  while (o && !o.userData.pickId) o = o.parent;
  return o;
}
