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
export const PIXEL_COLORS = { D: 0x1b2138, M: 0x34477c, L: 0x6f8fd8, A: 0xff4fa3, C: 0x8fe6ff, S: 0xb4bdd0 };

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
