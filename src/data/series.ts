// Series metadata. Published parts come from each note's `series` and `seriesOrder`.
// Parts that are not written yet are listed here by title only and shown as "준비 중".
export interface SeriesMeta {
  name: string;
  intro: string;
  planned: { order: number; title: string }[];
}

export const SERIES: SeriesMeta[] = [
  {
    name: '수술 내비게이션',
    intro: '수술 내비게이션을 중심으로 영상·센서 정합과 3D 비전을 공부하며 남기는 기록이다.',
    planned: [
      { order: 2, title: '의료영상과 실제 공간의 정합' },
      { order: 3, title: '다중 센서를 한 지도에 올리는 문제' },
      { order: 4, title: '움직이는 3D 구조의 복원과 추적' },
    ],
  },
  {
    name: '수술 내비게이션을 위한 컴퓨터 비전',
    intro: '수술 내비게이션에 쓰이는 컴퓨터 비전의 개념을 하나씩 정리한다. 첫 글에서 정한 좌표계와 기호를 끝까지 쓴다.',
    planned: [
      { order: 2, title: '점 기반 강체 정합' },
      { order: 3, title: '정합 오차: FLE, FRE, TRE' },
      { order: 4, title: '표면 정합: ICP' },
      { order: 5, title: '비강체 정합' },
      { order: 6, title: '카메라 모델과 렌즈 왜곡' },
      { order: 7, title: '카메라 보정: Zhang 방법과 DLT' },
      { order: 8, title: '스테레오 기하와 광학 추적' },
      { order: 9, title: 'C-arm 보정' },
      { order: 10, title: 'Hand-eye 보정: AX=XB와 AX=YB' },
      { order: 11, title: '내시경 증강현실의 hand-eye 보정' },
      { order: 12, title: 'CT의 점을 화면에 올리기' },
    ],
  },
];
