# 🏢 합동 피클 비서실 · Joint Pickle Office

피클들이 함께 쓰는 **개더타운풍 픽셀 아트 오피스 맵**입니다. 슈어(`ㅅ`, 보라)를 비롯한 피클들이
한 사무실에서 일하고, 대화하고, 보드를 공유합니다.

- **라이브 페이지** — https://yjcool2848.github.io/pickle-joint-office/
- **저장소** — https://github.com/YJCool2848/pickle-joint-office

## 무엇이 들어 있나요

| 구역 | 상태 | 소품 |
| --- | --- | --- |
| 💻 개인 워크스테이션 | 업무 중 | 책상 6개·모니터·프린터·정수기·화분 |
| 🗣️ 작전 회의실 | 회의 중 | 회의 테이블·노트북 4대·화이트보드·의자 |
| 📚 자료실 아카이브 | 자료 정리 중 | 책장 4개·서류 캐비닛·박스·카트 |
| ☕ 카페 라운지 | 휴식 중 | 에스프레소 머신·카운터·소파·빈백·조명 |

- **픽셀 캐릭터 8종** — 슈어(보라)·코코·루나·모모·토토·하루·솔·모카. 걷기/대기 애니메이션, 이름표, 상태 점, 머리 위 말풍선.
- **이동** — 맵 클릭(자동 길찾기) 또는 `WASD`·방향키, 모바일은 화면 방향 버튼.
- **자동 상태** — 구역에 들어가면 업무 중/회의 중/자료 정리 중/휴식 중으로 바뀝니다.
- **사이드 패널** — 접속 중인 피클, 공유 할 일·메모 보드, 실시간 대화(말풍선), 캐릭터·상태 설정.
- **동기화**
  1. 기본: `BroadcastChannel` + `localStorage` — 같은 브라우저의 여러 탭이 즉시 동기화되고, 혼자일 때는 시뮬레이션 동료 피클 4명이 방을 채웁니다.
  2. 선택: **Firebase Realtime Database** URL을 연결하면 다른 기기·다른 사람과 위치·상태·채팅·보드가 실시간으로 맞춰집니다.

## ⚡ 실시간 DB 연결 (3분)

1. https://console.firebase.google.com/ 에서 **프로젝트 만들기** (요금제는 무료 **Spark** 그대로).
2. **빌드 → Realtime Database → 데이터베이스 만들기** → 위치 선택 → **테스트 모드**로 시작.
3. 데이터 탭 위쪽의 URL을 복사합니다. 예: `https://my-office-default-rtdb.firebaseio.com`
4. 페이지 오른쪽 위 **[⚡ 실시간 DB 연결]** → URL과 방 코드를 넣고 **연결하기**.

규칙(테스트 모드)은 아래와 같습니다. URL을 아는 사람이면 누구나 읽고 쓸 수 있으니 **공개용 방에는 쓰지 마세요**.

```json
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

연결한 뒤에는 **[🔗 공유]** 버튼으로 `?fb=...&room=...`이 붙은 초대 링크가 복사됩니다.
링크를 받은 사람은 열기만 하면 같은 방에 자동으로 들어옵니다.

## 데이터 구조 (Realtime Database)

```
rooms/{방코드}/
  presence/{참가자id}   { name, preset, x, y, zone, status, bubble, at }
  chat/{pushId}          { id, from, name, preset, text, at }
  board                  { todos: {...}, notes: {...} }
```

BOARD 데이터는 `id`를 키로 하는 객체로 저장합니다. 위치는 4초마다 heartbeat로 갱신되고,
`onDisconnect`로 탭을 닫으면 자동으로 제거됩니다.

## 로컬에서 열기

```bash
python3 -m http.server 8080
# http://localhost:8080
```

`file://`로 직접 열어도 대부분 동작하지만, 모듈·클립보드 등은 로컬 서버에서 더 안정적입니다.

## 구조

```
index.html          화면 골격
styles.css          UI 스타일 (글꼴: Pretendard)
js/map.js           캔버스 도트 아트(바닥·가구·캐릭터) 렌더러
js/app.js           이동·상태·동기화(BroadcastChannel / Firebase)·패널 UI
assets/             파비콘
```

## 크레딧

- 폰트: [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License 1.1) — jsDelivr CDN에서 불러오고, 막힐 때는 Noto Sans KR·Apple SD Gothic Neo·Malgun Gothic으로 대체됩니다.
- 폰트를 뺀 나머지 코드·도트 그래픽: 이 저장소에 직접 작성, 이미지 파일 없이 캔버스 사각형으로 그립니다.
