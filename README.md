# 이윤정 AI 클래스 · 강의실 HTML 템플릿

이윤정 강사의 AI 강의실 화면을 클레이모피즘(Claymorphism) 스타일로 만든 단일 HTML 템플릿입니다.
`index.html` 파일 하나로 동작하며, 별도 빌드나 설치 없이 브라우저에서 바로 열 수 있습니다.

- **화면 구성**: 강의실 히어로(수업 이름·진행률·출석 배지), 수업 한눈에 보기, 4주 커리큘럼 카드, 공지·자료 영역
- **스타일**: 파스텔 톤 배경, 둥근 찰흙 질감(다층 그림자), 말랑한 버튼/카드 인터랙션
- **폰트**: Pretendard(CDN). 인터넷이 없으면 맑은 고딕으로 자동 대체됩니다.
- **반응형**: 데스크톱·태블릿·모바일 화면에 맞춰 배치가 바뀝니다.

## 수정하는 법

`index.html` 위쪽 `<style>` 안의 `:root` 변수에서 색만 바꿔도 전체 분위기가 바뀝니다.

```css
:root{
  --purple:#8b7cf6;   /* 메인 보라 */
  --mint:#5cd6b5;     /* 포인트 민트 */
  --coral:#ff9a8b;    /* 포인트 코랄 */
  --butter:#ffd97d;   /* 포인트 버터 */
}
```

- 수업 이름·진행률·학생 이름: 본문 상단 히어로 영역의 텍스트를 고치면 됩니다.
- 커리큘럼 주제: `4주 커리큘럼` 카드 안의 제목과 설명을 바꾸면 됩니다.

## 웹슬라이드 (강의 자료)

같은 주소 아래 `/slides/` 에 웹슬라이드가 있습니다.

- 주소: `https://yunice-ai-classroom.vercel.app/slides/` (장 번호: `#1` ~ `#12`)
- 파일: `slides/index.html` · `slides/slides.css` · `slides/slides.js` · `slides/assets/`
- 슬라이드 내용은 `slides/index.html` 안의 `#deck-data` JSON 하나만 고치면 됩니다. 자세한 설명은 `slides/README.md`.
- 강의실 상단·하단의 `웹슬라이드` 버튼이 이 주소로 연결됩니다.

## 배포

Vercel에 GitHub 저장소를 연결하면 `index.html`이 그대로 정적 사이트로 배포됩니다.

---

© 이윤정 (YUNICE AI)
