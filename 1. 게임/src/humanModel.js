// 3인칭 사람 모델의 지오메트리를 준비한다 — 모양은 humanShapes.js가 깎고, 여기서는 그걸 **언제·어디서**
// 깎을지와 three.js 지오메트리로 바꾸는 일을 맡는다(사용자 요청 — "사람을 더 리얼하게 (엄청 고퀄하게)").
//
// 깎는 데 몇 초가 걸린다. 그래서:
//   1. 브라우저(IndexedDB)에 저장해 둔 결과가 있으면 그걸 쓴다 — 두 번째 접속부터는 바로 뜬다.
//      모양을 고치면 humanShapes.js의 SHAPE_VERSION을 올려 예전 저장본을 버린다.
//   2. 없으면 웹 워커(humanWorker.js)에서 깎는다 — 메인 스레드가 멈추지 않는다.
//   3. 워커를 못 쓰는 환경이면 메인 스레드에서 깎는다(잠깐 멈추지만 모델은 나온다).
// 그동안 만들어진 캐릭터는 몸 없이(눈·총만) 서 있다가, 준비되는 순간 몸이 붙는다 — 보통 메뉴 화면에
// 있는 동안 끝난다. 지오메트리는 모든 캐릭터가 나눠 쓴다(팀 색은 재질에만 있다).

import * as THREE from "three";
import { SHAPE_VERSION, EYE_RADIUS, buildHumanParts } from "./humanShapes.js";

const DB_NAME = "duels-human-mesh";
const STORE = "parts";

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet(key) {
  try {
    const db = await idbOpen();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}
async function idbPut(key, value) {
  try {
    const db = await idbOpen();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      const st = tx.objectStore(STORE);
      st.clear(); // 예전 버전 저장본은 버린다 — 한 벌만 남긴다
      st.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // 저장 못 해도 이번 접속에는 지장 없다(다음에 다시 깎을 뿐).
  }
}

// 워커를 띄우고 { promise, cancel }을 돌려준다 — 저장본이 먼저 오면 워커를 끈다.
function startWorker(arms) {
  let worker = null;
  const promise = new Promise((resolve, reject) => {
    try {
      worker = new Worker(new URL("./humanWorker.js", import.meta.url), { type: "module" });
    } catch (err) {
      reject(err);
      return;
    }
    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data.ok) resolve(e.data);
      else reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(e.error ?? new Error(e.message ?? "worker error"));
    };
    worker.postMessage({ arms });
  });
  return { promise, cancel: () => worker && worker.terminate() };
}

function toGeometry(l) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(l.positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(l.normals, 3));
  if (l.colors) geo.setAttribute("color", new THREE.BufferAttribute(l.colors, 3));
  if (l.skinIndex) {
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(l.skinIndex, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(l.skinWeight, 4));
  }
  geo.setIndex(new THREE.BufferAttribute(l.indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

// 좌우 거울상 — 왼손을 오른손에서 만든다. x를 뒤집으면 감김도 뒤집히므로 인덱스 순서를 바꾼다.
function mirrorX(geo) {
  const g = geo.clone();
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; }
  const ix = g.index.array;
  for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; }
  g.computeBoundingSphere();
  return g;
}

function toParts(raw) {
  const parts = {};
  for (const [name, lods] of Object.entries(raw)) parts[name] = lods.map(toGeometry);
  parts.handR = parts.hand;
  parts.handL = parts.hand.map(mirrorX);
  delete parts.hand;
  return parts;
}

let _parts = null;
let _promise = null;
let _info = null;
// 준비된 지오메트리 — { shirt: [가까이, 중간, 멀리], ... }. 아직이면 null.
export function humanPartsNow() {
  return _parts;
}
// 깎은 시간·출처(진단용).
export function humanPartsInfo() {
  return _info;
}
export function whenHumanParts(arms) {
  if (_promise) return _promise;
  const key = `v${SHAPE_VERSION}:${JSON.stringify(arms)}`;
  _promise = (async () => {
    const t0 = performance.now();
    // 저장본 읽기와 워커를 **동시에** 시작한다 — 메인 스레드가 바쁘면 IndexedDB 응답이 수십 초씩 밀리는
    // 일이 있어서(헤드리스 브라우저에서 41초를 쟀다), 저장본만 기다리면 그동안 몸이 없다.
    const job = startWorker(arms);
    const fromWorker = job.promise.then((res) => ({ kind: "worker", res }), (err) => ({ kind: "fail", err }));
    const fromCache = idbGet(key).then((raw) => (raw ? { kind: "cache", raw } : fromWorker));
    let first = await Promise.race([fromCache, fromWorker]);
    if (first.kind === "fail") first = await fromCache; // 워커가 죽었으면 저장본이라도
    let raw;
    let source;
    if (first.kind === "cache") {
      job.cancel();
      raw = first.raw;
      source = "cache";
    } else if (first.kind === "worker") {
      raw = first.res.parts;
      source = `worker ${first.res.ms}ms`;
      _info = { times: first.res.times };
      idbPut(key, raw);
    } else {
      console.warn("사람 모델 워커를 쓸 수 없어 메인 스레드에서 만듭니다.", first.err);
      await new Promise((r) => setTimeout(r, 0));
      raw = buildHumanParts(arms);
      source = "main";
      idbPut(key, raw);
    }
    _parts = toParts(raw);
    _info = { ...(_info ?? {}), source, ms: Math.round(performance.now() - t0) };
    return _parts;
  })();
  return _promise;
}

// ── 눈알 ─────────────────────────────────────────────────────────────────
function makeIrisTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#ece7df";
  g.fillRect(0, 0, 128, 128);
  // 흰자 가장자리는 살짝 어둡게(눈꺼풀 그늘).
  const sh = g.createRadialGradient(64, 64, 40, 64, 64, 64);
  sh.addColorStop(0, "rgba(0,0,0,0)");
  sh.addColorStop(1, "rgba(90,60,50,0.35)");
  g.fillStyle = sh;
  g.fillRect(0, 0, 128, 128);
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 29);
  grd.addColorStop(0, "#2a1a0e");
  grd.addColorStop(0.45, "#5b3a1e");
  grd.addColorStop(0.85, "#3d2a18");
  grd.addColorStop(1, "#1a120b");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(64, 64, 29, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(160,110,60,0.35)"; // 홍채 결
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 11, 64 + Math.sin(a) * 11);
    g.lineTo(64 + Math.cos(a) * 27, 64 + Math.sin(a) * 27);
    g.stroke();
  }
  g.fillStyle = "#050403";
  g.beginPath();
  g.arc(64, 64, 10, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let _iris = null;
export function irisTexture() {
  if (!_iris) _iris = makeIrisTexture();
  return _iris;
}
let _eye = null;
// 정면(−Z)에 홍채가 오도록 UV를 정면 투영으로 다시 깐 구.
export function eyeGeometry() {
  if (_eye) return _eye;
  const geo = new THREE.SphereGeometry(EYE_RADIUS, 20, 14);
  const p = geo.attributes.position.array;
  const uv = geo.attributes.uv.array;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
    uv[j] = 0.5 + (p[i] / EYE_RADIUS) * 0.5 * 0.92;
    uv[j + 1] = 0.5 + (p[i + 1] / EYE_RADIUS) * 0.5 * 0.92;
    if (p[i + 2] > 0) { uv[j] = 0.03; uv[j + 1] = 0.5; } // 뒤쪽은 흰자
  }
  _eye = geo;
  return geo;
}
