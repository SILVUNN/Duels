// 픽셀 스나이퍼의 도트 그림 — 옆모습을 [칸, 줄, 너비, 높이, 색] 사각형들로 적었다. 칸 0이 개머리판 끝, 칸이
// 커질수록 총구 쪽, 줄 0이 맨 위다. 1인칭 모형(viewmodel.js)은 칸마다 큐브를 놓고, 3인칭 모형(humanWeapons.js)은
// 사각형 하나를 상자 하나로 찍는다 — 같은 그림이라 두 화면의 생김새가 어긋나지 않는다.
// 색 이름: D 어두움 · M 몸통 · L 밝음 · A 강조(분홍) · C 하늘 · S 쇠
export const PIXEL_SNIPER_ART = [
  [0, 0, 2, 7, "D"], // 어깨판
  [2, 1, 6, 4, "M"], [2, 1, 6, 1, "L"], [3, 5, 4, 1, "D"], [3, 0, 4, 1, "M"], // 개머리판 + 볼받침
  [8, 0, 22, 5, "M"], [8, 0, 22, 1, "L"], [8, 5, 22, 1, "D"], [10, 2, 14, 1, "A"], [24, 1, 4, 2, "S"], // 몸통
  [9, 6, 5, 2, "D"], [8, 8, 5, 2, "D"], [7, 10, 5, 2, "D"], [9, 6, 1, 2, "M"], // 손잡이(계단으로 기운다)
  [13, 8, 4, 1, "S"], [16, 6, 1, 3, "S"], [14, 6, 1, 2, "A"], // 방아쇠울 + 방아쇠
  [30, 1, 12, 4, "M"], [30, 1, 12, 1, "L"], [30, 5, 10, 1, "D"], // 앞총몸
  [32, 3, 1, 1, "C"], [35, 3, 1, 1, "C"], [38, 3, 1, 1, "C"], // 방열 구멍
  [42, 2, 16, 2, "S"], [42, 2, 16, 1, "C"], // 총열
  [58, 1, 4, 4, "D"], [60, 1, 1, 4, "A"], // 소염기
  [44, 4, 2, 2, "D"], [45, 6, 2, 2, "D"], [46, 8, 2, 2, "D"], // 양각대
];
export const PIXEL_SNIPER_MAG = [[0, 0, 6, 5, "D"], [0, 0, 6, 1, "M"], [0, 5, 6, 1, "A"]]; // 재장전 때 빠지는 탄창
// 픽셀 화염방사기 — 칸 0이 몸통 뒤 끝, 칸 39가 노즐 끝이다(칸 5가 뒤 손잡이, 칸 19가 앞 손잡이).
export const PIXEL_FLAME_ART = [
  [0, 4, 3, 3, "D"], // 뒤 마개
  [3, 3, 16, 5, "M"], [3, 3, 16, 1, "L"], [3, 7, 16, 1, "D"], [8, 5, 5, 1, "A"], // 몸통
  [5, 0, 12, 3, "R"], [5, 0, 12, 1, "O"], [4, 1, 1, 2, "S"], [17, 1, 1, 2, "S"], [10, 1, 2, 1, "Y"], // 위의 연료통
  [19, 4, 13, 3, "S"], [19, 4, 13, 1, "L"], // 분사관
  [21, 3, 9, 5, "G"], [21, 3, 9, 1, "S"], [22, 5, 1, 1, "D"], [25, 5, 1, 1, "D"], [28, 5, 1, 1, "D"], // 구멍 뚫린 덮개
  [32, 3, 3, 5, "D"], [35, 2, 2, 7, "O"], [37, 1, 2, 9, "R"], [37, 3, 2, 5, "D"], [39, 1, 1, 9, "O"], // 나팔 노즐
  [33, 8, 5, 1, "S"], [38, 8, 1, 1, "C"], // 점화관
  [5, 8, 4, 2, "D"], [4, 10, 4, 2, "D"], [3, 12, 4, 2, "D"], [5, 8, 1, 2, "M"], // 뒤 손잡이
  [9, 10, 4, 1, "S"], [12, 8, 1, 3, "S"], [10, 8, 1, 2, "A"], // 방아쇠울 + 방아쇠
  [18, 8, 3, 5, "D"], [18, 8, 1, 5, "M"], // 앞 손잡이
];
// 픽셀 핸드건 — 슬라이드·몸통·탄창을 나눠 적었다. 재장전 때 슬라이드와 탄창이 따로 움직인다. 칸 0이 뒤쪽이다.
export const PIXEL_HANDGUN_SLIDE = [
  [2, 0, 20, 4, "M"], [2, 0, 20, 1, "L"], [2, 3, 20, 1, "D"], // 슬라이드
  [3, 1, 1, 2, "D"], [5, 1, 1, 2, "D"], [7, 1, 1, 2, "D"], [12, 1, 4, 1, "D"], [21, 1, 1, 2, "A"], // 세레이션·배출구·앞 표식
];
export const PIXEL_HANDGUN_BODY = [
  [22, 0, 6, 4, "D"], [22, 0, 6, 1, "M"], [23, 1, 1, 1, "C"], [25, 1, 1, 1, "C"], [27, 0, 1, 4, "A"], // 네모난 총구 보정기
  [4, 4, 18, 3, "D"], [4, 4, 18, 1, "M"], // 프레임
  [9, 7, 6, 1, "S"], [14, 7, 1, 3, "S"], [9, 9, 6, 1, "S"], [10, 7, 1, 2, "A"], // 방아쇠울 + 방아쇠
  [3, 7, 6, 4, "D"], [2, 11, 6, 4, "D"], [1, 15, 6, 4, "D"], [3, 7, 1, 4, "M"], [2, 11, 1, 4, "M"], [1, 15, 1, 4, "M"], // 손잡이
];
export const PIXEL_HANDGUN_MAG = [[0, 0, 5, 16, "D"], [0, 0, 5, 1, "S"], [0, 13, 5, 3, "A"], [0, 15, 5, 1, "L"]]; // 손잡이 밑으로 길게 나온 분홍 탄창
// 픽셀 더블 핸드건(영웅) — 옛 게임기의 1P · 2P 패드 색을 입힌 도트 권총 한 쌍. team은 "red"(왼손, 1P) / "blue"(오른손, 2P)다.
// 틀(슬라이드 · 몸통 · 탄창)은 픽셀 핸드건과 같은 칸 배치이고(칸 0이 뒤, 줄 0이 위), 프레임에 십자 방향키와 A · B 버튼, 손잡이에
// 노란 숫자(1 또는 2)가 박혀 있다 — 같은 도트 계열의 픽셀 핸드건(파랑 · 분홍 한 자루)과 색 · 무늬로 갈린다.
export function pixelDualArt(team) {
  const [main, light, dark] = team === "red" ? ["R", "O", "E"] : ["M", "L", "D"];
  const digit = team === "red"
    ? [[4, 9, 1, 1, "Y"], [5, 8, 1, 5, "Y"], [4, 12, 3, 1, "Y"]] // 1
    : [[3, 8, 3, 1, "Y"], [5, 9, 1, 1, "Y"], [3, 10, 3, 1, "Y"], [3, 11, 1, 1, "Y"], [3, 12, 3, 1, "Y"]]; // 2
  return {
    slide: [
      [2, 0, 20, 4, main], [2, 0, 20, 1, light], [2, 3, 20, 1, dark],
      [3, 1, 1, 2, dark], [5, 1, 1, 2, dark], [7, 1, 1, 2, dark], [12, 1, 4, 1, "K"], [21, 1, 1, 2, "Y"],
    ],
    body: [
      [22, 0, 6, 4, "D"], [22, 0, 6, 1, "G"], [23, 1, 1, 1, "K"], [25, 1, 1, 1, "K"], [27, 0, 1, 4, "Y"], // 총구
      [4, 4, 18, 3, "W"], [4, 4, 18, 1, light], [4, 6, 18, 1, "G"], // 패드처럼 밝은 프레임
      [6, 4, 1, 3, "K"], [5, 5, 3, 1, "K"], // 십자 방향키
      [16, 5, 1, 1, "R"], [18, 5, 1, 1, "Y"], // A · B 버튼
      [9, 7, 6, 1, "S"], [14, 7, 1, 3, "S"], [9, 9, 6, 1, "S"], [10, 7, 1, 2, "Y"], // 방아쇠울 + 방아쇠
      [3, 7, 6, 4, main], [2, 11, 6, 4, main], [1, 15, 6, 4, main], [3, 7, 1, 4, light], [2, 11, 1, 4, light], [1, 15, 1, 4, light], // 손잡이
      ...digit,
    ],
    mag: [[0, 0, 5, 16, dark], [0, 0, 5, 1, "S"], [0, 13, 5, 3, main], [0, 15, 5, 1, light]],
  };
}
// 픽셀 C4 — 기본 C4의 점토 대신 도트 게임에 나올 법한 붉은 폭약 다발이다. 옆모습이고 맨 아래 줄이 바닥에 닿는다.
export const PIXEL_C4_ART = [
  [0, 4, 3, 6, "R"], [0, 4, 1, 6, "O"], [2, 4, 1, 6, "E"], [3, 4, 3, 6, "R"], [3, 4, 1, 6, "O"], [5, 4, 1, 6, "E"], [6, 4, 3, 6, "R"], [6, 4, 1, 6, "O"], [8, 4, 1, 6, "E"], [9, 4, 3, 6, "R"], [9, 4, 1, 6, "O"], [11, 4, 1, 6, "E"], [12, 4, 3, 6, "R"], [12, 4, 1, 6, "O"], [14, 4, 1, 6, "E"], // 폭약 다섯 개
  [0, 6, 15, 1, "D"], [0, 8, 15, 1, "D"], [7, 6, 1, 3, "S"], // 묶은 띠 + 버클
];
// 다발 위의 타이머 — 폭약보다 좁아서 따로 적는다.
export const PIXEL_C4_TOP = [
  [4, 1, 8, 3, "D"], [4, 1, 8, 1, "M"], [5, 2, 6, 1, "C"], [6, 2, 1, 1, "D"], [9, 2, 1, 1, "D"], // 디지털 타이머
  [2, 3, 2, 1, "A"], [12, 3, 2, 1, "Y"], // 전선
  [1, 0, 1, 4, "S"], [1, 0, 1, 1, "A"], // 안테나
];
// 픽셀 RPG — 칸 0이 배기 나팔 뒤 끝, 칸 33이 발사관 입구다. 줄 5가 중심선이다. 발사관과 로켓은 pixelLathe로
// 둥글게 깎이고, 손잡이·가늠쇠는 얇은 판(PIXEL_RPG_PARTS)이라 따로 적었다.
export const PIXEL_RPG_TUBE = [
  [0, 0, 2, 11, "M"], [0, 0, 2, 1, "L"], [0, 9, 2, 2, "D"], [0, 3, 1, 5, "D"], // 배기 나팔 — 뒤로 계단지며 벌어진다
  [2, 1, 2, 9, "M"], [2, 1, 2, 1, "L"], [2, 8, 2, 2, "D"],
  [4, 2, 30, 7, "M"], [4, 2, 30, 1, "L"], [4, 7, 30, 2, "D"], // 발사관
  [7, 2, 2, 7, "S"], [7, 2, 2, 1, "L"], [24, 2, 2, 7, "S"], [24, 2, 2, 1, "L"], // 방열판을 조이는 띠
  [12, 3, 1, 1, "C"], [15, 3, 1, 1, "C"], [18, 3, 1, 1, "C"], [21, 3, 1, 1, "C"], // 방열 구멍
  [9, 5, 15, 1, "A"], // 옆줄
  [31, 1, 3, 9, "D"], [31, 1, 1, 9, "A"], [31, 1, 3, 1, "M"], // 입구 고리
];
export const PIXEL_RPG_PARTS = [
  [13, 1, 2, 1, "S"], [30, 0, 1, 2, "S"], [30, 0, 1, 1, "Y"], // 가늠자·가늠쇠
  [7, 9, 10, 2, "D"], [7, 9, 10, 1, "M"], // 방아쇠 뭉치
  [9, 11, 4, 2, "D"], [8, 13, 4, 2, "D"], [7, 15, 4, 2, "D"], [9, 11, 1, 2, "M"], [8, 13, 1, 2, "M"], [7, 15, 1, 2, "M"], // 뒤 손잡이
  [13, 11, 4, 1, "S"], [16, 11, 1, 2, "S"], [13, 13, 4, 1, "S"], [14, 11, 1, 2, "A"], // 방아쇠울 + 방아쇠
  [25, 9, 3, 5, "D"], [25, 9, 1, 5, "M"], // 앞 손잡이
];
// 로켓 — 칸 0이 꼬리, 칸 23이 신관 끝, 줄 4가 중심선이다.
export const PIXEL_RPG_ROCKET = [
  [0, 3, 9, 3, "D"], [0, 3, 9, 1, "G"], // 꼬리 몸통
  [9, 2, 2, 5, "S"], [9, 2, 2, 1, "L"], [9, 5, 2, 2, "G"], // 목
  [11, 1, 1, 7, "R"], [12, 0, 2, 9, "Y"], [12, 7, 2, 2, "O"], // 어깨 + 노란 띠
  [14, 0, 3, 9, "R"], [14, 0, 3, 1, "O"], [14, 7, 3, 2, "E"], // 탄두
  [17, 1, 2, 7, "R"], [17, 1, 2, 1, "O"], [17, 6, 2, 2, "E"],
  [19, 2, 2, 5, "R"], [19, 2, 2, 1, "O"], [19, 5, 2, 2, "E"],
  [21, 3, 2, 3, "O"], [21, 3, 2, 1, "Y"], [23, 4, 1, 1, "S"], // 앞으로 계단지며 좁아진다
];
export const PIXEL_RPG_FINS = [[0, 1, 5, 7, "A"], [0, 1, 5, 1, "L"]]; // 꼬리날개 — 얇은 판 두 장을 십자로 끼운다
// 조준기 — 네모난 틀. 눈이 그 가운데로 본다(가운데 칸이 빈다).
export const PIXEL_RPG_SIGHT = [[0, 0, 11, 1, "L"], [0, 10, 11, 1, "D"], [0, 1, 1, 9, "M"], [10, 1, 1, 9, "M"], [5, 0, 1, 1, "A"]];

// 픽셀 스프링 — 손잡이와 밑판(칸 0이 뒤, 줄 4가 중심선, pixelLathe로 둥글게 깎는다)과 끝에 달린 별. 코일은 pixelHelix가 만든다.
export const PIXEL_SPRING_BASE = [
  [0, 2, 7, 5, "D"], [0, 2, 7, 1, "M"], [2, 2, 1, 5, "S"], [4, 2, 1, 5, "S"], // 손잡이
  [7, 0, 3, 9, "A"], [7, 0, 3, 1, "L"], [7, 7, 3, 2, "M"], // 밑판
];
export const PIXEL_SPRING_STAR = [
  [5, 0, 1, 2, "Y"], [4, 2, 3, 2, "Y"], [0, 4, 11, 1, "Y"], [1, 5, 9, 1, "Y"], [2, 6, 7, 1, "O"], [3, 7, 5, 1, "O"],
  [2, 8, 3, 1, "O"], [6, 8, 3, 1, "O"], [2, 9, 2, 1, "R"], [7, 9, 2, 1, "R"], [1, 10, 2, 1, "R"], [8, 10, 2, 1, "R"],
  [4, 4, 1, 2, "D"], [6, 4, 1, 2, "D"], // 눈
];
// 코일 — 나선을 격자에 맞춰 칸으로 끊는다. 반 바퀴마다 색이 바뀐다. x·y·z는 칸 단위 좌표다.
export function pixelHelix({ turns, radius, length }) {
  const seen = new Map();
  const steps = turns * 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const x = Math.round(Math.cos(a) * radius);
    const y = Math.round(Math.sin(a) * radius);
    const z = Math.round(t * length);
    seen.set(`${x},${y},${z}`, { x, y, z, key: Math.floor(t * turns * 2) % 2 ? "C" : "L" });
  }
  return [...seen.values()];
}

// ── 사신의 낫 ─────────────────────────────────────────────────────────────────
// 날의 윤곽(평면 좌표, 이차 베지어를 이은 것). 칼집 쪽이 0, 끝이 마지막 점이다. UV는 이 평면을 그대로 편 것이다.
export const SCYTHE_BACK = [[0, -0.03], [0.04, -0.05], [0.1, -0.14], [0.2, -0.3], [0.34, -0.42]];
export const SCYTHE_FRONT = [[0, 0.02], [0.2, 0.12], [0.42, -0.06], [0.5, -0.22], [0.34, -0.42]];
export const scytheUv = (x, y) => [(x + 0.02) / 0.54, (y + 0.46) / 0.6];

function bezierLine(points, steps) {
  const line = [];
  for (let i = 0; i + 2 < points.length; i += 2) {
    const [a, b, c] = [points[i], points[i + 1], points[i + 2]];
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      line.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]);
    }
  }
  return line;
}

// 룬 하나 — 여섯 점 사이를 몇 획으로 잇는다. 모양은 rand가 정한다.
function rune(g, x, y, size, turn, rand) {
  const dots = [[-0.5, -1], [0.5, -1], [-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]];
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.beginPath();
  g.moveTo(0, -size);
  g.lineTo(0, size);
  for (let i = 0; i < 3; i++) {
    const a = dots[Math.floor(rand() * 6)];
    const b = dots[Math.floor(rand() * 6)];
    g.moveTo(a[0] * size, a[1] * size);
    g.lineTo(b[0] * size, b[1] * size);
  }
  g.stroke();
  g.restore();
}

// 날의 그림 — base는 색, glow는 스스로 빛나는 부분(emissiveMap). 등(k 0)에서 날선(k 1)까지를 곡선으로 훑으며 그린다.
export function paintReaperBlade(base, glow, s) {
  let seed = 7741;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const front = bezierLine(SCYTHE_FRONT, 40);
  const back = bezierLine(SCYTHE_BACK, 40);
  const last = front.length - 1;
  const at = (i, k) => {
    const [u, v] = scytheUv(back[i][0] + (front[i][0] - back[i][0]) * k, back[i][1] + (front[i][1] - back[i][1]) * k);
    return [u * s, (1 - v) * s];
  };
  const line = (g, k, from = 0, to = last, wave = 0, phase = 0) => {
    g.beginPath();
    for (let i = from; i <= to; i++) {
      const [x, y] = at(i, k);
      const off = Math.sin(i * 0.62 + phase) * wave;
      if (i === from) g.moveTo(x + off, y - off);
      else g.lineTo(x + off, y - off);
    }
    g.stroke();
  };
  base.fillStyle = "#100c10";
  base.fillRect(0, 0, s, s);
  glow.fillStyle = "#000";
  glow.fillRect(0, 0, s, s);
  base.lineCap = glow.lineCap = "round";
  base.lineJoin = glow.lineJoin = "round";

  // 단조 강철의 물결무늬 — 밝고 어두운 결이 날을 따라 번갈아 흐른다.
  for (let l = 0; l < 64; l++) {
    base.strokeStyle = l % 2 ? `rgba(128,118,136,${0.1 + rand() * 0.16})` : "rgba(3,2,4,0.62)";
    base.lineWidth = s * (0.002 + rand() * 0.004);
    line(base, l / 63, 0, last, s * 0.0045, l * 1.3);
  }
  // 날선 쪽이 붉게 달아오른다.
  for (const [k, w, a] of [[0.97, 0.1, 0.12], [0.93, 0.06, 0.2], [0.97, 0.03, 0.35]]) {
    base.strokeStyle = `rgba(150,12,24,${a})`;
    base.lineWidth = s * w;
    line(base, k);
  }
  // 혈조 — 날을 따라 파인 홈. 금줄 사이에 룬이 줄지어 있다.
  base.strokeStyle = "rgba(0,0,0,0.75)";
  base.lineWidth = s * 0.042;
  line(base, 0.34, 3, last - 9);
  base.strokeStyle = "#d9a441";
  base.lineWidth = s * 0.0034;
  line(base, 0.255, 3, last - 9);
  line(base, 0.425, 3, last - 9);
  const runeSeed = seed;
  for (const [g, color, width] of [[base, "#8c1420", 0.0042], [glow, "#ff3440", 0.0042]]) {
    seed = runeSeed;
    g.strokeStyle = color;
    g.lineWidth = s * width;
    for (let i = 6; i < last - 11; i += 3) {
      const [x, y] = at(i, 0.34);
      const [nx, ny] = at(i + 1, 0.34);
      rune(g, x, y, s * 0.0105, Math.atan2(ny - y, nx - x) + Math.PI / 2, rand);
    }
  }
  // 등을 따라가는 금 상감과 밑동의 덩굴무늬.
  base.strokeStyle = "#e6b552";
  base.lineWidth = s * 0.0052;
  line(base, 0.06, 0, last - 6);
  base.lineWidth = s * 0.0032;
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(4 + i * 3, 0.14 + (i % 2) * 0.08);
    base.beginPath();
    for (let t = 0; t <= 26; t++) {
      const a = t * 0.42 + i * 1.7;
      const r = s * 0.0028 * (1 + t * 0.34);
      if (t) base.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else base.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    base.stroke();
  }
  // 날선에서 안으로 번지는 균열 — 갈라진 틈으로 불빛이 샌다.
  const crack = (i, k, depth, width) => {
    const pts = [at(i, k)];
    for (let n = 0; n < depth; n++) {
      i = Math.max(1, Math.min(last - 1, i + Math.round((rand() - 0.5) * 4)));
      k -= 0.05 + rand() * 0.05;
      pts.push(at(i, Math.max(0.46, k)));
      if (rand() < 0.3 && depth > 3) crack(i, k, 3, width * 0.6);
    }
    for (const [w, color] of [[width * 3.4, "rgba(255,30,40,0.2)"], [width, "rgba(255,70,60,0.95)"]]) {
      glow.strokeStyle = color;
      glow.lineWidth = s * w;
      glow.beginPath();
      pts.forEach(([x, y], n) => (n ? glow.lineTo(x, y) : glow.moveTo(x, y)));
      glow.stroke();
    }
  };
  for (let n = 0; n < 11; n++) crack(5 + Math.floor(rand() * (last - 12)), 0.97, 5, 0.0032);
  // 날선 — 넓게 번지는 불빛에서 흰빛의 심지까지 겹쳐 그린다.
  for (const [w, color] of [
    [0.09, "rgba(255,20,30,0.09)"], [0.05, "rgba(255,30,36,0.16)"], [0.026, "rgba(255,52,44,0.42)"],
    [0.012, "rgba(255,120,80,0.9)"], [0.005, "rgba(255,236,214,1)"],
  ]) {
    glow.strokeStyle = color;
    glow.lineWidth = s * w;
    line(glow, 0.985);
  }
}

// 해골 뒤에서 도는 룬 고리 — 흰색으로 그리고 재질 색을 입힌다.
export function paintRuneRing(g, s) {
  let seed = 3119;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = s / 2;
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  for (const [r, w] of [[0.975, 0.012], [0.93, 0.004], [0.66, 0.004], [0.62, 0.01]]) {
    g.lineWidth = s * w;
    g.beginPath();
    g.arc(c, c, c * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = s * 0.008;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    rune(g, c + Math.cos(a) * c * 0.795, c + Math.sin(a) * c * 0.795, s * 0.03, a + Math.PI / 2, rand);
  }
}

// 휘두를 때의 호 — 앞머리(각도 0)가 희게 달고 꼬리(2.6라디안)로 갈수록 붉게 사라진다. 결이 호를 따라 흐른다.
const BLOOD_RAMP = [[0, 90, 0, 14, 0], [0.42, 170, 8, 26, 0.5], [0.78, 255, 50, 44, 0.92], [0.93, 255, 232, 206, 1], [1, 255, 232, 206, 0]];
export const NEON_RAMP = [[0, 90, 0, 120, 0], [0.42, 200, 30, 200, 0.42], [0.78, 40, 220, 255, 0.92], [0.93, 225, 255, 255, 1], [1, 225, 255, 255, 0]];
export function paintSlash(g, s, ramp = BLOOD_RAMP) {
  const img = g.createImageData(s, s);
  const c = s / 2;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (x - c) / c;
      const dy = (c - y) / c;
      const r = Math.hypot(dx, dy);
      if (r < 0.54 || r >= 1) continue;
      let a = Math.atan2(dy, dx);
      if (a < 0) a += Math.PI * 2;
      if (a > 2.6) continue;
      const t = (r - 0.54) / 0.46;
      let n = 0;
      while (n < ramp.length - 2 && t > ramp[n + 1][0]) n++;
      const [t0, r0, g0, b0, a0] = ramp[n];
      const [t1, r1, g1, b1, a1] = ramp[n + 1];
      const k = (t - t0) / (t1 - t0);
      const fade = Math.pow(1 - a / 2.6, 1.6) * Math.min(1, a * 12 + 0.2);
      const streak = 0.78 + 0.22 * Math.sin(r * 74 + Math.sin(a * 3) * 3) * Math.sin(r * 29 + a * 2);
      const i = (y * s + x) * 4;
      img.data[i] = r0 + (r1 - r0) * k;
      img.data[i + 1] = g0 + (g1 - g0) * k;
      img.data[i + 2] = b0 + (b1 - b0) * k;
      img.data[i + 3] = 255 * (a0 + (a1 - a0) * k) * fade * streak;
    }
  }
  g.putImageData(img, 0, 0);
}

// 사이버 낫의 빛 날 — 등 쪽은 자홍, 날선으로 갈수록 청록에서 흰빛으로 번진다. 회로와 주사선을 얹는다. 가산 혼합으로 그린다.
export function paintCyberBlade(g, s) {
  const front = bezierLine(SCYTHE_FRONT, 40);
  const back = bezierLine(SCYTHE_BACK, 40);
  const last = front.length - 1;
  const at = (i, k) => {
    const [u, v] = scytheUv(back[i][0] + (front[i][0] - back[i][0]) * k, back[i][1] + (front[i][1] - back[i][1]) * k);
    return [u * s, (1 - v) * s];
  };
  g.fillStyle = "#000";
  g.fillRect(0, 0, s, s);
  g.lineCap = "round";
  g.lineJoin = "round";
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  for (let l = 0; l <= 90; l++) {
    const k = l / 90;
    const [r, gr, b] = k < 0.6 ? mix([92, 8, 130], [0, 92, 190], k / 0.6) : k < 0.9 ? mix([0, 92, 190], [20, 190, 240], (k - 0.6) / 0.3) : mix([20, 190, 240], [210, 255, 255], (k - 0.9) / 0.1);
    g.strokeStyle = `rgb(${r},${gr},${b})`;
    g.lineWidth = s * 0.014;
    g.beginPath();
    for (let i = 0; i <= last; i++) {
      const [x, y] = at(i, k);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  // 회로 — 날을 따라 달리다 꺾이는 선과 끝의 작은 네모.
  let seed = 1907;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const k of [0.2, 0.34, 0.5, 0.66, 0.78]) {
    let i = 2 + Math.floor(rand() * 5);
    while (i < last - 4) {
      const len = 5 + Math.floor(rand() * 11);
      const end = Math.min(last - 3, i + len);
      const lift = rand() < 0.5 ? 0.05 : -0.05;
      g.strokeStyle = "rgba(200,245,255,0.8)";
      g.lineWidth = s * 0.0024;
      g.beginPath();
      for (let n = i; n <= end; n++) {
        const [x, y] = at(n, k);
        if (n === i) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      const [jx, jy] = at(end, k + lift);
      g.lineTo(jx, jy);
      g.stroke();
      g.fillStyle = "#fff";
      g.fillRect(jx - s * 0.0045, jy - s * 0.0045, s * 0.009, s * 0.009);
      i = end + 3 + Math.floor(rand() * 5);
    }
  }
  g.fillStyle = "rgba(0,0,0,0.3)";
  for (let y = 0; y < s; y += 10) g.fillRect(0, y, s, 4); // 주사선
}

// 사이버 미니건의 홀로그램 판 — 테두리, 막대 눈금, 작은 표. 가산 혼합으로 띄운다.
export function paintCyberHud(g, w, h) {
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineWidth = 3;
  const corner = 22;
  g.beginPath();
  g.moveTo(corner, 4);
  g.lineTo(w - 4, 4);
  g.lineTo(w - 4, h - corner);
  g.lineTo(w - corner, h - 4);
  g.lineTo(4, h - 4);
  g.lineTo(4, corner);
  g.closePath();
  g.stroke();
  let seed = 2281;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 18; i++) { // 막대 눈금
    const bar = 10 + rand() * (h * 0.46);
    g.globalAlpha = 0.5 + rand() * 0.5;
    g.fillRect(16 + i * ((w * 0.56) / 18), h - 16 - bar, (w * 0.56) / 26, bar);
  }
  g.globalAlpha = 0.85;
  for (let i = 0; i < 6; i++) g.fillRect(w * 0.68, 18 + i * (h * 0.13), (0.1 + rand() * 0.16) * w, h * 0.05); // 표
  g.globalAlpha = 1;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(w * 0.84, h * 0.72, h * 0.14, 0.4, 5.2);
  g.stroke();
}

// 찢어진 천 — 위는 검고 끝으로 갈수록 핏빛이다. 아래 가장자리와 군데군데를 지워 너덜너덜하게 만든다.
export function paintTatter(g, w, h, start) {
  let seed = start;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0c0709");
  grad.addColorStop(0.55, "#1d060b");
  grad.addColorStop(1, "#8a0f1c");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { // 천의 주름
    g.strokeStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.35)";
    g.lineWidth = w * 0.05;
    g.beginPath();
    const x = rand() * w;
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + (rand() - 0.5) * w * 0.4, h * 0.5, x + (rand() - 0.5) * w * 0.5, h);
    g.stroke();
  }
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  g.beginPath(); // 아래 가장자리 — 들쭉날쭉한 이빨
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += w / 9) g.lineTo(x, h - (0.04 + rand() * rand() * 0.3) * h);
  g.lineTo(w, h);
  g.closePath();
  g.fill();
  for (let i = 0; i < 16; i++) { // 옆 가장자리의 뜯긴 자리와 구멍
    const y = (0.25 + rand() * 0.72) * h;
    const r = (0.04 + rand() * 0.1) * w;
    const side = rand() < 0.5 ? 0 : w;
    g.beginPath();
    g.moveTo(side, y - r * 2);
    g.lineTo(side + (side ? -1 : 1) * r * 2.4, y);
    g.lineTo(side, y + r * 2);
    g.closePath();
    g.fill();
    if (i % 4 === 0) {
      g.beginPath();
      g.ellipse(w * (0.3 + rand() * 0.4), (0.45 + rand() * 0.45) * h, r, r * 2.2, rand(), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalCompositeOperation = "source-over";
}

// 픽셀 활 — 옆모습을 줄마다 찍는다. 줄 0이 손잡이 가운데, 위가 음수다. 칸이 커질수록 앞(활대 끝이 뒤로 휘며 앞으로 나온다).
export function pixelBowArt(size) {
  const bend = [[0, 0], [0.16, 0.02], [0.3, 0.06], [0.4, 0.12]]; // 손잡이에서 잰 높이 → 앞으로 나온 거리
  const forward = (h) => {
    let i = 0;
    while (i < bend.length - 2 && h > bend[i + 1][0]) i++;
    const [h0, z0] = bend[i];
    const [h1, z1] = bend[i + 1];
    return z0 + ((z1 - z0) * (h - h0)) / (h1 - h0);
  };
  const rows = Math.round(0.4 / size);
  const rects = [];
  for (let r = -rows; r <= rows; r++) {
    const c = Math.round(forward(Math.abs(r) * size) / size);
    const end = rows - Math.abs(r);
    if (end < 2) rects.push([c, r, 2, 1, "Y"]); // 시위를 거는 끝
    else if (end % 11 === 5) rects.push([c - 1, r, 3, 1, "A"]); // 띠
    else rects.push([c - 1, r, 1, 1, "L"], [c, r, 1, 1, "M"]);
  }
  rects.push([-2, -4, 3, 9, "D"], [-2, -4, 1, 9, "M"], [-2, -4, 3, 1, "Y"], [-2, 4, 3, 1, "Y"], [-1, -2, 2, 1, "A"], [-1, 2, 2, 1, "A"]); // 손잡이
  return rects;
}
// 화살 — 칸 0이 오늬, 칸이 커질수록 촉 쪽이다. 줄 2가 중심선이다.
export const PIXEL_BOW_ARROW = [
  [0, 2, 46, 1, "S"], [46, 0, 1, 5, "L"], [47, 1, 2, 3, "C"], [49, 2, 2, 1, "C"], // 대 + 촉
  [0, 0, 2, 5, "A"], [2, 1, 2, 3, "A"], [4, 2, 2, 1, "O"], // 깃
];

// 픽셀 낫 — 자루(칸 0이 손잡이 끝, 칸 47이 소켓, 네 줄을 pixelLathe로 둥글게 깎는다)와 낫날.
export const PIXEL_SCYTHE_SHAFT = [
  [0, 0, 48, 4, "D"], [0, 0, 48, 1, "M"],
  [0, 0, 2, 4, "Y"], [2, 0, 7, 4, "E"], [2, 0, 7, 1, "R"], [9, 0, 2, 4, "S"], // 끝 장식 + 손잡이
  [24, 0, 2, 4, "S"], [41, 0, 7, 4, "S"], [41, 0, 7, 1, "L"], [44, 0, 2, 4, "A"], // 띠 + 소켓
];
// 낫날은 윤곽을 자루에 붙는 각도로 돌린 뒤 격자에 찍는다 — 돌린 판이 아니라 화면과 나란한 진짜 도트가 된다.
export function pixelScytheBlade(size) {
  const cos = Math.cos(-0.3);
  const sin = Math.sin(-0.3);
  const turn = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
  const front = bezierLine(SCYTHE_FRONT, 30).map(turn);
  const back = bezierLine(SCYTHE_BACK, 30).map(turn);
  const outline = [...front, ...[...back].reverse()];
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [xi, yi] = outline[i];
      const [xj, yj] = outline[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const gap = (line, x, y) => Math.min(...line.map(([px, py]) => Math.hypot(px - x, py - y)));
  const rects = [];
  for (let c = 0; c * size < 0.56; c++) {
    for (let r = -12; r * size < 0.56; r++) {
      const x = c * size;
      const y = -r * size;
      if (!inside(x, y)) continue;
      const edge = gap(front, x, y) / size;
      const spine = gap(back, x, y) / size;
      const inlay = Math.abs(edge - 8) < 0.62 || Math.abs(edge - 13) < 0.5; // 날선과 나란한 줄무늬
      const key = edge < 1.3 ? "C" : edge < 2.8 ? "L" : spine < 1.6 ? "D" : inlay ? "A" : "M";
      rects.push([c, r, 1, 1, key]);
    }
  }
  return rects;
}

// [칸, 줄, 너비, 높이, 색] 사각형들을 칸 하나씩으로 푼다 — 나중 사각형이 덮는다.
export function pixelCells(rects) {
  const seen = new Map();
  for (const [col, row, w, h, key] of rects) {
    for (let c = col; c < col + w; c++) {
      for (let r = row; r < row + h; r++) seen.set(`${c},${r}`, { c, r, key });
    }
  }
  return [...seen.values()];
}
// 옆모습 그림을 회전체처럼 쓴다 — 칸마다 위아래 끝을 지름으로 보고, 줄마다 그 원의 폭(span, 칸 수)을 매긴다.
export function pixelLathe(rects) {
  const cells = pixelCells(rects);
  const columns = new Map();
  for (const { c, r } of cells) {
    const col = columns.get(c) ?? { min: r, max: r };
    col.min = Math.min(col.min, r);
    col.max = Math.max(col.max, r);
    columns.set(c, col);
  }
  for (const cell of cells) {
    const { min, max } = columns.get(cell.c);
    const radius = (max - min + 1) / 2;
    const off = cell.r - (min + max) / 2;
    cell.span = Math.max(1, Math.round(2 * Math.sqrt(radius * radius - off * off)));
  }
  return cells;
}

// 픽셀 런처 — 칸 0이 뒤쪽이다. 약실·포신은 줄 4가 중심선이고 pixelLathe로 둥글게 깎이며, 몸통은 얇은 판이다.
export const PIXEL_LAUNCHER_TUBE = [
  [0, 0, 9, 9, "D"], [0, 0, 1, 9, "M"], [8, 0, 1, 9, "M"], [0, 0, 9, 1, "S"], // 회전 약실 — 앞뒤 판
  [1, 1, 7, 2, "G"], [1, 4, 7, 2, "G"], [1, 7, 7, 1, "G"], // 약실 속 폭탄 — 몸통
  [3, 1, 1, 2, "Y"], [3, 4, 1, 2, "Y"], [3, 7, 1, 1, "Y"], [6, 1, 1, 2, "R"], [6, 4, 1, 2, "R"], [6, 7, 1, 1, "R"], // 띠와 앞머리
  [9, 2, 25, 5, "M"], [9, 2, 25, 1, "L"], [9, 5, 25, 2, "D"], // 포신
  [15, 2, 2, 5, "S"], [15, 2, 2, 1, "L"], // 띠
  [18, 4, 9, 1, "A"], // 옆줄
  [31, 1, 3, 7, "D"], [31, 1, 1, 7, "A"], // 포구
];
export const PIXEL_LAUNCHER_GRIP = [[0, 0, 5, 9, "D"], [0, 0, 1, 9, "M"], [0, 0, 5, 1, "S"]]; // 앞 손잡이
export const PIXEL_LAUNCHER_BODY = [
  [0, 0, 4, 12, "D"], [0, 0, 1, 12, "M"], // 어깨판
  [4, 3, 14, 5, "M"], [4, 3, 14, 1, "L"], [4, 7, 14, 1, "D"], // 개머리판
  [18, 0, 19, 8, "D"], [18, 0, 19, 2, "M"], [18, 0, 19, 1, "L"], // 몸통
  [20, 8, 5, 10, "D"], [20, 8, 1, 10, "M"], // 손잡이
  [25, 8, 8, 1, "S"], [32, 8, 1, 4, "S"], [25, 11, 8, 1, "S"], [28, 8, 1, 3, "A"], // 방아쇠울 + 방아쇠
];

export const PIXEL_COLORS = {
  D: 0x1b2138, M: 0x34477c, L: 0x6f8fd8, A: 0xff4fa3, C: 0x8fe6ff, S: 0xb4bdd0,
  R: 0xd8342a, O: 0xff8a1f, Y: 0xffd23c, G: 0x7a8496, E: 0x96201a,
  // 코인 런처(레전드)의 오락실 색 — 검은 기판, 보랏빛 칠, 금테.
  K: 0x100c1c, P: 0x2a1a5e, V: 0x6a3df0, T: 0xffc83c, H: 0xfff0a8, W: 0xf4f6ff,
  // 픽셀 수류탄(초희귀)의 국방색 — 어두운 칸과 볼록한 띠.
  N: 0x3c6b2c, B: 0x6fa046,
};

// 코인 런처(레전드) — 오락실 기계가 그대로 대포가 됐다. 조준선이 같아야 하므로 포신 높이는 픽셀 런처와 맞추고, 줄 4가
// 중심선이다. 칸 0이 뒤쪽이다.
export const ARCADE_TUBE = [
  [0, 0, 9, 9, "K"], [0, 0, 1, 9, "T"], [8, 0, 1, 9, "T"], [0, 0, 9, 1, "H"], // 장전 드럼
  [2, 3, 5, 3, "P"], [3, 4, 3, 1, "V"],
  [9, 1, 25, 7, "P"], [9, 1, 25, 1, "V"], [9, 6, 25, 2, "K"], // 포신
  [14, 1, 2, 7, "T"], [14, 1, 2, 1, "H"], [22, 1, 2, 7, "T"], [22, 1, 2, 1, "H"], [30, 1, 2, 7, "T"], [30, 1, 2, 1, "H"], // 금 띠
  [34, 0, 5, 9, "K"], [34, 0, 1, 9, "T"], [38, 0, 1, 9, "T"], [34, 0, 5, 1, "H"], // 포구
];
export const ARCADE_GRIP = [[0, 0, 5, 9, "K"], [0, 0, 1, 9, "T"], [0, 0, 5, 1, "V"]]; // 앞 손잡이
export const ARCADE_BODY = [
  [0, 0, 4, 12, "K"], [0, 0, 1, 12, "T"], // 어깨판
  [4, 3, 14, 5, "P"], [4, 3, 14, 1, "V"], [4, 7, 14, 1, "K"], [8, 5, 7, 1, "T"], // 개머리판
  [18, 0, 19, 8, "K"], [18, 0, 19, 2, "P"], [18, 0, 19, 1, "V"], [18, 7, 19, 1, "T"], // 몸통
  [20, 8, 5, 10, "K"], [20, 8, 1, 10, "P"], // 손잡이
  [25, 8, 8, 1, "T"], [32, 8, 1, 4, "T"], [25, 11, 8, 1, "T"], [28, 8, 1, 3, "A"], // 방아쇠울 + 방아쇠
];
// 픽셀 페인트볼 건(신성) — 치수는 페인트볼 건과 같다. 칸 0이 뒤쪽이고, 총열은 줄 2가 중심선이다.
export const PIXEL_PAINT_BODY = [
  [0, 0, 24, 2, "L"], [0, 2, 24, 5, "M"], [0, 7, 24, 1, "D"], [23, 0, 1, 8, "D"],
  [2, 3, 20, 2, "D"], // 탄 눈금이 얹히는 홈
  [6, 6, 12, 1, "A"],
];
export const PIXEL_PAINT_BARREL = [
  [0, 0, 25, 5, "S"], [0, 0, 25, 1, "W"], [0, 4, 25, 1, "G"], [5, 0, 2, 5, "D"], [12, 0, 2, 5, "D"], [19, 0, 2, 5, "D"],
];
export const PIXEL_PAINT_GRIP = [
  [3, 0, 6, 2, "D"], [2, 2, 6, 3, "D"], [1, 5, 6, 3, "D"], [0, 8, 6, 3, "D"],
  [3, 2, 1, 3, "M"], [2, 5, 1, 3, "M"], [1, 8, 1, 3, "M"],
  [10, 5, 7, 1, "S"], [16, 0, 1, 5, "S"], [12, 1, 1, 3, "A"], // 방아쇠울 + 방아쇠
];
export const PIXEL_PAINT_TANK = [
  [0, 0, 18, 7, "Y"], [0, 0, 18, 1, "W"], [0, 5, 18, 2, "O"], [15, 1, 3, 5, "S"], [0, 1, 1, 5, "O"], [5, 0, 2, 7, "D"],
];

// 무지개 8칸 — 옛날 게임의 색 돌리기처럼 부드럽게 섞지 않고 칸으로 넘어간다.
export const ARCADE_HUES = [0xff3b4e, 0xff8a1f, 0xffd23c, 0x45e36a, 0x2fd6ff, 0x4c7dff, 0xb45cff, 0xff4fa3];

// 도트 폭탄 — 칸으로 쌓은 공 + 금띠 + 금 심지. { x, y, z, key } 목록이고 밑에서 위로 정렬돼 있어, 앞에서부터 그리는 수를
// 늘리면 아래부터 쌓아 올리는 모습이 된다. 1인칭 포구의 폭탄과 날아가는 폭탄이 같은 그림을 쓴다.
export function arcadeBombCells() {
  const cells = [];
  for (let y = -3; y <= 3; y++) {
    for (let z = -3; z <= 3; z++) {
      for (let x = -3; x <= 3; x++) {
        if (x * x + y * y + z * z > 12.5) continue;
        const shine = x < 0 && y > 0 && z > 0 && x * x + (y - 1.6) ** 2 + (z - 1) ** 2 < 2.2;
        cells.push({ x, y, z, key: y === 0 ? "T" : shine ? "W" : "K" });
      }
    }
  }
  cells.push({ x: 0, y: 4, z: 0, key: "H" }, { x: 0, y: 5, z: 0, key: "T" }, { x: 1, y: 5, z: 0, key: "T" });
  return cells;
}

// 화면용 3×5 글꼴 — 칸을 직접 찍는다(작은 캔버스에 fillText를 쓰면 번져서 도트로 안 보인다).
const GLYPHS = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  G: "011100101101011", H: "101101111101101", I: "111010010010111", L: "100100100100111", M: "101111111101101",
  N: "110101101101101", O: "111101101101111", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", Y: "101101010010010", F: "111100110100100", K: "101101110101101", P: "110101110100100",
  V: "101101101101010", W: "101101111111101", X: "101101010101101", "+": "000010111010000", "%": "101001010100101", ".": "000000000000010",
  0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110", 4: "101101111001001",
  5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110",
  "!": "010010010000010", x: "000101010101000",
};
export function pixelText(g, text, x, y, scale, color) {
  g.fillStyle = color;
  let at = x;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (glyph) {
      for (let i = 0; i < 15; i++) {
        if (glyph[i] === "1") g.fillRect(at + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
      }
    }
    at += 4 * scale;
  }
}
export const pixelTextWidth = (text, scale) => text.length * 4 * scale - scale;
const SCREEN_BOMB = [
  "..........s.", ".........s.s", "........f...", "......ff....", "...KKKKK....", "..KKKKKKK...", ".KWWKKKKKK..",
  ".KWKKKKKKK..", ".KKKKKKKKK..", ".TTTTTTTTT..", ".KKKKKKKKK..", "..KKKKKKK...", "...KKKKK....",
];
const css = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
// 메디킷 "컴퓨터" 스킨의 화면 — 옛날 운영체제의 바탕화면과 창. mode: boot · idle · heal · install · done. 128×96 칸으로 그린다.
export function drawComputerScreen(g, w, h, { mode, frame = 0, progress = 0, text = "" }) {
  if (mode === "boot") {
    g.fillStyle = "#04060c";
    g.fillRect(0, 0, w, h);
    pixelText(g, "DUELS OS", 32, 26, 2, "#7dffb0");
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i / 16 < progress ? "#7dffb0" : "#1b2a2c";
      g.fillRect(24 + i * 5, 58, 4, 8);
    }
    return;
  }
  g.fillStyle = "#0e8080";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#c0c0c0"; // 작업 표시줄
  g.fillRect(0, h - 11, w, 11);
  g.fillStyle = "#ffffff";
  g.fillRect(0, h - 11, w, 1);
  pixelText(g, "START", 3, h - 8, 1, "#101010");
  const win = (title) => {
    g.fillStyle = "#c0c0c0";
    g.fillRect(8, 6, w - 16, h - 22);
    g.fillStyle = "#ffffff";
    g.fillRect(8, 6, w - 16, 1);
    g.fillRect(8, 6, 1, h - 22);
    g.fillStyle = "#000080";
    g.fillRect(10, 8, w - 20, 9);
    pixelText(g, title, 13, 10, 1, "#ffffff");
  };
  const center = (s, y, scale, color) => pixelText(g, s, Math.round((w - pixelTextWidth(s, scale)) / 2), y, scale, color);
  if (mode === "idle") {
    win("VITALS");
    g.fillStyle = "#04140c";
    g.fillRect(12, 20, w - 24, h - 40);
    g.fillStyle = "#3dff8a"; // 심전도 — 옆으로 흐른다
    for (let x = 0; x < w - 24; x++) {
      const k = (x + frame * 2) % 40;
      const y = k === 16 ? -3 : k === 18 ? -14 : k === 19 ? -18 : k === 20 ? 8 : k === 22 ? 2 : 0;
      g.fillRect(12 + x, 46 + y, 1, Math.max(1, Math.abs(y) / 2));
    }
  } else if (mode === "heal" || mode === "done") {
    win(mode === "heal" ? "HEAL.EXE" : "SETUP");
    center(text, 28, 4, "#008040");
    center("HP RESTORED", 58, 1, "#101010");
  } else {
    win("SETUP");
    center("INSTALLING", 22, 1, "#101010");
    center("BANDAGE.EXE", 30, 1, "#101010");
    g.fillStyle = "#808080";
    g.fillRect(16, 42, w - 32, 12);
    const cells = Math.floor(progress * 16);
    g.fillStyle = "#000080";
    for (let i = 0; i < cells; i++) g.fillRect(18 + i * 6, 44, 5, 8);
    center(`${Math.floor(progress * 100)}%`, 60, 2, "#101010");
  }
}

// 런처 옆면의 작은 화면. mode: boot · idle · fire · load · ready · coin. frame은 8칸/초로 오르는 번호다.
export function drawArcadeScreen(g, w, h, { mode, ammo = 0, frame = 0, progress = 0, slots = 5 }) {
  g.fillStyle = mode === "fire" ? css(ARCADE_HUES[frame % 8]) : "#07061a";
  g.fillRect(0, 0, w, h);
  const center = (text, y, scale, color) => pixelText(g, text, Math.round((w - pixelTextWidth(text, scale)) / 2), y, scale, color);
  if (mode === "boot") {
    center("DUELS", 12, 2, css(ARCADE_HUES[frame % 8]));
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i / 12 < progress ? css(ARCADE_HUES[i % 8]) : "#1d1a3a";
      g.fillRect(8 + i * 4, 32, 3, 5);
    }
  } else if (mode === "fire") {
    center("BOOM!", 15, 2, "#07061a");
    center("BOOM!", 14, 2, "#ffffff");
  } else if (mode === "load") {
    center("LOAD", 5, 2, "#ffd23c");
    const done = Math.floor(progress * slots + 0.001);
    const left = Math.round((w - (slots * 10 - 3)) / 2); // 들어오는 발 수만큼만 칸을 그린다
    for (let i = 0; i < slots; i++) {
      g.fillStyle = i < done ? css(ARCADE_HUES[(i * 2 + frame) % 8]) : "#1d1a3a";
      g.fillRect(left + i * 10, 26, 7, 12);
    }
  } else if (mode === "ready") {
    if (frame % 2 === 0) center("READY!", 18, 2, "#45e36a");
  } else if (mode === "coin") {
    if (frame % 4 < 2) center("INSERT", 12, 1, "#ff3b4e");
    if (frame % 4 < 2) center("COIN", 22, 2, "#ffd23c");
  } else {
    const spark = frame % 2;
    SCREEN_BOMB.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        if (ch === "s" && (c + r + spark) % 2) continue;
        g.fillStyle = ch === "s" ? "#ffd23c" : ch === "f" ? "#c8a24a" : ch === "W" ? "#ffffff" : ch === "T" ? "#ffc83c" : "#2a2a44";
        g.fillRect(4 + c * 2, 8 + r * 2, 2, 2);
      }
    });
    pixelText(g, "x", 30, 22, 1, "#8fe6ff");
    pixelText(g, String(Math.max(0, ammo)).padStart(2, "0"), 35, 15, 3, "#ffffff");
    for (let i = 0; i < 16; i++) {
      g.fillStyle = css(ARCADE_HUES[(i + frame) % 8]);
      g.fillRect(i * 4, 44, 3, 3);
    }
  }
  g.fillStyle = "rgba(0,0,0,0.26)"; // 주사선
  for (let y = 1; y < h; y += 2) g.fillRect(0, y, w, 1);
}

// 공허 런처의 강착원반 — 가운데는 비고, 바깥으로 소용돌이치는 빛의 팔이 뻗는다. 1인칭 모형과 날아가는 탄이
// 같은 그림을 쓴다. 가산 혼합으로 그리므로 배경은 투명하게 둔다.
export function drawVoidDisk(g, s) {
  const c = s / 2;
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = g.createRadialGradient(c, c, c * 0.42, c, c, c);
  base.addColorStop(0, "rgba(255,240,255,0.95)");
  base.addColorStop(0.16, "rgba(206,132,255,0.85)");
  base.addColorStop(0.5, "rgba(112,48,230,0.45)");
  base.addColorStop(1, "rgba(60,16,140,0)");
  g.fillStyle = base;
  g.beginPath();
  g.arc(c, c, c, 0, Math.PI * 2);
  g.arc(c, c, c * 0.42, 0, Math.PI * 2, true);
  g.fill();
  g.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const a0 = rand() * Math.PI * 2;
    const r0 = c * (0.44 + rand() * 0.3);
    const sweep = 0.7 + rand() * 1.3;
    g.strokeStyle = `rgba(${rand() < 0.3 ? "255,235,255" : "190,120,255"},${0.18 + rand() * 0.4})`;
    g.lineWidth = s * (0.004 + rand() * 0.012);
    g.beginPath();
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const a = a0 + t * sweep;
      const r = r0 + t * c * 0.24;
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
}

// 픽셀 수류탄(초희귀) — 둥근 파인애플 몸통을 옆으로 눕혀 그렸다(pixelLathe로 깎은 뒤 세운다). 칸 0이 바닥, 칸이 커질수록 위다.
export const PIXEL_GRENADE_BODY = [
  [0, 3, 1, 3, "N"], [1, 1, 1, 7, "N"], [2, 0, 7, 9, "N"], [9, 1, 1, 7, "N"], [10, 2, 1, 5, "N"], // 몸통
  [2, 0, 1, 9, "B"], [4, 0, 1, 9, "B"], [6, 0, 1, 9, "B"], [8, 0, 1, 9, "B"], [10, 2, 1, 5, "B"], // 볼록한 띠
  [11, 3, 2, 3, "S"], [13, 2, 1, 5, "G"], // 신관 목과 머리
];
// 픽셀 스프레이(영웅) — 칸 0이 뒤쪽이다. 몸통 옆에 한 번에 나가는 네 발을 그렸다.
export const PIXEL_SPRAY_BODY = [
  [0, 0, 14, 9, "D"], [0, 0, 14, 1, "L"], [0, 1, 14, 1, "M"], [0, 8, 14, 1, "M"], // 몸통
  [1, 3, 11, 1, "A"], // 분홍 옆줄
  [11, 5, 3, 3, "S"], [12, 6, 1, 1, "D"], // 경첩 판
];
export const PIXEL_SPRAY_SHELLS = [
  [2, 4, 1, 1, "R"], [4, 4, 1, 1, "R"], [6, 4, 1, 1, "R"], [8, 4, 1, 1, "R"],
  [2, 5, 1, 3, "Y"], [4, 5, 1, 3, "Y"], [6, 5, 1, 3, "Y"], [8, 5, 1, 3, "Y"],
];
export const PIXEL_SPRAY_GRIP = [
  [5, 0, 7, 4, "D"], [4, 4, 7, 4, "D"], [3, 8, 7, 4, "D"], [5, 0, 1, 4, "M"], [4, 4, 1, 4, "M"], [3, 8, 1, 4, "M"], [3, 11, 7, 1, "S"], // 손잡이 — 계단으로 뒤로 눕는다
  [12, 0, 3, 1, "S"], [14, 0, 1, 3, "S"], [12, 2, 3, 1, "S"], [13, 0, 1, 2, "A"], // 방아쇠울 + 방아쇠
];
export const PIXEL_SPRAY_BARREL = [
  [0, 0, 22, 7, "M"], [0, 0, 22, 1, "L"], [0, 5, 22, 2, "D"], // 굵은 총열 — 줄 3이 중심선이고 둥글게 깎인다
  [2, 0, 2, 7, "S"], [2, 0, 2, 1, "W"], [13, 0, 2, 7, "S"], [13, 0, 2, 1, "W"], // 띠
  [18, 0, 4, 7, "D"], [18, 0, 1, 7, "A"], [21, 0, 1, 7, "A"], // 총구 테
];
export const PIXEL_SPRAY_MUZZLE = [[0, 0, 7, 7, "D"], [1, 1, 2, 2, "Y"], [4, 1, 2, 2, "Y"], [1, 4, 2, 2, "Y"], [4, 4, 2, 2, "Y"]]; // 총구 판 — 네 발의 구멍
