import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { exhibits } from './exhibits';

const MODEL_URL = '/models/devatlas-train-v4.glb';
const RAIL_X = .83;
const RAIL_HEIGHT = .07;
const RAIL_Y = -.015;
const RAIL_TOP = RAIL_Y + RAIL_HEIGHT / 2;
const WHEEL_RADIUS = .25;

function disposeTree(root) {
  const geometry = new Set();
  const materials = new Set();
  root.traverse(object => {
    if (object.geometry) geometry.add(object.geometry);
    if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
  });
  geometry.forEach(item => item.dispose());
  materials.forEach(item => item.dispose());
}

export function MetroTrain3D({ career, express, running = true, scrollProgressRef, surgeTrigger }) {
  const hostRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const live = useRef({ career, express, running, surgeTrigger });
  useEffect(() => { live.current = { career, express, running, surgeTrigger }; }, [career, express, running, surgeTrigger]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return undefined;
    if (typeof window.WebGL2RenderingContext === 'undefined') {
      setStatus('fallback');
      return undefined;
    }
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(media?.matches);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setStatus('fallback');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'metro-3d-canvas';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, .06);
    scene.environment = environment.texture;
    room.dispose();
    const camera = new THREE.PerspectiveCamera(32, 1, .08, 80);
    // A stationary eye-level camera, rather than pointer-controlled orbit/FOV effects.
    camera.position.set(2.4, 1.85, 8.8);
    camera.lookAt(0, 1.55, 0);
    scene.add(new THREE.HemisphereLight(0xfff8ee, 0x7d7371, .45));
    const key = new THREE.DirectionalLight(0xfff0dc, 1.8);
    key.position.set(-3, 8, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { near: 1, far: 25, left: -5, right: 5, top: 5, bottom: -5 });
    key.shadow.bias = -.0004;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xdce8ff, .7);
    fill.position.set(4, 3, -3);
    scene.add(fill);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 45), new THREE.ShadowMaterial({ opacity: .09 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -.1;
    floor.receiveShadow = true;
    scene.add(floor);

    // A tracking-camera illusion: ties recede beneath the train as it cruises.
    // Scroll adds the separate approach toward the viewer.
    const track = new THREE.Group();
    const railGeometry = new THREE.BoxGeometry(.065, RAIL_HEIGHT, 34);
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0xa19a92, metalness: .75, roughness: .4 });
    for (const x of [-RAIL_X, RAIL_X]) {
      const rail = new THREE.Mesh(railGeometry, railMaterial);
      rail.position.set(x, RAIL_Y, -8);
      track.add(rail);
    }
    const tieGeometry = new THREE.BoxGeometry(2.05, .035, .16);
    const tieMaterial = new THREE.MeshStandardMaterial({ color: 0xc6beb4, roughness: .85 });
    const ties = [];
    const tieSpacing = .95;
    const tieCount = 36;
    for (let i = 0; i < tieCount; i++) {
      const tie = new THREE.Mesh(tieGeometry, tieMaterial);
      tie.position.set(0, RAIL_Y - RAIL_HEIGHT / 2 - .035 / 2, 7 - i * tieSpacing);
      track.add(tie);
      ties.push(tie);
    }
    scene.add(track);
    const train = new THREE.Group();
    scene.add(train);
    const wheels = [];
    const accents = new Set();
    const headlights = new Set();
    let disposed = false;
    let failed = false;
    let modelLoaded = false;
    let inView = true;
    let frame = 0;
    let last = 0;
    let distance = 0;
    let cruiseDistance = 0;
    let cruiseSpeed = 0;
    let lastSurge = live.current.surgeTrigger;
    let pulse = 0;
    const color = new THREE.Color();
    const axleAxis = new THREE.Vector3(1, 0, 0);
    const rolling = new THREE.Quaternion();

    const draw = now => {
      frame = 0;
      if (disposed || failed || !inView || document.hidden) return;
      const dt = Math.min(.05, Math.max(0, (now - (last || now)) / 1000));
      last = now;
      const p = reducedMotion ? 0 : THREE.MathUtils.clamp(scrollProgressRef?.current || 0, 0, 1);
      const travel = live.current.express ? Math.pow(p, .9) : p;
      const target = travel * 7.4;
      // Time-based damping avoids the frame-rate-dependent jumps of a fixed lerp.
      const response = 1 - Math.exp(-dt / (live.current.express ? .06 : .11));
      distance = reducedMotion ? 0 : THREE.MathUtils.lerp(distance, target, response);
      if (Math.abs(distance - target) < .0001) distance = target;
      const cruising = modelLoaded && live.current.running && !reducedMotion;
      const desiredSpeed = live.current.express ? 6 : 3;
      cruiseSpeed = cruising ? THREE.MathUtils.lerp(cruiseSpeed, desiredSpeed, 1 - Math.exp(-dt / .45)) : 0;
      cruiseDistance += cruiseSpeed * dt;
      const phase = reducedMotion ? 0 : cruiseDistance;
      // Keep both axles parallel to the rails and the wheel treads on their heads.
      // The camera supplies the three-quarter view; the train never turns off-track.
      train.position.set(0, RAIL_TOP, -2.9 + distance);
      train.rotation.set(0, 0, 0);
      rolling.setFromAxisAngle(axleAxis, ((distance + phase) / WHEEL_RADIUS) % (Math.PI * 2));
      wheels.forEach(({ object, initial }) => { object.quaternion.copy(initial).premultiply(rolling); });
      ties.forEach((tie, index) => { tie.position.z = 7 - ((index * tieSpacing + phase) % (tieCount * tieSpacing)); });
      const exhibit = exhibits[live.current.career?.slug] || exhibits.frontend;
      color.set(exhibit.ink);
      accents.forEach(material => material.color.lerp(color, reducedMotion ? 1 : response));
      if (lastSurge !== live.current.surgeTrigger) {
        lastSurge = live.current.surgeTrigger;
        pulse = reducedMotion ? 0 : .3;
      }
      pulse = Math.max(0, pulse - dt);
      headlights.forEach(material => { material.emissiveIntensity = 2.3 + pulse; });
      const alpha = 1 - THREE.MathUtils.smoothstep(p, .91, 1);
      renderer.domElement.style.opacity = String(alpha);
      // Small observable values also make lifecycle/motion checks possible without exposing the scene.
      container.dataset.distance = distance.toFixed(4);
      container.dataset.progress = p.toFixed(3);
      container.dataset.reducedMotion = String(reducedMotion);
      container.dataset.cruiseDistance = cruiseDistance.toFixed(4);
      container.dataset.cruiseSpeed = cruiseSpeed.toFixed(3);
      container.dataset.running = String(cruising);
      renderer.render(scene, camera);
      const changingColor = [...accents].some(material => Math.abs(material.color.r - color.r) + Math.abs(material.color.g - color.g) + Math.abs(material.color.b - color.b) > .002);
      if (cruising || !modelLoaded || Math.abs(distance - target) > .0001 || pulse > 0 || changingColor) schedule();
    };
    const schedule = () => { if (!frame && !disposed && !failed && inView && !document.hidden) frame = requestAnimationFrame(draw); };
    new GLTFLoader().load(MODEL_URL, gltf => {
      if (disposed) { disposeTree(gltf.scene); return; }
      gltf.scene.traverse(object => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.name.startsWith('Wheel_')) wheels.push({ object, initial: object.quaternion.clone() });
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          // Glass should read as a dark cab interior, with a restrained reflection.
          if (material.name === 'SmokedCabGlass') {
            material.envMapIntensity = .08;
            material.clearcoat = .05;
            material.metalness = 0;
            material.roughness = .35;
            material.color.set('#0b1b24');
          }
          if (material.name === 'CabBurgundy') material.envMapIntensity = .5;
          if (material.name === 'AccentLivery') accents.add(material);
          if (material.name === 'HeadlightGlow') headlights.add(material);
        });
      });
      train.add(gltf.scene);
      modelLoaded = true;
      container.dataset.model = 'blender-v4';
      container.dataset.wheels = String(wheels.length);
      setStatus('ready');
      schedule();
    }, undefined, () => { if (!disposed) { failed = true; setStatus('fallback'); cancelAnimationFrame(frame); frame = 0; } });

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const compact = width < 900;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(32) / 2) * Math.max(1, 1.1 / camera.aspect)));
      camera.setViewOffset(width, height, compact ? 0 : -width * .23, compact ? -height * .17 : 0, width, height);
      camera.updateProjectionMatrix();
      schedule();
    };
    resize();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(container);
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView) { last = 0; schedule(); }
      else { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: '80px' }) : null;
    observer?.observe(container);
    const visibility = () => { last = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else schedule(); };
    const motion = () => { reducedMotion = Boolean(media?.matches); schedule(); };
    const lost = event => { event.preventDefault(); failed = true; setStatus('fallback'); cancelAnimationFrame(frame); frame = 0; };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('metro-scroll-progress', schedule);
    media?.addEventListener('change', motion);
    renderer.domElement.addEventListener('webglcontextlost', lost);
    schedule();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('metro-scroll-progress', schedule);
      media?.removeEventListener('change', motion);
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      disposeTree(scene);
      environment.dispose();
      pmrem.dispose();
      key.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [scrollProgressRef]);

  // Reduced-motion rendering sleeps between interactions, so wake it on a prop change.
  useEffect(() => { window.dispatchEvent(new Event('metro-scroll-progress')); }, [career, express, running, surgeTrigger]);

  return <div className="metro-3d-host">
    <div ref={hostRef} className="metro-3d-viewport" data-loaded={status === 'ready'} aria-hidden="true" />
    {status === 'fallback' && <img className="metro-3d-poster" src="/images/metro-train-v4.png" alt="" aria-hidden="true" />}
  </div>;
}
