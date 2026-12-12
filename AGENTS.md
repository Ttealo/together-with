# 투게더(together-with) 작업 안내 — Claude / Codex(GPT) 공통

이 폴더에서 작업하는 AI는 시작할 때 아래 순서로 읽는다.

1. **`인수인계.md`**: 지금 상태, 되는 것, 확인 못 한 것, 다음 계획, 작업 기록. 이것만 읽어도 이어받을 수 있게 유지한다.
2. **`ENGINE_AI_GUIDE.md`**: 엔진 ↔ AI 핑퐁 원칙. 프롬프트·검사·새 게임을 손댈 때 필수.
3. **`PROMPT_CACHE_GUIDE.md`**: 프롬프트·모델 호출·프리셋 변경 시 읽는다. 같은 방의 연속 요청에서 앞부분 동일성과 맨 뒤 최신 값 반영을 함께 검증한다.
4. 필요할 때만 읽는다.
   - `PLAN.md`: 설계 전체(1~12장)와 버전별 결정·사용자 의견(13장~). 무엇을 왜 그렇게 했는지 찾을 때.
   - `README.md`: 기능 목록·설치·권한.
   - `기록점검_2026-12-09.md`: 첫 실제 판 대조 방법과 결과.

## 규칙

- **사용자 데이터는 읽기만 한다.** 대상:
  - Lumiverse DB(`D:\AI\Lumiverse\data\lumiverse.db`)
  - 방 파일(`D:\AI\Lumiverse\data\users\<id>\extensions\together_with\`)
  - 설치본(`D:\AI\Lumiverse\data\extensions\together_with\repo`)
  - 고칠 일이 있으면 사용자 요청을 받고, `D:\AI\Lumiverse_setting\백업\YYYY-MM-DD_together\`에 백업한 뒤에 한다.
- **실제 모델 호출(유료) 시험은 사용자 승인 뒤에만** 한다. 평소 시험은 가짜 호스트로 한다.
- **사용자가 요청한 수정은 테스트와 빌드가 통과하면 별도 승인 없이 커밋하고 푸시한다.** 계획 단계나 사용자 판단이 필요한 미결 사항은 먼저 확인한다. 저장소는 `https://github.com/Ttealo/together-with`(main에 바로 올려 왔다). 앱에는 사용자가 확장 패널에서 업데이트해야 반영된다.
- `.env`·API 키·`owner.credentials`·로그인 정보 파일은 열지 않는다.
- 소스는 `src/`만 고친다. `dist/`는 `npm run build`로 만든다(직접 고치지 않는다).
- 버전을 올리면 `package.json`·`spindle.json`·`README.md` 첫 줄을 같이 올리고, `PLAN.md`에 장 하나를 추가한다.
- **작업이 끝나면 `인수인계.md` 끝의 「작업 기록」에 날짜·작성자(Claude|Codex)를 붙여 추가**하고, 「현재 상태」·「다음 계획」 칸을 사실에 맞게 고친다. 다른 작업자가 쓴 기록은 사용자 확인 없이 지우지 않는다.
- 사용자에게는 한국어로 답한다.

## 명령

```
npm test        # 핵심·규칙·말투·가짜 호스트 시험(68개) + 빌드 + 번들 점검. 한 번에 15~60초
npm run build   # src → dist
python -m http.server 5179 --bind 127.0.0.1   # → http://127.0.0.1:5179/test/preview.html (가짜 모델·가짜 프리셋 화면 미리보기)
```
