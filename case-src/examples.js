export const installationExamples = [
  {
    id: 'assembly',
    title: '조립PC 기본 구성',
    imageAlt: '작업대에 놓인 화이트 조립PC의 예시 이미지',
    summary: '게임이나 영상 편집에 맞춘 데스크톱 구성',
    details: '주로 쓰는 게임이나 편집 프로그램과 모니터 해상도를 기준으로 CPU와 그래픽카드를 고릅니다. 작업 파일이 크면 메모리와 저장장치 용량도 함께 확인합니다.',
  },
  {
    id: 'office',
    title: '사무실 업무용 PC 배치',
    imageAlt: '여러 업무용 PC와 모니터가 놓인 사무실의 예시 이미지',
    summary: '업무용 PC와 프린터를 함께 쓰는 사무실',
    details: '좌석별로 필요한 프로그램과 모니터 수를 먼저 정합니다. 공유 프린터를 쓴다면 각 자리에서 출력할 수 있도록 유선망이나 무선망 연결을 확인합니다.',
  },
  {
    id: 'academy',
    title: '학원 실습실 PC 배치',
    imageAlt: '실습용 PC와 교사용 화면이 배치된 학원 교실의 예시 이미지',
    summary: '수업에 필요한 프로그램을 공통으로 쓰는 실습실',
    details: '실습 인원과 수업 프로그램을 기준으로 좌석과 장비 대수를 정합니다. 책상 사이의 이동 공간, 콘센트 위치, 여러 대가 동시에 접속할 네트워크를 살펴봅니다.',
  },
  {
    id: 'store',
    title: '매장 카운터 장비 배치',
    imageAlt: '판매용 화면과 영수증 프린터가 놓인 매장 카운터의 예시 이미지',
    summary: '판매용 PC와 영수증 프린터를 배치한 카운터',
    details: '매장에서 이미 쓰는 판매 프로그램과 주변기기의 연결 규격을 확인합니다. 판매 화면, 스캐너, 프린터는 직원이 자주 쓰는 순서에 맞춰 놓습니다.',
  },
];

export const exampleImagePath = (id) => `/assets/case-examples/${id}.webp`;
