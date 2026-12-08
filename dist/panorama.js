import {decorate} from './icons.js';

const directions = {
  left: [1, 0, 'Olhar à esquerda', 'back'],
  up: [0, 1, 'Olhar para cima', 'next'],
  down: [0, -1, 'Olhar para baixo', 'next'],
  right: [-1, 0, 'Olhar à direita', 'next']
};

export function showPanorama(dialog, title, imagePath) {
  const T = window.THREE;
  const stage = dialog.querySelector('.panorama-stage');
  const motion = dialog.querySelector('.panorama-motion');
  const status = dialog.querySelector('.panorama-status');
  const controls = dialog.querySelector('.panorama-controls');
  const close = decorate(dialog.querySelector('.panorama-close'), 'close', 'Fechar vista 360°');
  const events = new AbortController();
  const options = {signal: events.signal};
  let renderer, geometry, material, texture, resize, sensorTimer, sensorHandler;
  let motionState = 'off';
  let drag;

  const camera = new T.PerspectiveCamera(68, 1, .1, 600);
  const scene = new T.Scene();
  const rotation = new T.Euler(0, 0, 0, 'YXZ');
  const sensorRotation = new T.Euler(0, 0, 0, 'YXZ');
  const device = new T.Quaternion();
  const alignment = new T.Quaternion();
  const upright = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  const screenAxis = new T.Vector3(0, 0, 1);
  const screenRotation = new T.Quaternion();
  const radians = T.MathUtils.degToRad;
  const Orientation = window.DeviceOrientationEvent;

  function draw() {
    if (dialog.open && renderer) renderer.render(scene, camera);
  }

  function stopMotion(message = '') {
    clearTimeout(sensorTimer);
    if (sensorHandler) window.removeEventListener('deviceorientation', sensorHandler);
    sensorHandler = null;
    motionState = 'off';
    motion.setAttribute('aria-pressed', 'false');
    status.textContent = message;
  }

  async function startMotion() {
    motionState = 'permission';
    motion.setAttribute('aria-pressed', 'true');
    try {
      if (Orientation.requestPermission && await Orientation.requestPermission() !== 'granted') {
        if (dialog.open) stopMotion('Permissão de movimento indisponível. Arraste para explorar.');
        return;
      }
    } catch {
      if (dialog.open) stopMotion('Movimento indisponível. Arraste para explorar.');
      return;
    }
    if (events.signal.aborted || !dialog.open || motionState !== 'permission') return;
    motionState = 'waiting';
    sensorHandler = event => {
      if (![event.alpha, event.beta, event.gamma].every(Number.isFinite)) return;
      const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
      sensorRotation.set(radians(event.beta), radians(event.alpha), -radians(event.gamma), 'YXZ');
      screenRotation.setFromAxisAngle(screenAxis, -radians(angle));
      device.setFromEuler(sensorRotation).multiply(upright).multiply(screenRotation);
      if (motionState === 'waiting') {
        alignment.copy(device).invert().premultiply(camera.quaternion);
        motionState = 'active';
        drag = null;
        status.textContent = '';
        clearTimeout(sensorTimer);
      }
      camera.quaternion.copy(alignment).multiply(device);
      draw();
    };
    window.addEventListener('deviceorientation', sensorHandler);
    sensorTimer = setTimeout(() => {
      stopMotion('Sensor indisponível. Arraste ou use as setas para explorar.');
    }, 2000);
  }

  function turn(yaw, pitch) {
    if (motionState !== 'off') stopMotion();
    rotation.setFromQuaternion(camera.quaternion);
    rotation.y += yaw;
    rotation.x = T.MathUtils.clamp(rotation.x + pitch, -Math.PI / 2, Math.PI / 2);
    rotation.z = 0;
    camera.quaternion.setFromEuler(rotation);
    draw();
  }

  function cleanup() {
    events.abort();
    stopMotion();
    resize?.disconnect();
    geometry?.dispose();
    material?.dispose();
    texture?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    stage.replaceChildren();
  }

  close.addEventListener('click', () => dialog.close(), options);
  dialog.addEventListener('close', cleanup, {...options, once: true});
  dialog.querySelector('#panorama-title').textContent = title;
  controls.hidden = true;
  motion.hidden = true;
  status.textContent = 'Carregando panorama…';
  dialog.showModal();

  new T.TextureLoader().load(new URL(imagePath, import.meta.url).href, loaded => {
    if (events.signal.aborted || !dialog.open) {
      loaded.dispose();
      return;
    }
    texture = loaded;
    try {
      renderer = new T.WebGLRenderer({antialias: true});
    } catch {
      texture.dispose();
      texture = null;
      status.textContent = 'Vista 360° indisponível neste navegador.';
      return;
    }
    texture.colorSpace = T.SRGBColorSpace;
    geometry = new T.SphereGeometry(100, 48, 32).scale(-1, 1, 1);
    material = new T.MeshBasicMaterial({map: texture});
    const sphere = new T.Mesh(geometry, material);
    sphere.rotation.y = -Math.PI / 2;
    scene.add(sphere);
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    stage.append(canvas);
    resize = new ResizeObserver(() => {
      if (!stage.clientWidth || !stage.clientHeight) return;
      camera.aspect = stage.clientWidth / stage.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
      draw();
    });
    resize.observe(stage);
    controls.hidden = false;
    status.textContent = '';

    for (const button of controls.querySelectorAll('[data-turn]')) {
      const [yaw, pitch, label, icon] = directions[button.dataset.turn];
      decorate(button, icon, label);
      button.addEventListener('click', () => turn(yaw * .27, pitch * .27), options);
    }
    stage.addEventListener('keydown', event => {
      if (!event.key.startsWith('Arrow')) return;
      const direction = directions[event.key.slice(5).toLowerCase()];
      if (!direction) return;
      event.preventDefault();
      turn(direction[0] * .16, direction[1] * .16);
    }, options);
    canvas.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0) return;
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
      canvas.setPointerCapture(event.pointerId);
    }, options);
    canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const speed = radians(camera.fov) / Math.max(1, stage.clientHeight);
      turn((event.clientX - drag.x) * speed, (event.clientY - drag.y) * speed);
      drag.x = event.clientX;
      drag.y = event.clientY;
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, event => {
        if (drag?.id === event.pointerId) drag = null;
      }, options);
    }
    if (Orientation && window.isSecureContext) {
      const handheld = window.matchMedia('(pointer: coarse)').matches;
      motion.hidden = !(handheld || Orientation.requestPermission);
      motion.addEventListener('click', () => {
        if (motionState === 'off') startMotion();
        else stopMotion();
      }, options);
      if (handheld && !Orientation.requestPermission) startMotion();
    }
  }, undefined, () => {
    if (dialog.open && !events.signal.aborted) status.textContent = 'Não foi possível carregar o panorama.';
  });
}
