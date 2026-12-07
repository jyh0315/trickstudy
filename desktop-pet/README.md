# 트릭스터디 펫 (데스크톱)

대표 사도가 크롬 밖, **바탕화면(작업 표시줄 위)** 을 돌아다니는 PC 앱 (Electron).

- `src/main.js` — 창(사도 1명 = 작은 투명 창), 걷기·끌기·던지기·떨어지기, 트레이 메뉴, 다른 창 위 올라가기(창 위치 감시), 잡기 놀이, 사도끼리 만나면 대화, 잠들기/깨기, 정각 알림, `trickpet://` 주소
- `src/pet.js` — Spine 그림, 그림 있는 곳만 눌리게(픽셀 검사), 볼 당기기·꿀밤·쓰다듬기·간지럼, 호감도, 배터리
- `src/data/lines.js` — 상황 대사 (말투 5종) + 사도 실제 대사 섞기
- `src/settings.*` — 설정 창

## 빌드

```bash
cd desktop-pet && npm i && node build.mjs win mac   # 리눅스 테스트: node build.mjs linux
```

사이트의 `js/sado.js`, `js/spine-data.js`, `js/sado-voice.js`, `js/sado-touch.js`, `js/voice-text.js`, `assets/chibi`, `assets/voice` 를 복사해 씀.
맥 빌드는 `rcodesign`(apple-codesign) 으로 애드혹 서명. 결과는 `out/*.zip`.
