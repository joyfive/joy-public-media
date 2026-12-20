## 문서 갱신 범위

- `vercel.json` 또는 공개 경로가 바뀌면 이 절의 배포 기준을 갱신한다.
- GitHub Pages는 `main` 루트를 https://joyfive.github.io/joy-public-media/ 아래에 제공한다. 기존 파일 경로와 `.nojekyll`을 유지한다.
- Vercel은 같은 파일을 도메인 루트에서 제공한다. JPG, PNG, MP4의 허용 출처는 https://studio.vivaspace.co.kr 이다. 새 미디어 확장자를 추가하면 헤더 적용 범위를 확인한다.
- `media.vivastudio.co.kr/`은 Next.js 관리자 화면이다. 화면·인증·동기화 변경 시 `README.md`의 설정과 검증 절차를 갱신한다.
- 미디어 원본은 기존 위치에 유지하고 빌드 시 `scripts/media.mjs`로 `public/`에 복제한다. GitHub Pages도 저장소 루트를 공개하므로 캡션, 게시 기록, 비밀값, 생성한 인덱스는 커밋하지 않는다.
