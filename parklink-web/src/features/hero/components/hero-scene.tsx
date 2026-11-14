"use client";

import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Environment } from "@react-three/drei";
import * as THREE from "three";

/**
 * Ambient 3D backdrop: a slowly rotating wireframe "plate" plane with a
 * gold scan-plane sweeping through it, plus a soft particle field.
 * Purely decorative — never blocks interaction with the DOM above it.
 */
function ScanPlate() {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.15) * 0.25;
    meshRef.current.rotation.x = 0.35 + Math.cos(state.clock.elapsedTime * 0.1) * 0.05;
  });

  return (
    <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.6}>
      <mesh ref={meshRef}>
        <boxGeometry args={[3.2, 1.7, 0.06]} />
        <meshStandardMaterial
          color="#17171A"
          emissive="#C89B4A"
          emissiveIntensity={0.08}
          metalness={0.6}
          roughness={0.35}
          wireframe
        />
      </mesh>
    </Float>
  );
}

function Particles({ count = 120 }: { count?: number }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 6;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    return arr;
  }, [count]);

  const pointsRef = useRef<THREE.Points>(null);

  useFrame((state) => {
    if (!pointsRef.current) return;
    pointsRef.current.rotation.y = state.clock.elapsedTime * 0.02;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#C89B4A" size={0.018} sizeAttenuation transparent opacity={0.5} />
    </points>
  );
}

export function HeroScene() {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 45 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.4} />
      <pointLight position={[3, 2, 4]} intensity={1.1} color="#E0B768" />
      <ScanPlate />
      <Particles />
      <Environment preset="city" />
    </Canvas>
  );
}
