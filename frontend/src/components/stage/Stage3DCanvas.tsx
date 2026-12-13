import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export type StageCategory = 'concert' | 'conference' | 'sports' | 'theatre';

const CATEGORY_COLORS: Record<StageCategory, number> = {
  concert: 0xff5a3c,
  conference: 0x8b5cf6,
  sports: 0x2ee59d,
  theatre: 0xf5b942,
};

interface Stage3DCanvasProps {
  activeCategory: StageCategory;
}

interface PulseRing {
  mesh: THREE.Mesh;
  age: number;
}

export function Stage3DCanvas({
  activeCategory,
}: Stage3DCanvasProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const glowMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const spawnPulseRef = useRef<(() => void) | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const colorHex = CATEGORY_COLORS[activeCategory];
    if (accentLightRef.current) {
      accentLightRef.current.color.setHex(colorHex);
    }
    if (glowMaterialRef.current) {
      glowMaterialRef.current.emissive.setHex(colorHex);
      glowMaterialRef.current.color.setHex(colorHex);
    }
  }, [activeCategory]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      const testCanvas = document.createElement('canvas');
      const gl =
        testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
      if (!gl) {
        setWebglReady(false);
        return;
      }
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 600;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 7.2);

    const ambient = new THREE.AmbientLight(0xf6f4ee, 0.6);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf6f4ee, 1.5);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const accentLight = new THREE.PointLight(
      CATEGORY_COLORS[activeCategory],
      4.5,
      18,
    );
    accentLight.position.set(2.5, 1.8, 3.2);
    scene.add(accentLight);
    accentLightRef.current = accentLight;

    const rimLight = new THREE.PointLight(0x8b5cf6, 2.2, 16);
    rimLight.position.set(-3, -1.5, 2.5);
    scene.add(rimLight);

    // Stage microphone assembly positioned to the right side of the hero frame.
    const micGroup = new THREE.Group();
    micGroup.position.set(1.4, -0.15, 0);
    scene.add(micGroup);

    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1b2131,
      metalness: 0.82,
      roughness: 0.25,
    });
    const warmMetal = new THREE.MeshStandardMaterial({
      color: 0xd8d2c5,
      metalness: 0.88,
      roughness: 0.2,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: CATEGORY_COLORS[activeCategory],
      emissive: CATEGORY_COLORS[activeCategory],
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.2,
    });
    glowMaterialRef.current = glowMat;

    // Base & stand shaft
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 0.22, 48),
      darkMetal,
    );
    base.position.y = -2.25;
    micGroup.add(base);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 2.2, 24),
      warmMetal,
    );
    shaft.position.y = -1.1;
    micGroup.add(shaft);

    // Shock-mount yoke & body
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.26, 1.15, 32),
      darkMetal,
    );
    body.position.y = 0.45;
    micGroup.add(body);

    const accentRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.04, 16, 48),
      glowMat,
    );
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.98;
    micGroup.add(accentRing);

    // Mesh grille capsule
    const capsule = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 32, 24),
      warmMetal,
    );
    capsule.scale.set(1, 1.32, 1);
    capsule.position.y = 1.55;
    micGroup.add(capsule);

    const grilleWire = new THREE.Mesh(
      new THREE.SphereGeometry(0.575, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0x0b0d14,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      }),
    );
    grilleWire.scale.set(1, 1.32, 1);
    grilleWire.position.y = 1.55;
    micGroup.add(grilleWire);

    const yoke = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.045, 16, 48, Math.PI),
      darkMetal,
    );
    yoke.rotation.z = Math.PI;
    yoke.position.y = 0.45;
    micGroup.add(yoke);

    // Acoustic soundwave pulse rings
    const pulseRings: PulseRing[] = [];
    const spawnPulse = () => {
      const ringGeo = new THREE.TorusGeometry(0.75, 0.025, 12, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: CATEGORY_COLORS[activeCategory],
        transparent: true,
        opacity: 0.9,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(0, 1.5, 0);
      micGroup.add(ringMesh);
      pulseRings.push({ mesh: ringMesh, age: 0 });
    };
    spawnPulseRef.current = spawnPulse;

    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let targetRotationY = -0.35;
    let targetRotationX = 0.12;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging) {
        return;
      }
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      targetRotationY += dx * 0.008;
      targetRotationX = Math.max(
        -0.5,
        Math.min(0.6, targetRotationX + dy * 0.005),
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDragging) {
        return;
      }
      isDragging = false;
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (moved < 6) {
        spawnPulse();
      }
    };

    const handleResize = () => {
      if (!container) {
        return;
      }
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      if (!isDragging) {
        targetRotationY += delta * 0.28;
      }

      micGroup.rotation.y += (targetRotationY - micGroup.rotation.y) * 0.08;
      micGroup.rotation.x += (targetRotationX - micGroup.rotation.x) * 0.08;

      for (let i = pulseRings.length - 1; i >= 0; i--) {
        const pulse = pulseRings[i];
        pulse.age += delta;
        const scale = 1 + pulse.age * 2.4;
        pulse.mesh.scale.set(scale, scale, scale);
        const mat = pulse.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.9 - pulse.age * 0.75);
        if (pulse.age >= 1.2) {
          micGroup.remove(pulse.mesh);
          pulse.mesh.geometry.dispose();
          mat.dispose();
          pulseRings.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      domElem.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (domElem.parentElement === container) {
        container.removeChild(domElem);
      }
    };
  }, []);

  if (!webglReady) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-end pr-12 opacity-60 pointer-events-none"
      >
        <div className="h-72 w-72 rounded-full bg-gradient-to-tr from-[#FF5A3C]/25 via-[#8B5CF6]/20 to-[#F5B942]/20 blur-3xl" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={() => spawnPulseRef.current?.()}
      title="Drag to orbit 360° or click to emit acoustic pulse"
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
    />
  );
}
