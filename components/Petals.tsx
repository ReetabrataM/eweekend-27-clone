"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** Sakura petals tumbling through real 3D space in front of the painting. */
export default function Petals() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return; // no WebGL: the page works without petals
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 60);
    camera.position.z = 12;

    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(0.55, -0.2, 0.45, 0.45, 0.12, 0.5);
    s.lineTo(0, 0.36);
    s.lineTo(-0.12, 0.5);
    s.bezierCurveTo(-0.45, 0.45, -0.55, -0.2, 0, -0.5);
    const geo = new THREE.ShapeGeometry(s, 8);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const count = window.innerWidth < 700 ? 60 : 140;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const colors = ["#F7B0D3", "#E67AA7", "#FFE7C7", "#C85AB0"].map((c) => new THREE.Color(c));
    const r = THREE.MathUtils.randFloat;
    const petals = Array.from({ length: count }, (_, i) => {
      mesh.setColorAt(i, colors[i % colors.length]);
      return {
        x: r(-16, 16), y: r(-10, 10), z: r(-12, 6),
        size: r(0.12, 0.32), fall: r(0.4, 1.3), sway: r(0.4, 1.4),
        phase: r(0, Math.PI * 2), spin: r(0.4, 1.8),
      };
    });
    scene.add(mesh);

    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    };
    resize();
    let mx = 0, my = 0;
    const move = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);

    const o = new THREE.Object3D();
    let frame = 0;
    const draw = (ms: number) => {
      const t = ms / 1000;
      const scroll = window.scrollY * 0.004;
      petals.forEach((p, i) => {
        const y = ((((p.y - t * p.fall + scroll) % 20) + 20) % 20) - 10;
        o.position.set(p.x + Math.sin(t * 0.6 + p.phase) * p.sway, y, p.z);
        o.rotation.set(t * p.spin + p.phase, t * p.spin * 0.6, p.phase + t * 0.3);
        o.scale.setScalar(p.size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      camera.position.x += (mx * 2 - camera.position.x) * 0.04;
      camera.position.y += (-my * 1.4 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      geo.dispose();
      mat.dispose();
      mesh.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="petals" ref={host} aria-hidden />;
}
