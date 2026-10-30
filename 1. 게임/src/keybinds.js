// 조작 키 설정 — 브라우저 localStorage에 저장한다(계정마다 서버에 저장되는 진행 상황과
// 달리, 어느 키를 쓸지는 이 컴퓨터/브라우저에 남는 환경설정이라 서버 프로필과는 분리했다).
// 사용자 요청으로 새로 만든 설정 화면(index.html #settingsScreen, ui.js)이 이 모듈을 통해서만
// 키를 읽고 바꾼다 — player.js/main.js의 실제 입력 처리도 하드코딩된 e.code 대신
// getActionForCode()로 "지금 이 코드가 무슨 기능인지"를 물어보는 방식으로 바꿨다.

import { DEFAULT_KEYBINDS, KEYBIND_ACTIONS } from "./config.js";
import { t } from "./language.js";

const STORAGE_KEY = "duels.keybinds";

// 슬롯 전환(1/2/3)·맵/난이도 순환(M/N)·Enter는 이번 설정 화면 범위 밖의 고정 키라, 다른
// 기능을 여기로 다시 배정하면 두 기능이 한 키에 겹쳐 혼란스러워진다 — 그래서 거부한다.
const RESERVED_CODES = new Set(["Digit1", "Digit2", "Digit3", "KeyM", "KeyN", "Enter", "Escape"]);

const actionMouseAllowed = new Map(KEYBIND_ACTIONS.map((a) => [a.id, !!a.mouse]));

// Shift/Ctrl/Alt는 물리적으로 좌우 두 키가 있지만 대부분의 사용자에게는 "그냥 Shift" 하나로
// 느껴진다 — 왼쪽 기준으로 저장해 두고, 오른쪽이 눌려도 같은 기능으로 취급한다.
const SIDE_ALIASES = { ShiftRight: "ShiftLeft", ControlRight: "ControlLeft", AltRight: "AltLeft" };
function normalizeCode(code) {
  return SIDE_ALIASES[code] ?? code;
}

function loadBindings() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    saved = null;
  }
  // 기본값 위에 저장된 값을 덮어써서 합친다 — 나중에 새 조작이 추가돼도(DEFAULT_KEYBINDS에만
  // 있고 저장된 값엔 없는 키) 그 항목이 안 빠지고 기본값으로 채워진다.
  const merged = { ...DEFAULT_KEYBINDS };
  if (saved && typeof saved === "object") {
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      if (typeof saved[action] === "string") merged[action] = saved[action];
    }
    // 새로 생긴 조작의 기본 키를 사용자가 이미 다른 기능에 쓰고 있으면 빼앗지 않고 비워 둔다 — 키 하나에 두
    // 기능이 겹치면 나중 것만 동작해, 쓰던 키가 영문도 모르게 먹통이 된다. 비운 칸은 설정에서 고르면 된다.
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      if (typeof saved[action] === "string") continue;
      const taken = Object.keys(DEFAULT_KEYBINDS).some((a) => typeof saved[a] === "string" && saved[a] === merged[action]);
      if (taken) merged[action] = null;
    }
  }
  return merged;
}

let bindings = loadBindings();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    /* 프라이빗 모드 등 — 이번 세션에서만 적용되고 저장은 안 될 뿐 */
  }
}

export function getBinding(action) {
  return bindings[action] ?? null;
}

// code(예: "KeyW", "Mouse0")를 지금 어느 기능이 쓰고 있는지 찾는다. 입력 처리 쪽(player.js/
// main.js)이 매 keydown/mousedown마다 부르므로 매번 새 Map을 만들지 않고 캐시해 둔다.
let reverseCache = null;
function reverseMap() {
  if (!reverseCache) {
    reverseCache = new Map();
    for (const [action, code] of Object.entries(bindings)) reverseCache.set(code, action);
  }
  return reverseCache;
}

export function getActionForCode(code) {
  return reverseMap().get(normalizeCode(code)) ?? null;
}

// 성공하면 true, 실패(예약된 키거나 마우스를 못 받는 기능에 마우스 코드를 주는 등)면 그 이유를
// 담은 문자열을 반환한다 — 호출부(ui.js)가 그대로 사용자에게 보여준다.
export function setBinding(action, rawCode) {
  const code = normalizeCode(rawCode);
  if (!(action in DEFAULT_KEYBINDS)) return t("keybindUnknownAction");
  if (RESERVED_CODES.has(code)) return t("keybindReserved");
  if (code.startsWith("Mouse") && !actionMouseAllowed.get(action)) {
    return t("keybindMouseNotAllowed");
  }
  const conflictAction = Object.entries(bindings).find(([a, c]) => a !== action && c === code)?.[0];
  if (conflictAction) {
    const label = t("keybindActions")[conflictAction]?.label
      ?? KEYBIND_ACTIONS.find((a) => a.id === conflictAction)?.label
      ?? conflictAction;
    return t("keybindConflict", label);
  }
  bindings[action] = code;
  reverseCache = null;
  persist();
  return true;
}

export function resetKeybinds() {
  bindings = { ...DEFAULT_KEYBINDS };
  reverseCache = null;
  persist();
}

// 코드를 사람이 읽을 수 있는 짧은 표기로 바꾼다 — 설정 화면 버튼과 시작 메뉴 조작 안내에 쓴다.
export function codeLabel(code) {
  if (!code) return t("keybindUnset");
  if (code === "Mouse0") return t("keybindMouseLeft");
  if (code === "Mouse1") return t("keybindMouseMiddle");
  if (code === "Mouse2") return t("keybindMouseRight");
  if (code.startsWith("Mouse")) return t("keybindMouseN", code.slice(5));
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code === "ShiftLeft" || code === "ShiftRight") return t("keybindShift");
  if (code === "ControlLeft" || code === "ControlRight") return t("keybindCtrl");
  if (code === "AltLeft" || code === "AltRight") return t("keybindAlt");
  if (code.startsWith("Arrow")) return { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" }[code] ?? code;
  return code;
}

// 설정 화면의 "새 키 입력 대기" 버튼 하나가 부른다 — 다음 키보드/마우스 입력 하나를 받아
// 그 code를 callback으로 넘기고 스스로 정리한다. Escape는 취소로 간주해 code 없이 끝낸다.
export function captureNextInput(callback) {
  const onKeyDown = (e) => {
    e.preventDefault();
    e.stopPropagation(); // 게임 쪽 keydown 리스너(이동·M/N 순환 등)로 새지 않게 막는다
    cleanup();
    callback(e.code === "Escape" ? null : e.code);
  };
  const onMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.button === 2) {
      // 우클릭을 새 키로 받은 경우, 뒤이어 뜨는 브라우저 우클릭 메뉴를 한 번 막아 준다.
      document.addEventListener("contextmenu", (ev) => ev.preventDefault(), { once: true, capture: true });
    }
    cleanup();
    callback(`Mouse${e.button}`);
  };
  function cleanup() {
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("mousedown", onMouseDown, true);
  }
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("mousedown", onMouseDown, true);
}
