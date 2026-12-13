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
  delay: number;
}

export function Stage3DCanvas({
  activeCategory,
}: Stage3DCanvasProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const glowMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const activeColorRef = useRef<number>(CATEGORY_COLORS[activeCategory]);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const colorHex = CATEGORY_COLORS[activeCategory];
    activeColorRef.current = colorHex;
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
    camera.position.set(0, 0.2, 7.2);

    const ambient = new THREE.AmbientLight(0xf6f4ee, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf6f4ee, 1.85);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.7);
    fillLight.position.set(-4, 2, 4);
    scene.add(fillLight);

    const accentLight = new THREE.PointLight(
      activeColorRef.current,
      5.2,
      18,
    );
    accentLight.position.set(2.4, 1.6, 3.2);
    scene.add(accentLight);
    accentLightRef.current = accentLight;

    const rimLight = new THREE.PointLight(0x8b5cf6, 2.5, 16);
    rimLight.position.set(-2.5, -1.2, 2.5);
    scene.add(rimLight);

    // Handheld wireless stage microphone anchored on the right side of the hero.
    const micAnchor = new THREE.Group();
    micAnchor.position.set(1.45, -0.15, 0);
    scene.add(micAnchor);

    // Interactive orbit + diagonal handheld tilt pivot.
    const micPivot = new THREE.Group();
    micPivot.rotation.z = 0.42;
    micPivot.rotation.x = 0.12;
    micPivot.rotation.y = -0.32;
    micAnchor.add(micPivot);

    const gunmetal = new THREE.MeshStandardMaterial({
      color: 0x2a2f3d,
      metalness: 0.78,
      roughness: 0.3,
    });
    const darkTrim = new THREE.MeshStandardMaterial({
      color: 0x141824,
      metalness: 0.6,
      roughness: 0.45,
    });
    const silverChrome = new THREE.MeshStandardMaterial({
      color: 0xd0d5de,
      metalness: 0.9,
      roughness: 0.18,
    });
    const foamCore = new THREE.MeshStandardMaterial({
      color: 0x0d1018,
      metalness: 0.15,
      roughness: 0.9,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: activeColorRef.current,
      emissive: activeColorRef.current,
      emissiveIntensity: 1.6,
      metalness: 0.35,
      roughness: 0.2,
    });
    glowMaterialRef.current = glowMat;

    // 1. Spherical dynamic ball-mesh grille head
    const grilleCenter = new THREE.Group();
    grilleCenter.position.y = 1.48;
    micPivot.add(grilleCenter);

    const innerFoam = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 24, 18),
      foamCore,
    );
    grilleCenter.add(innerFoam);

    const outerMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 26, 20),
      new THREE.MeshStandardMaterial({
        color: 0xd8dde6,
        metalness: 0.85,
        roughness: 0.22,
        wireframe: true,
      }),
    );
    grilleCenter.add(outerMesh);

    const grilleEquatorialBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.575, 0.575, 0.11, 48),
      silverChrome,
    );
    grilleCenter.add(grilleEquatorialBand);

    // 2. Glowing LED collar ring under grille
    const collarBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.37, 0.12, 48),
      darkTrim,
    );
    collarBezel.position.y = 0.89;
    micPivot.add(collarBezel);

    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.036, 16, 48),
      glowMat,
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = 0.86;
    micPivot.add(ledRing);

    // 3. Tapered wireless handheld body
    const upperNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.35, 0.18, 48),
      gunmetal,
    );
    upperNeck.position.y = 0.74;
    micPivot.add(upperNeck);

    const handleShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.25, 2.15, 48),
      gunmetal,
    );
    handleShaft.position.y = -0.42;
    micPivot.add(handleShaft);

    // Tactile power switch bezel & slider on front of handle
    const switchBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.36, 0.08),
      darkTrim,
    );
    switchBezel.position.set(0, 0.02, 0.31);
    micPivot.add(switchBezel);

    const switchKnob = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.06),
      silverChrome,
    );
    switchKnob.position.set(0, 0.06, 0.345);
    micPivot.add(switchKnob);

    // Battery compartment seam ring + bottom XLR/antenna cap
    const seamRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.012, 12, 48),
      darkTrim,
    );
    seamRing.rotation.x = Math.PI / 2;
    seamRing.position.y = -0.68;
    micPivot.add(seamRing);

    const bottomCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.19, 0.28, 36),
      darkTrim,
    );
    bottomCap.position.y = -1.6;
    micPivot.add(bottomCap);

    // Horizontal concentric pulse rings anchored dynamically to the mic grille's world position.
    const pulseOrigin = new THREE.Group();
    scene.add(pulseOrigin);

    const grilleWorldPos = new THREE.Vector3();
    const pulseRings: PulseRing[] = [];
    let micActive = true;
    let bounceImpulse = 0;
    let glowBoost = 0;

    const spawnHorizontalPulse = () => {
      bounceImpulse = 0.12;
      glowBoost = 1.8;
      micActive = !micActive;
      switchKnob.position.y = micActive ? 0.06 : -0.02;

      const delays = [0, 0.1, 0.2];
      for (const delay of delays) {
        const ringGeo = new THREE.TorusGeometry(0.55, 0.024, 12, 72);
        const ringMat = new THREE.MeshBasicMaterial({
          color: activeColorRef.current,
          transparent: true,
          opacity: 0,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        // Horizontal concentric ripple expanding outward from the mic grille head.
        ringMesh.rotation.x = Math.PI / 2 - 0.12;
        ringMesh.visible = false;
        pulseOrigin.add(ringMesh);
        pulseRings.push({ mesh: ringMesh, age: 0, delay });
      }
    };

    let isDragging = false;
    let isHovering = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPointerPos = { x: 0, y: 0 };
    let targetRotationY = -0.32;
    let targetRotationX = 0.12;
    let hoverTiltX = 0;
    let hoverTiltY = 0;
    let targetCameraZ = 7.2;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPointerPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = domElem.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        hoverTiltY = normX * 0.16;
        hoverTiltX = normY * 0.12;
      }

      if (!isDragging) {
        return;
      }
      const dx = e.clientX - lastPointerPos.x;
      const dy = e.clientY - lastPointerPos.y;
      lastPointerPos = { x: e.clientX, y: e.clientY };
      targetRotationY += dx * 0.009;
      targetRotationX = Math.max(
        -0.65,
        Math.min(0.65, targetRotationX + dy * 0.006),
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDragging) {
        return;
      }
      isDragging = false;
      const totalMoved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (totalMoved < 6) {
        spawnHorizontalPulse();
      }
    };

    const handlePointerEnter = () => {
      isHovering = true;
    };

    const handlePointerLeave = () => {
      isHovering = false;
      hoverTiltX = 0;
      hoverTiltY = 0;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCameraZ = Math.max(
        4.8,
        Math.min(9.2, targetCameraZ + e.deltaY * 0.003),
      );
    };

    const handleDoubleClick = () => {
      targetRotationY = -0.32;
      targetRotationX = 0.12;
      targetCameraZ = 7.2;
      spawnHorizontalPulse();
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
    domElem.addEventListener('pointerenter', handlePointerEnter);
    domElem.addEventListener('pointerleave', handlePointerLeave);
    domElem.addEventListener('wheel', handleWheel, { passive: false });
    domElem.addEventListener('dblclick', handleDoubleClick);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      if (!isDragging) {
        targetRotationY += delta * 0.25;
      }

      micPivot.rotation.y +=
        (targetRotationY + hoverTiltY - micPivot.rotation.y) * 0.08;
      micPivot.rotation.x +=
        (targetRotationX + hoverTiltX - micPivot.rotation.x) * 0.08;

      // Tactile click spring bounce & LED intensity response
      bounceImpulse *= Math.pow(0.03, delta);
      glowBoost *= Math.pow(0.05, delta);
      const scalePulse = 1 + bounceImpulse * 0.45;
      micPivot.scale.set(scalePulse, scalePulse, scalePulse);
      micAnchor.position.y = -0.15 + bounceImpulse * 0.5;

      const targetEmissive = (isHovering ? 2.4 : 1.6) + glowBoost;
      glowMat.emissiveIntensity +=
        (targetEmissive - glowMat.emissiveIntensity) * 0.15;

      camera.position.z += (targetCameraZ - camera.position.z) * 0.1;

      // Anchor pulse origin directly to the mic grille's world position.
      grilleCenter.getWorldPosition(grilleWorldPos);
      pulseOrigin.position.copy(grilleWorldPos);

      for (let i = pulseRings.length - 1; i >= 0; i--) {
        const pulse = pulseRings[i];
        pulse.age += delta;
        if (pulse.age < pulse.delay) {
          continue;
        }

        const elapsed = pulse.age - pulse.delay;
        const duration = 1.25;
        const progress = elapsed / duration;

        if (progress >= 1) {
          pulseOrigin.remove(pulse.mesh);
          pulse.mesh.geometry.dispose();
          (pulse.mesh.material as THREE.MeshBasicMaterial).dispose();
          pulseRings.splice(i, 1);
          continue;
        }

        pulse.mesh.visible = true;
        // Expand radially outward in the horizontal plane from the mic head.
        const scale = 0.65 + progress * 3.1;
        pulse.mesh.scale.set(scale, scale, 1);
        (pulse.mesh.material as THREE.MeshBasicMaterial).opacity =
          0.95 * (1 - progress);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      domElem.removeEventListener('pointerdown', handlePointerDown);
      domElem.removeEventListener('pointerenter', handlePointerEnter);
      domElem.removeEventListener('pointerleave', handlePointerLeave);
      domElem.removeEventListener('wheel', handleWheel);
      domElem.removeEventListener('dblclick', handleDoubleClick);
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
      aria-label="Interactive 3D handheld stage microphone"
      title="Drag to orbit · Scroll to zoom · Click mic to pulse · Double-click to reset"
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
    />
  );
}
