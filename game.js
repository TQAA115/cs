import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const view = document.querySelector("#game-view");
const intro = document.querySelector("#intro");
const result = document.querySelector("#result");
const scoreLabel = document.querySelector("#score");
const timerLabel = document.querySelector("#timer");
const progress = document.querySelector("#progress");
const toast = document.querySelector("#toast");
const hitMarker = document.querySelector("#hit-marker");
const TARGET_SCORE = 13;
const ACTIVE_TARGETS = 6;
const ROUND_SECONDS = 75;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#cbdacf");
scene.fog = new THREE.Fog("#cbdacf", 45, 95);

const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 140);
camera.position.set(0, 1.7, 9);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
view.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight("#f5fff4", "#779188", 2.1));
const sun = new THREE.DirectionalLight("#fff7dd", 2.8);
sun.position.set(-8, 15, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: "#a9c1b2", roughness: 0.94 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);

const wallMaterial = new THREE.MeshStandardMaterial({ color: "#d2ddd2", roughness: 0.83 });
const trimMaterial = new THREE.MeshStandardMaterial({ color: "#344b43", roughness: 0.62, metalness: 0.25 });
const coralMaterial = new THREE.MeshStandardMaterial({ color: "#e55b45", roughness: 0.5, emissive: "#57170f", emissiveIntensity: 0.28 });
const boxColliders = [];
function addBox(width, height, depth, x, y, z, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  boxColliders.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
  });
  return mesh;
}

const cityLoader = new GLTFLoader();
const cityModels = new Map();
const cityModelPath = "./assets/kenney_city-kit-roads/Models/GLB%20format/";
const trafficLights = [];

function loadCityModel(name) {
  if (!cityModels.has(name)) {
    cityModels.set(name, cityLoader.loadAsync(`${cityModelPath}${name}.glb`).then(({ scene: model }) => {
      model.traverse((part) => {
        if (!part.isMesh) return;
        part.castShadow = true;
        part.receiveShadow = true;
      });
      return model;
    }));
  }
  return cityModels.get(name).then((model) => model.clone(true));
}

async function placeCityModel(name, x, z, scale, rotation = 0) {
  const model = await loadCityModel(name);
  model.position.set(x, 0, z);
  model.scale.setScalar(scale);
  model.rotation.y = rotation;
  if (name === "traffic-light") {
    const bulbGeometry = new THREE.SphereGeometry(.026, 10, 8);
    const bulbSpecs = [
      { color: "#ff2b20", emissive: "#ff1208", y: .445 },
      { color: "#ffd84a", emissive: "#ffb000", y: .355 },
      { color: "#42ef72", emissive: "#19dc4d", y: .265 },
    ];
    const bulbs = [];
    for (const bulbSpec of bulbSpecs) {
      const material = new THREE.MeshStandardMaterial({
        color: "#2b302d",
        emissive: "#000000",
        emissiveIntensity: 0,
        roughness: .35,
      });
      const bulb = new THREE.Mesh(bulbGeometry, material);
      bulb.position.set(-0.014, bulbSpec.y, .046);
      bulb.scale.set(1.15, 1, .25);
      bulb.userData.activeColor = bulbSpec.color;
      bulb.userData.activeEmissive = bulbSpec.emissive;
      model.add(bulb);
      bulbs.push(bulb);
    }
    trafficLights.push(bulbs);
  }
  scene.add(model);
}

function buildCityKitScene() {
  const placements = [];
  const tileSize = 9;
  const roadSpacing = 9;
  placements.push(placeCityModel("road-crossroad", 0, 0, tileSize));
  for (const offset of [-18, -9, 9, 18]) {
    if (offset !== -9) placements.push(placeCityModel("road-straight", 0, offset, tileSize));
    placements.push(placeCityModel("road-straight", offset, 0, tileSize, Math.PI / 2));
  }
  placements.push(placeCityModel("road-crossing", 0, -roadSpacing, tileSize));

  for (const [x, z, rotation] of [
    [-5.85, -5.85, 0], [5.85, -5.85, Math.PI / 2],
    [-5.85, 5.85, -Math.PI / 2], [5.85, 5.85, Math.PI],
  ]) {
    placements.push(placeCityModel("traffic-light", x, z, 17.5, rotation));
    boxColliders.push({
      minX: x - 0.9,
      maxX: x + 0.9,
      minZ: z - 0.9,
      maxZ: z + 0.9,
    });
  }

  for (const [x, z, rotation] of [
    [-5.2, -5.2, 0], [5.2, -5.2, Math.PI / 2],
    [-5.2, 5.2, -Math.PI / 2], [5.2, 5.2, Math.PI],
  ]) {
    placements.push(placeCityModel("construction-cone", x, z, 1.5, rotation));
  }

  for (const [x, z, rotation] of [
    [-14.6, -14.6, 0], [14.6, -14.6, Math.PI / 2],
    [-14.6, 14.6, -Math.PI / 2], [14.6, 14.6, Math.PI],
  ]) {
    placements.push(placeCityModel("light-square", x, z, 2.6, rotation));
  }

  return Promise.all(placements.map((placement) => placement.catch((error) => {
    console.warn("Unable to load city kit model:", error);
  })));
}

buildCityKitScene();

for (const z of [-49.5, 49.5]) {
  addBox(100, 5, 0.7, 0, 2.5, z, wallMaterial);
  addBox(100, 0.24, 0.9, 0, 5.12, z, coralMaterial);
}
for (const x of [-49.5, 49.5]) {
  addBox(0.7, 5, 99, x, 2.5, 0, wallMaterial);
  addBox(0.9, 0.24, 99, x, 5.12, 0, coralMaterial);
}
for (const [x, z, scale] of [[-8, -5, 1], [7, -7, 1.1], [-10, 7, .85], [10, 8, .9], [0, -13, 1]]) {
  addBox(2.4 * scale, 1.7 * scale, 1.8 * scale, x, .85 * scale, z, trimMaterial);
  addBox(2.45 * scale, .08, 1.86 * scale, x, 1.7 * scale, z, coralMaterial);
}
for (let index = 0; index < 8; index += 1) {
  const x = (index % 4) * 11 - 16.5;
  const z = index < 4 ? -17.8 : 17.8;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 3.2, 8), trimMaterial);
  post.position.set(x, 1.6, z);
  post.castShadow = true;
  scene.add(post);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.8, .18, .18), new THREE.MeshStandardMaterial({ color: "#46c7b1", emissive: "#147f70", emissiveIntensity: 1.4 }));
  lamp.position.set(x, 3.2, z);
  scene.add(lamp);
}

const targets = [];
const birdBodyMaterial = new THREE.MeshStandardMaterial({ color: "#e6ede8", roughness: .72 });
const birdWingMaterial = new THREE.MeshStandardMaterial({ color: "#7c9b91", roughness: .68, side: THREE.DoubleSide });
const birdDarkMaterial = new THREE.MeshStandardMaterial({ color: "#344b43", roughness: .55 });
const birdBeakMaterial = new THREE.MeshStandardMaterial({ color: "#d7a94b", roughness: .5 });
const targetCore = new THREE.MeshStandardMaterial({ color: "#b7fff0", emissive: "#44dfc1", emissiveIntensity: 2.3, roughness: .25 });

function spawnTarget() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 10), birdBodyMaterial);
  body.scale.set(1, .72, 1.25);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), birdBodyMaterial);
  head.position.z = .58;
  head.castShadow = true;
  group.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(.09, .32, 8), birdBeakMaterial);
  beak.position.z = .88;
  beak.rotation.x = Math.PI / 2;
  beak.castShadow = true;
  group.add(beak);

  const eyeGeometry = new THREE.SphereGeometry(.035, 8, 6);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeometry, birdDarkMaterial);
    eye.position.set(side * .16, .12, .78);
    group.add(eye);

    const wing = new THREE.Mesh(new THREE.SphereGeometry(.58, 12, 8), birdWingMaterial);
    wing.scale.set(.35, .1, 1);
    wing.position.set(side * .68, .12, 0);
    wing.rotation.z = side * -.12;
    wing.castShadow = true;
    group.add(wing);
  }
  const position = getTargetPosition();
  group.position.copy(position);
  scene.add(group);
  const target = { group, phase: Math.random() * Math.PI * 2, speed: .65 + Math.random() * .55, radius: .3 + Math.random() * .55, origin: position.clone() };
  group.traverse((part) => { if (part.isMesh) part.userData.target = target; });
  targets.push(target);
}

function getTargetPosition() {
  const angle = Math.random() * Math.PI * 2;
  const radius = 8 + Math.random() * 38;
  return new THREE.Vector3(Math.cos(angle) * radius, 1.7 + Math.random() * 3.6, Math.sin(angle) * radius - 1);
}

function resetTargets() {
  for (const target of targets) scene.remove(target.group);
  targets.length = 0;
  for (let index = 0; index < ACTIVE_TARGETS; index += 1) spawnTarget();
}

resetTargets();

const raycaster = new THREE.Raycaster();
raycaster.far = 100;
const center = new THREE.Vector2(0, 0);
const keys = new Set();
const clock = new THREE.Clock();
let yaw = 0;
let pitch = 0;
let score = 0;
let timeLeft = ROUND_SECONDS;
let running = false;
let draggingAim = false;
let shotCooldown = 0;
let toastTimeout;

function formatTime(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function updateScore() {
  scoreLabel.textContent = String(score).padStart(2, "0");
  progress.style.width = `${Math.min(score / TARGET_SCORE, 1) * 100}%`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 1700);
}

function requestAimLock() {
  try {
    renderer.domElement.requestPointerLock?.()?.catch(() => showToast("DRAG TO AIM · CLICK TO FIRE"));
  } catch {
    showToast("DRAG TO AIM · CLICK TO FIRE");
  }
}

function endRound(won) {
  if (!running) return;
  running = false;
  document.exitPointerLock?.();
  document.querySelector("#result-kicker").textContent = won ? "SIMULATION COMPLETE" : "TIME LIMIT REACHED";
  document.querySelector("#result-title").textContent = won ? "訓練完成" : "時間到";
  document.querySelector("#result-copy").textContent = won ? "目標已全數清除，做得漂亮。" : "還差一點，再試一次把目標全部清除。";
  document.querySelector("#final-score").textContent = `${String(score).padStart(2, "0")} / ${TARGET_SCORE}`;
  result.classList.remove("hidden");
}

function startRound() {
  score = 0;
  timeLeft = ROUND_SECONDS;
  resetTargets();
  updateScore();
  timerLabel.textContent = formatTime(timeLeft);
  result.classList.add("hidden");
  intro.classList.add("hidden");
  running = true;
  if (document.pointerLockElement !== renderer.domElement) requestAimLock();
  showToast("CLICK TO FIRE · CLEAR 13 BIRDS");
}

function shoot() {
  if (!running || shotCooldown > 0) return;
  shotCooldown = .18;
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObjects(targets.map((target) => target.group), true);
  if (hits.length === 0) return;
  const target = hits[0].object.userData.target;
  if (!target) return;
  scene.remove(target.group);
  targets.splice(targets.indexOf(target), 1);
  score += 1;
  if (score < TARGET_SCORE) spawnTarget();
  updateScore();
  hitMarker.classList.remove("active");
  void hitMarker.offsetWidth;
  hitMarker.classList.add("active");
  for (let index = 0; index < 8; index += 1) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(.045, 5, 5), targetCore);
    spark.position.copy(hits[0].point);
    spark.userData.velocity = new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 4, (Math.random() - .5) * 5);
    spark.userData.life = .45 + Math.random() * .25;
    scene.add(spark);
    sparks.push(spark);
  }
  if (score >= TARGET_SCORE) endRound(true);
}

const sparks = [];
document.querySelector("#start-button").addEventListener("click", startRound);
document.querySelector("#restart-button").addEventListener("click", startRound);
window.addEventListener("keydown", (event) => {
  if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR" && !running) startRound();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("mousemove", (event) => {
  if (!running || (document.pointerLockElement !== renderer.domElement && !draggingAim)) return;
  yaw -= event.movementX * .0022;
  pitch = THREE.MathUtils.clamp(pitch - event.movementY * .0022, -1.15, 1.15);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
});
renderer.domElement.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  if (!running) return;
  draggingAim = true;
  if (document.pointerLockElement !== renderer.domElement) requestAimLock();
  shoot();
});
window.addEventListener("mouseup", () => { draggingAim = false; });
document.addEventListener("pointerlockchange", () => {
  if (running && document.pointerLockElement !== renderer.domElement) showToast("CLICK THE ARENA TO RESUME AIMING");
});
document.addEventListener("pointerlockerror", () => {
  if (running) showToast("DRAG TO AIM · CLICK TO FIRE");
});
window.addEventListener("resize", resize);

function resize() {
  const width = view.clientWidth;
  const height = view.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function canOccupy(x, z) {
  const playerRadius = 0.45;
  return !boxColliders.some((box) =>
    x + playerRadius > box.minX &&
    x - playerRadius < box.maxX &&
    z + playerRadius > box.minZ &&
    z - playerRadius < box.maxZ
  );
}

function updateTrafficLights() {
  const phase = (performance.now() / 1000) % 9;
  const activeIndex = phase < 3 ? 0 : phase < 6 ? 2 : 1;
  for (const bulbs of trafficLights) {
    bulbs.forEach((bulb, index) => {
      const active = index === activeIndex;
      bulb.material.color.set(active ? bulb.userData.activeColor : "#202522");
      bulb.material.emissive.set(active ? bulb.userData.activeEmissive : "#000000");
      bulb.material.emissiveIntensity = active ? 3.5 : 0;
    });
  }
}

function update(delta) {
  updateTrafficLights();
  shotCooldown = Math.max(0, shotCooldown - delta);
  if (running) {
    timeLeft -= delta;
    timerLabel.textContent = formatTime(timeLeft);
    if (timeLeft <= 0) endRound(false);
    const movement = new THREE.Vector3(Number(keys.has("KeyD")) - Number(keys.has("KeyA")), 0, Number(keys.has("KeyS")) - Number(keys.has("KeyW")));
    if (movement.lengthSq() > 0) {
      movement.normalize().multiplyScalar(7.5 * delta).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const nextX = THREE.MathUtils.clamp(camera.position.x + movement.x, -48, 48);
      if (canOccupy(nextX, camera.position.z)) camera.position.x = nextX;
      const nextZ = THREE.MathUtils.clamp(camera.position.z + movement.z, -48, 48);
      if (canOccupy(camera.position.x, nextZ)) camera.position.z = nextZ;
    }
    camera.position.y = 1.7;
  }
  for (const target of targets) {
    target.phase += delta * target.speed;
    target.group.position.x = target.origin.x + Math.sin(target.phase) * target.radius;
    target.group.position.y = target.origin.y + Math.sin(target.phase * 1.6) * .35;
    target.group.position.z = target.origin.z + Math.cos(target.phase * .7) * target.radius;
    target.group.rotation.y += delta * .7;
    target.group.children[2].rotation.z += delta * 1.2;
  }
  for (let index = sparks.length - 1; index >= 0; index -= 1) {
    const spark = sparks[index];
    spark.userData.life -= delta;
    spark.position.addScaledVector(spark.userData.velocity, delta);
    spark.userData.velocity.y -= delta * 7;
    spark.scale.setScalar(Math.max(0, spark.userData.life * 2));
    if (spark.userData.life <= 0) {
      scene.remove(spark);
      sparks.splice(index, 1);
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), .05);
  update(delta);
  renderer.render(scene, camera);
}

resize();
animate();