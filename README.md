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

## 이메일로 받은 회원 탈퇴 요청 처리 (검토용)

임시 PostgreSQL과 가짜 계정으로 검수하는 로컬 명령입니다. 현재 터미널에 검수 DB의 `DATABASE_URL`을 설정합니다. 명령은 `.env.local`을 자동으로 읽지 않습니다. `--silent`는 npm이 이메일이 포함된 실행 명령을 출력하지 않도록 합니다.

1. 인증 마이그레이션을 적용한 검수 DB에 관리 계정으로 `postgres/migrations/20261231120000_password_reset_user.sql`을 적용합니다. `psql`에서 실행할 때는 `ON_ERROR_STOP=1`을 지정합니다. 기존 재설정 기록 중 회원이 이미 삭제된 기록을 정리하고, 이후에는 회원과 재설정 기록이 함께 삭제되도록 연결합니다.
2. 이메일로 탈퇴를 요청한 고객의 본인 확인을 마칩니다. 미리보기에서 회원 ID와 삭제 예정 건수를 확인합니다.
3. 같은 이메일과 미리보기에서 확인한 회원 ID를 함께 넘겨 실행합니다. 아래 `PREVIEW_MEMBER_ID`를 미리보기의 ID로 바꿉니다.

```powershell
npm run --silent withdraw-customer -- customer@example.com
npm run --silent withdraw-customer -- customer@example.com --execute PREVIEW_MEMBER_ID
```

실행할 때 한 트랜잭션에서 현재 이메일, 회원 ID, 고객 역할을 확인합니다. 직원 계정이거나 같은 이메일에 다른 회원 ID가 연결됐으면 거절합니다. 이미 삭제된 회원을 같은 인수로 다시 실행하면 변경은 0건입니다.

회원, 로그인 계정, 세션과 회원 ID가 일치하는 비밀번호 재설정 기록을 한 트랜잭션에서 지웁니다. 재설정 기록은 만료 여부와 관계없이 처리합니다. 접속 주소와 경로로 집계하는 공유 요청 제한 기록은 고객별 삭제 범위에서 제외합니다.

탈퇴 전에 저장된 재설정 값은 회원과 함께 삭제됩니다. 탈퇴가 먼저 끝나면 새 재설정 값이나 메일을 만들지 않고, 등록되지 않은 이메일과 같은 응답을 돌려줍니다. 이메일 접수와 본인 확인 절차 초안은 상위 폴더의 `약관_정책_회원가입_공개문안.md`에 있습니다.

재설정은 제한 앱 계정으로 검수합니다. 새 트리거가 회원 행을 잠글 때 `public."user"`의 조회 권한과 최소 한 칼럼의 `UPDATE` 권한이 필요합니다. 운영 적용 전에는 그 권한을 실제 앱 계정에서 확인하고, 인증 기록 표를 다시 쓰는 데 필요한 적용 시간을 잡습니다.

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
