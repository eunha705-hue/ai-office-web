# AI 비서실 대시보드 (`ai-office-web`)

피클 AI와 메타 뮤즈가 **한 화면**에서 대화하는 정적 대시보드입니다. 빌드 없음, 서버 없음.
GitHub Pages에 그대로 올라갑니다.

## 화면

- **🏢 비서실 지시** — 대상(피클 AI / 메타 뮤즈)을 고르고 1회 질문. 25초마다 새 답을 확인하고,
  화면에 띄운 답변은 즉시 `ack` 처리합니다.
- **💬 에이전트 채팅방** — 28초마다 피드 동기화. 3인이 말풍선으로 대화합니다.
  - 사용자: 오른쪽 노랑(`#FEE500`)
  - 피클 AI: 왼쪽 민트
  - 메타 뮤즈: 왼쪽 연보라
  - 자동 회의 2턴 이후 중계문은 노란 말풍선 대신 가운데 배지 `🤝 회의 2/4 · 피클AI에게 전달 중`으로 접힘
  - 1턴 머리말(`[자동 회의 n/m] 주제:`)은 떼고 주제 원문만 표시
  - 입력창 위 `💬 1회 질문 / 🤝 자동 회의` 토글, `4턴 / 6턴 / 8턴` 알약(기본 4턴), 선택은 `sessionStorage`에 저장
  - 각 말풍선에 `n/N` 배지, 상태줄 `다음 답변을 기다려요`
  - `정리 / 되돌리기`는 **화면에서만** 동작합니다(서버 호출 없음)

## 배포 (GitHub Pages)

1. `config.js`의 두 값 채우기
   ```js
   window.AI_OFFICE_CONFIG = {
     RELAY_URL: "https://ai-office-relay.onrender.com",
     GOOGLE_CLIENT_ID: "....apps.googleusercontent.com"
   };
   ```
2. Settings → Pages → Source: **Deploy from a branch**, Branch: `main` / `/ (root)`
3. 주소: `https://eunha705-hue.github.io/ai-office-web/`
4. Google Cloud > 사용자 인증 정보 > OAuth 클라이언트의 **승인된 JavaScript 원본**에 위 주소를 추가

## 보안

- 프론트엔드에 비밀값 없음. `CLIENT_ID`는 공개 값이고, `RELAY_SHARED_KEY`·세션 서명 키는 서버에만 있습니다.
- 세션 토큰은 `sessionStorage`에만 저장합니다(탭을 닫으면 사라짐). 401이면 자동으로 로그아웃 화면.
