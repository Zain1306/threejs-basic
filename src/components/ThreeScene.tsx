
"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// ── Planet definitions ────────────────────────────────

const PLANETS = [
  {
    id: "earth",
    name: "Earth",
    color: 0x2266cc,
    size: 1,
    rotationSpeed: 0.002,
  },
  {
    id: "mars",
    name: "Mars",
    color: 0xc65a36,
    size: 0.85,
    rotationSpeed: 0.0015,
  },
  {
    id: "jupiter",
    name: "Jupiter",
    color: 0xd6a46c,
    size: 1.3,
    rotationSpeed: 0.003,
  },
] as const;

type PlanetId = (typeof PLANETS)[number]["id"];

export default function ThreeScene() {
  // ── React refs ───────────────────────────────────────

  const mountRef = useRef<HTMLDivElement>(null);

  const planetRef = useRef<PlanetId>("earth");

  const setSceneRef = useRef<
    ((id: PlanetId) => void) | null
  >(null);

  const rotationRef = useRef(1);

  // ── React state ──────────────────────────────────────

  const [activePlanet, setActivePlanet] =
    useState<PlanetId>("earth");

  const [isPlaying, setIsPlaying] = useState(true);

  // ── Three.js initialization ──────────────────────────

  useEffect(() => {
    const mount = mountRef.current;

    if (!mount) return;

    // ── Scene ──────────────────────────────────────────

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(0x05060f);

    // ── Camera ─────────────────────────────────────────

    const camera = new THREE.PerspectiveCamera(
      45,
      mount.clientWidth / mount.clientHeight,
      0.1,
      1000
    );

    camera.position.set(0, 0.4, 6);

    // ── Renderer ───────────────────────────────────────

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    renderer.setSize(
      mount.clientWidth,
      mount.clientHeight
    );

    mount.appendChild(renderer.domElement);

    // ── OrbitControls ──────────────────────────────────

    const controls = new OrbitControls(
      camera,
      renderer.domElement
    );

    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.8;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 18;

    // ── Starfield ──────────────────────────────────────

    const starGeo = new THREE.BufferGeometry();

    const positions = new Float32Array(1500 * 3);

    for (let i = 0; i < 1500; i++) {
      const r = 60 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] =
        r * Math.sin(phi) * Math.cos(theta);

      positions[i * 3 + 1] =
        r * Math.sin(phi) * Math.sin(theta);

      positions[i * 3 + 2] =
        r * Math.cos(phi);
    }

    starGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.15,
        sizeAttenuation: true,
      })
    );

    scene.add(stars);

    // ── Lights ─────────────────────────────────────────

    scene.add(
      new THREE.AmbientLight(0x222244, 1)
    );

    const sun = new THREE.DirectionalLight(
      0xffffff,
      2.2
    );

    sun.position.set(5, 2, 4);

    scene.add(sun);

    // ── Planet Group ───────────────────────────────────

    const planetGroup = new THREE.Group();

    scene.add(planetGroup);

    // ── Build Planet ───────────────────────────────────

    const buildPlanet = (id: PlanetId) => {
      // Remove previous planet
      while (planetGroup.children.length > 0) {
        const object = planetGroup.children[0];

        planetGroup.remove(object);

        object.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();

            const materials = Array.isArray(child.material)
              ? child.material
              : [child.material];

            materials.forEach((material) => {
              material.dispose();
            });
          }
        });
      }

      const planet = PLANETS.find(
        (item) => item.id === id
      );

      if (!planet) return;

      const geometry = new THREE.SphereGeometry(
        planet.size,
        64,
        64
      );

      const material = new THREE.MeshStandardMaterial({
        color: planet.color,
        roughness: 0.85,
        metalness: 0,
      });

      const mesh = new THREE.Mesh(
        geometry,
        material
      );

      planetGroup.add(mesh);

      // Update camera zoom limits
      controls.minDistance = planet.size * 1.6;
      controls.maxDistance = planet.size * 18;
    };

    // ── Group Opacity ──────────────────────────────────

    const setGroupOpacity = (
      group: THREE.Group,
      alpha: number
    ) => {
      group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;

        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];

        materials.forEach((material) => {
          material.transparent = true;

          const maxOpacity =
            (material.userData.maxOpacity as
              | number
              | undefined) ?? material.opacity;

          if (material.userData.maxOpacity === undefined) {
            material.userData.maxOpacity = maxOpacity;
          }

          material.opacity = maxOpacity * alpha;
        });
      });
    };

    // ── Tween Animation ────────────────────────────────

    let transitionRaf = 0;

    const tween = (
      from: number,
      to: number,
      duration: number,
      onUpdate: (value: number) => void,
      onDone?: () => void
    ) => {
      const start = performance.now();

      const step = (now: number) => {
        const t = Math.min(
          1,
          (now - start) / duration
        );

        const eased =
          t < 0.5
            ? 2 * t * t
            : 1 - Math.pow(-2 * t + 2, 2) / 2;

        onUpdate(from + (to - from) * eased);

        if (t < 1) {
          transitionRaf = requestAnimationFrame(step);
        } else {
          onDone?.();
        }
      };

      transitionRaf = requestAnimationFrame(step);
    };

    // ── Transition Between Planets ─────────────────────

    const transitionTo = (id: PlanetId) => {
      cancelAnimationFrame(transitionRaf);

      tween(
        1,
        0,
        320,
        (value) => {
          setGroupOpacity(planetGroup, value);
        },
        () => {
          buildPlanet(id);

          setGroupOpacity(planetGroup, 0);

          tween(
            0,
            1,
            450,
            (value) => {
              setGroupOpacity(planetGroup, value);
            }
          );
        }
      );
    };

    // ── Initial Planet & Bridge Ref ────────────────────

    buildPlanet(planetRef.current);

    setGroupOpacity(planetGroup, 1);

    setSceneRef.current = (id: PlanetId) => {
      planetRef.current = id;
      transitionTo(id);
    };

    controls.target.copy(planetGroup.position);

    // ── Resize Handler ─────────────────────────────────

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;

      if (!w || !h) return;

      camera.aspect = w / h;

      camera.updateProjectionMatrix();

      renderer.setSize(w, h);
    };

    const ro = new ResizeObserver(onResize);

    ro.observe(mount);

    // ── Animation Loop ─────────────────────────────────

    let animRaf = 0;

    const animate = () => {
      animRaf = requestAnimationFrame(animate);

      if (planetGroup.children.length > 0) {
        const speed =
          PLANETS.find(
            (p) => p.id === planetRef.current
          )?.rotationSpeed ?? 0.002;

        planetGroup.rotation.y +=
          speed * rotationRef.current;
      }

      controls.update();

      renderer.render(scene, camera);
    };

    animate();

    // ── Cleanup ────────────────────────────────────────

    return () => {
      cancelAnimationFrame(animRaf);
      cancelAnimationFrame(transitionRaf);

      ro.disconnect();

      setSceneRef.current = null;

      controls.dispose();

      planetGroup.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();

          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];

          materials.forEach((material) => {
            material.dispose();
          });
        }
      });

      starGeo.dispose();

      (stars.material as THREE.Material).dispose();

      renderer.dispose();

      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  // ── Event Handlers ───────────────────────────────────

  const handleSelectPlanet = (id: PlanetId) => {
    if (id === activePlanet) return;

    setActivePlanet(id);

    setSceneRef.current?.(id);
  };

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;

      if (rotationRef.current !== null) {
        rotationRef.current = next ? 1 : 0;
      }

      return next;
    });
  };

  // ── JSX ─────────────────────────────────────────────

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05060f]">

      {/* Three.js canvas target */}

      <div
        ref={mountRef}
        className="absolute inset-0"
      />

      {/* Planet selector pills */}

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-wrap justify-center gap-2 px-4">

        {PLANETS.map((planet) => (
          <button
            key={planet.id}
            onClick={() => handleSelectPlanet(planet.id)}
            className={[
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              activePlanet === planet.id
                ? "border-white/40 bg-white/15 text-white"
                : "border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/80",
            ].join(" ")}
          >
            {planet.name}
          </button>
        ))}

      </div>

      {/* Play / Pause */}

      <button
        onClick={handleTogglePlay}
        aria-label={
          isPlaying ? "Pause rotation" : "Resume rotation"
        }
        className="absolute top-6 right-6 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        {isPlaying ? "Ⅱ" : "▶"}
      </button>

    </div>
  );
}
