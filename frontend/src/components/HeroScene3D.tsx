'use client';

/**
 * Lightweight, mobile-optimized Three.js 3D Hero Visual:
 * Floating emerald-gold stylized prism + golden wireframe cage + subtle orbiting accent ring.
 * Capped at dpr={[1, 1.5]} for smooth performance on budget Android devices and respects reduced motion.
 */
import { Float, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';

function BazaarPrism({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const wireRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const clamped = Math.min(delta, 0.05);
    if (groupRef.current) {
      groupRef.current.rotation.y += clamped * 0.45;
      // Subtle pointer parallax
      const targetX = state.pointer.y * 0.25;
      const targetZ = -state.pointer.x * 0.2;
      groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.06;
      groupRef.current.rotation.z += (targetZ - groupRef.current.rotation.z) * 0.06;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= clamped * 0.55;
    }
    if (wireRef.current) {
      wireRef.current.rotation.y -= clamped * 0.2;
    }
  });

  return (
    <Float speed={reducedMotion ? 0 : 1.8} rotationIntensity={reducedMotion ? 0 : 0.25} floatIntensity={reducedMotion ? 0 : 0.55}>
      <group ref={groupRef}>
        {/* Core emerald faceted prism */}
        <mesh castShadow>
          <octahedronGeometry args={[1.15, 0]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#047857"
            emissiveIntensity={0.4}
            roughness={0.18}
            metalness={0.65}
          />
        </mesh>

        {/* Outer golden wireframe halo */}
        <mesh ref={wireRef} scale={1.34}>
          <octahedronGeometry args={[1.15, 0]} />
          <meshBasicMaterial color="#fbbf24" wireframe transparent opacity={0.48} />
        </mesh>

        {/* Orbiting saffron-gold price-tag ring */}
        <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0.35, 0]}>
          <torusGeometry args={[1.75, 0.035, 12, 48]} />
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.5} metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    </Float>
  );
}

class WebGLErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function StaticFallback() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="grid h-36 w-36 place-items-center rounded-3xl bg-white/10 shadow-lg ring-1 ring-white/25 backdrop-blur">
        <span className="text-5xl font-black text-saffron-400">₹</span>
      </div>
    </div>
  );
}

export default function HeroScene3D() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <WebGLErrorBoundary fallback={<StaticFallback />}>
      <div className="h-full w-full" aria-hidden="true">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 5.2], fov: 42 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.75} />
          <directionalLight position={[4, 5, 5]} intensity={1.8} color="#ffffff" />
          <pointLight position={[-4, -3, 3]} intensity={1.2} color="#fbbf24" />
          <pointLight position={[0, 3, -3]} intensity={0.9} color="#34d399" />

          <BazaarPrism reducedMotion={reducedMotion} />

          {!reducedMotion && (
            <Sparkles count={24} scale={4.2} size={2.2} speed={0.35} color="#fde68a" opacity={0.75} />
          )}
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
