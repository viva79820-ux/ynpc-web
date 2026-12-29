# 영남컴퓨터 웹사이트

ynpc.kr 한 도메인에서 기존 출장 수리 안내, 시공사례, 쇼핑을 함께 운영할 계획입니다. 쇼핑·회원·주문은 카페24 쇼핑몰이 아니라 이 사이트 안에서 만듭니다. 데이터베이스는 Railway PostgreSQL을 쓸 예정이며, 연결과 도구 선택은 이후 단계에서 확인합니다.

현재 브랜치 `feat/shop`의 토대는 Next.js App Router입니다. 홈과 시공사례 화면은 기존 HTML·JS·CSS를 유지합니다. 시공사례의 Supabase 로그인·DB·사진 저장은 2단계에서 Railway로 옮기기 전까지 그대로 둡니다.

## 로컬에서 보기

Node.js 20.9 이상에서 실행합니다.

```
npm ci
npm run dev
```

개발 서버는 기본적으로 `http://localhost:3000`입니다.

운영과 같은 빌드를 확인하려면:

```
npm run build
npm start
```

- `/` 홈
- `/cases`, `/cases/{사례 ID}` 공개 시공사례
- `/staff/cases`, `/staff/cases/edit` 직원용 시공사례
- `/shop`, `/login`, `/signup` 쇼핑·로그인·회원가입 준비 안내

연결 설정이 없으면 시공사례 화면은 준비 중 상태를 표시합니다. 시험용 상품·사례·가격은 빌드에 넣지 않습니다.

## 직원 계정 지정

회원가입은 고객 계정만 만듭니다. 대표가 지정한 계정은 이메일 인증을 마친 뒤, 관리자가 로컬에서만 직원으로 바꿉니다.

```
npm run grant-staff -- staff@example.com
```

`DATABASE_URL`이 필요합니다. 이메일은 하나만 넣습니다. 없는 계정과 이메일 미인증 계정은 거절하고, 이미 직원이면 바꾸지 않습니다. 지정한 뒤에는 그 계정으로 다시 로그인해 직원 화면을 확인합니다. 명령 출력에는 이메일과 연결값을 남기지 않습니다.

`npm run dev`와 `npm run build`는 먼저 `scripts/build.mjs`로 시공사례 번들을 `public/assets/`에 만듭니다. 사례 스크립트를 고친 뒤에는 개발 서버를 다시 시작하거나 `npm run build:cases`를 실행합니다.

## 시공사례 연결과 화면 책임

1. 영남컴퓨터 전용 Supabase 프로젝트인지 확인한 다음 `supabase/migrations`의 SQL을 적용합니다. 기존 프로젝트에는 적용하지 않습니다.
2. Supabase Auth에서 일반 가입을 끄고 직원 계정만 등록합니다. 접근을 허용할 직원의 Auth 사용자 ID를 `public.installation_case_staff.user_id`에 등록합니다.
3. 로컬은 Git에서 제외된 `.env.local`, 배포 환경은 환경변수에 `YNPC_SUPABASE_URL`과 `YNPC_SUPABASE_PUBLISHABLE_KEY`를 둡니다. 브라우저 번들에는 공개용 키만 들어갑니다.
4. 쇼핑 주소가 정해지면 `YNPC_SHOP_URL`로 사례의 관련 상품 주소를 검사합니다.

공개 화면의 메뉴·전화 창은 `case-src/public.js`가 담당합니다. 홈·준비 안내 화면의 메뉴·전화 창·서비스 상세는 `public/app.js`가 담당합니다. 한 화면에 두 스크립트를 같이 넣지 않습니다.

## 단계별 범위

- 1단계: Next.js 토대, 홈·메뉴, 검색엔진 파일과 배포 설정
- 2단계: 시공사례를 Railway PostgreSQL로 옮기고 Supabase를 제거
- 3단계: 회원 가입·로그인·약관과 직원 권한
- 4단계: 상품과 판매관리
- 5단계 이후: 장바구니·주문·결제·문의·리뷰. 결제 연동은 공식 확인 뒤에만 진행

`main` 반영과 운영 배포는 확인 후에만 합니다.

## 글꼴

Noto Sans KR 가변 글꼴을 화면 공통 글자와 나머지 한글로 나눠 저장했습니다. 브라우저는 표시하는 글자에 필요한 파일만 받습니다. 라이선스는 `public/assets/fonts/OFL.txt`에 있습니다. 분할을 다시 만들 때는 FontTools와 Brotli 환경에서 `scripts/split-korean-font.py`에 원본 가변 글꼴과 OFL 파일을 전달합니다.
