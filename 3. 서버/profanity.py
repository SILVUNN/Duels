"""이름 비속어 거르기(사용자 요청 — "이름 정할떄 비속어나 욕설이 들어가거나, 띄워쓰기: f u c k, fu2ck, bi9th 이런것 등등
이 안되게"). 설계는 0. 설계/2. 게임 시스템.md "이름 비속어 거르기".

계정 아이디(회원가입)와 클럽 이름을 만들 때 서버가 부른다 — 화면은 서버가 돌려준 문구를 그대로 보여 주므로 여기 한 곳만 고치면 된다.
**로그인에는 쓰지 않는다**(예전에 만든 계정이 갑자기 못 들어오게 되면 안 된다).

피해 가는 방법마다 따로 막는다:
- 띄어쓰기 · 밑줄 · 점 · 하이픈으로 가르기 — "f u c k", "f_u_c_k" → 글자만 남겨 붙인다.
- 숫자 · 기호를 끼워 넣기 — "fu2ck", "bi9th" → 숫자 · 기호를 **지운** 글자열("fuck", "bith")도 본다.
- 숫자 · 기호로 글자 바꾸기(리트) — "sh1t", "fvck", "b!tch", "@ss" → 0 → o, 1 → i/l, 3 → e, 4 → a, 5 → s, 7 → t, 8 → b,
  9 → g, @ → a, $ → s, ! → i … 로 바꾼 글자열도 보고, 숫자 · 기호 하나가 **아무 글자 하나**를 대신해도 걸리게 한다("f4ck").
- 글자 늘이기 — "fuuuuck" → 금지어의 글자마다 "여러 번"을 허용한다("niger"처럼 한 글자만 다른 나라 이름은 걸리지 않는다).
- 대소문자 · 전각 문자 — NFKC로 펴고 소문자로 맞춘다.
- 한글 — 낱자(자모)로 풀어 된소리 · 비슷한 모음을 맞춘 뒤 본다("씨빨" = "시발", "씨 1 발"). 자음만 쓴 줄임말(ㅅㅂ · ㅂㅅ · ㅈㄹ …)은
  낱자로 따로 쓴 것만 본다(보통 글자를 풀어서 생기는 ㅅㅂ에 걸리지 않게).

멀쩡한 낱말 안에 금지어가 들어 있는 경우(class · grape · scunthorpe · therapist …)는 먼저 지우고 본다(WHITELIST).
"""

import re
import unicodedata

# 영어(로마자) 금지어 — 글자만, 소문자. 짧고 흔한 글자열 안에 잘 숨어 있는 말(ass · cum · tit · anal …)은 넣지 않는다.
BANNED_LATIN = [
    "fuck", "fuk", "fck", "fuq", "fvck", "phuck", "fukc", "fcuk", "fking", "fuking",
    "shit", "bullshit",
    "bitch", "biatch", "bith", "btch", "bytch",
    "bastard", "asshole", "arsehole", "dickhead", "dick", "cunt", "pussy", "whore", "slut", "twat", "wanker",
    "motherfucker", "mofo", "jackass", "dumbass",
    "nigger", "nigga", "faggot", "fagg", "retard", "tranny",
    "rape", "rapist", "porn", "penis", "vagina", "dildo", "boobs", "tits", "jizz", "blowjob", "handjob", "cumshot", "sexy", "sex",
    "nazi", "hitler", "killyourself",
    # 한국어 욕의 로마자
    "sibal", "ssibal", "shibal", "sibbal", "ssibbal", "byungsin", "byeongsin", "byungshin", "gaesaekki", "gaesaeki", "gaesaekgi",
    "jiral", "nigeumma", "niaemi",
]

# 멀쩡한 낱말 — 이 안에 든 금지어는 세지 않는다(먼저 지우고 본다).
WHITELIST = [
    "scunthorpe", "therapist", "grape", "drape", "scrape", "trapez", "rapeseed", "skyscraper",
    "parapet", "sussex", "essex", "middlesex", "sextant", "sexton", "sextet", "sextuple", "penistone",
    "dickens", "benedick", "dickson", "dickinson", "shitake", "shiitake", "fukuoka", "fukushima", "fukui",
    "nazir", "nazia", "nazim", "nazis",
]

# 한글 금지어 — 낱자로 풀어 비교한다.
BANNED_HANGUL = [
    "시발", "씨발", "시팔", "씨팔", "시벌", "씨벌", "씨부랄", "존나", "졸라", "지랄",
    "병신", "븅신", "빙신", "등신", "개새끼", "개새기", "개색기", "개색끼", "개세끼", "개새", "새끼", "개년", "개놈", "개좆", "개같",
    "미친놈", "미친년", "미친새", "미친", "염병", "엠창", "앰창", "느금", "니애미", "애미뒤", "호로자식", "호로새끼", "후장",
    "닥쳐", "꺼져", "썅", "쌍년", "쌍놈", "창녀", "섹스", "보지", "자지", "강간", "자살해", "뒤져", "뒈져",
]

# 한 글자짜리 욕 — 낱자로 풀어 된소리를 맞추면 멀쩡한 글자(십자가의 "십", 시바견의 "시바")에 걸리므로 그 글자 그대로만 본다.
BANNED_HANGUL_SYLLABLE = ["씹", "좆", "좇", "썅"]

# 자음만 쓴 줄임말 — 낱자로 따로 쓴 것만 본다.
BANNED_JAMO_ABBR = ["ㅅㅂ", "ㅆㅂ", "ㅂㅅ", "ㅄ", "ㅈㄹ", "ㅈㄴ", "ㅁㅊ", "ㄲㅈ", "ㄷㅊ", "ㅗ"]

# 숫자 · 기호 → 글자(리트). 1은 i와 l 둘 다 본다.
LEET = {"0": "o", "1": "i", "2": "z", "3": "e", "4": "a", "5": "s", "6": "g", "7": "t", "8": "b", "9": "g",
        "@": "a", "$": "s", "!": "i", "|": "l", "+": "t", "€": "e", "£": "l", "¡": "i"}

# ── 한글 낱자 ────────────────────────────────────────────────────────────────
_CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
_JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
_JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ",
         "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"]
# 된소리는 예사소리로, 비슷하게 들리는 모음은 하나로(씨 = 시 = 쒸 = 씌, 새 = 세, 빙 ≈ 븅은 금지어 목록에 따로 둔다).
_JAMO_FOLD = str.maketrans({"ㄲ": "ㄱ", "ㄸ": "ㄷ", "ㅃ": "ㅂ", "ㅆ": "ㅅ", "ㅉ": "ㅈ",
                            "ㅢ": "ㅣ", "ㅟ": "ㅣ", "ㅔ": "ㅐ", "ㅖ": "ㅒ", "ㅞ": "ㅙ", "ㅚ": "ㅙ"})
_JAMO_SET = set(_CHO + _JUNG + "".join(_JONG) + "ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ")


def _decompose(text):
    """한글 음절을 낱자로 푼다. 이미 낱자인 글자는 그대로, 한글이 아닌 글자는 버린다."""
    out = []
    for ch in text:
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            out.append(_CHO[code // 588] + _JUNG[(code % 588) // 28] + _JONG[code % 28])
        elif ch in _JAMO_SET:
            out.append(ch)
    return "".join(out).translate(_JAMO_FOLD)


_BANNED_HANGUL_JAMO = [_decompose(w) for w in BANNED_HANGUL]


def _stretch(word, wild_at=None):
    """금지어 → 정규식. 글자마다 여러 번(fuuuck)을 허용한다. wild_at이면 그 자리 글자 **하나만** 숫자 · 기호로 바뀌어도 된다(f4ck).
    여러 자리를 한꺼번에 풀면 "1234" 같은 숫자 줄이 네 글자 금지어에 모두 걸린다."""
    return "".join(
        "[0-9@$!|+*#%^&?~]+" if i == wild_at else f"{re.escape(c)}+"
        for i, c in enumerate(word)
    )


_LATIN_RE = [re.compile(_stretch(w)) for w in BANNED_LATIN]
# 숫자 · 기호가 글자 하나를 대신하는 꼴 — 네 글자 이상인 말만, 첫 글자와 끝 글자는 그대로일 때만 본다.
_LATIN_WILD_RE = [
    (w, re.compile(_stretch(w, wild_at=i))) for w in BANNED_LATIN if len(w) >= 4 for i in range(1, len(w) - 1)
]


def _latin_variants(text):
    """로마자 쪽에서 볼 글자열들 — 리트로 바꾼 것(1 → i / 1 → l), 숫자 · 기호를 지운 것, 숫자 · 기호를 남긴 것(와일드카드용)."""
    low = unicodedata.normalize("NFKC", text).casefold()
    keep = "".join(ch for ch in low if ch.isascii() and (ch.isalnum() or ch in LEET or ch in "*#%^&?~"))
    drop = "".join(ch for ch in keep if "a" <= ch <= "z")
    leet_i = "".join(LEET.get(ch, ch) for ch in keep if "a" <= LEET.get(ch, ch) <= "z")
    leet_l = "".join(("l" if ch == "1" else LEET.get(ch, ch)) for ch in keep if "a" <= ("l" if ch == "1" else LEET.get(ch, ch)) <= "z")
    # 멀쩡한 낱말 안의 금지어는 지우고 본다(# 자리로 바꿔 앞뒤가 붙지 않게).
    def clean(s):
        for w in WHITELIST:
            s = s.replace(w, "#")
        return s
    return [clean(v) for v in (drop, leet_i, leet_l)], clean(keep)


def find_banned(text):
    """이름에 든 금지어를 하나 돌려준다(없으면 None). 기록 · 시험용 — 화면에는 무엇에 걸렸는지 보여 주지 않는다."""
    if not isinstance(text, str) or not text:
        return None
    variants, keep = _latin_variants(text)
    for word, rx in zip(BANNED_LATIN, _LATIN_RE):
        if any(rx.search(v) for v in variants):
            return word
    for word, rx in _LATIN_WILD_RE:
        if rx.search(keep):
            return word
    # 한글 쪽은 NFC로만 편다 — NFKC는 따로 쓴 낱자(ㅅ, U+3145)를 이어 쓰는 낱자(U+1109)로 바꿔 버려 ㅅㅂ를 못 본다.
    norm = unicodedata.normalize("NFC", text)
    for syl in BANNED_HANGUL_SYLLABLE:
        if syl in norm:
            return syl
    jamo = _decompose(norm)
    for word, banned in zip(BANNED_HANGUL, _BANNED_HANGUL_JAMO):
        if banned and banned in jamo:
            return word
    # 자음 줄임말 — 원문에서 낱자로 따로 쓴 글자만 모아 본다.
    loose = "".join(ch for ch in norm if ch in _JAMO_SET)
    for abbr in BANNED_JAMO_ABBR:
        if abbr in loose:
            return abbr
    return None


def is_clean(text):
    return find_banned(text) is None
