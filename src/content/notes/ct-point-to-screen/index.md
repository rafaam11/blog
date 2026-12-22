---
title: CT의 점을 화면에 올리기
description: 정합, 추적, hand-eye, 카메라 보정을 모두 곱해 CT의 점 하나를 내시경 화면에 올린다. 고리마다 조금씩 틀렸을 때 화면에서 얼마나 어긋나는지, 무엇부터 줄여야 하는지 정리한다.
date: 2026-12-26 09:00:00 +0900
type: Technical Deep Dive
category: 3D 비전
tags: [증강현실, 좌표변환, 정합오차, 내시경, 수술내비게이션]
series: 수술 내비게이션을 위한 컴퓨터 비전
seriesOrder: 12
draft: true
math: true
---

[앞 글](/blog/posts/endoscopic-ar-hand-eye/)까지 변환을 하나씩 구했다. 이제 CT에서 종양의 한 점을 고르고, 내시경 화면의 어느 픽셀에 그려야 하는지 계산할 차례다.

계산은 곱셈 몇 번이면 끝난다. 문제는 곱하는 값이 모두 조금씩 틀렸다는 것이다.

- CT의 점 하나는 무엇을 거쳐 픽셀이 되나
- 고리마다 조금씩 틀리면 화면에서는 얼마나 어긋나나
- 무엇부터 줄여야 하나

## 사슬을 끝까지 잇는다

CT에서 화면까지 다섯 고리가 있다. 모두 앞에서 다룬 것이다.

![CT 영상에서 환자, 추적기, 내시경 마커, 카메라를 거쳐 화면으로 가는 다섯 고리. 정합은 2~5편, 추적기가 재는 두 고리는 8편, hand-eye는 10·11편, 카메라 보정은 6·7편에서 다루었다](./chain.svg)

*그림. 아래의 숫자는 그 고리를 다룬 글의 번호다.*

[첫 글](/blog/posts/surgical-navigation-coordinate-frames/)에서 정한 대로 맞닿은 이름을 이어 쓴다. 카메라까지는 4×4 행렬 네 개의 곱이다[1].

$$
\begin{aligned}
p_{\text{camera}} =\,
& T_{\text{camera}\leftarrow\text{marker}}\,
  T_{\text{marker}\leftarrow\text{tracker}} \\
& T_{\text{tracker}\leftarrow\text{patient}}\,
  T_{\text{patient}\leftarrow\text{image}}\,
  p_{\text{image}}
\end{aligned}
$$

네 행렬 가운데 셋은 우리가 구해 둔 것과 방향이 반대다. 그대로 곱하지 말고 뒤집어야 한다.

| 식에 들어가는 값 | 구해 둔 값 | 뒤집나 |
|---|---|---|
| $T_{\text{patient}\leftarrow\text{image}}$ | 정합 $T_{\text{image}\leftarrow\text{patient}}$ | 뒤집는다 |
| $T_{\text{tracker}\leftarrow\text{patient}}$ | 추적기가 잰 환자 기준 마커 | 그대로 |
| $T_{\text{marker}\leftarrow\text{tracker}}$ | 추적기가 잰 내시경 마커 | 뒤집는다 |
| $T_{\text{camera}\leftarrow\text{marker}}$ | hand-eye $X = T_{\text{marker}\leftarrow\text{camera}}$ | 뒤집는다 |

마지막 고리는 [카메라 모델](/blog/posts/camera-model-and-distortion/)이다. 카메라 기준의 점을 깊이로 나누어 정규 좌표로 만들고, 렌즈 왜곡만큼 휘고, $K$를 곱한다. 왜곡은 곱셈이 아니어서 행렬 하나에 합칠 수 없다.

숫자를 넣어 보자. 첫 글의 환자와 추적기를 그대로 쓰고, 내시경이 목표를 100 mm 앞에서 보게 했다. CT의 $(142, 108, 112)$는 카메라 기준으로 $(8, -5, 100)$이 되고, 화면의 $(703.9, 440.1)$ 픽셀에 놓인다.

내시경이 움직이면 추적기가 재는 두 값만 새로 넣고 다시 곱한다. 나머지는 미리 구한 값을 계속 쓴다.

## 조금 틀린 고리는 지렛대를 문다

손전등으로 벽의 한 점을 비춘다고 하자. 손목이 1° 틀어지면 1 m 앞의 벽에서는 불빛이 17 mm 움직인다. 5 m 앞의 벽에서는 87 mm 움직인다. 손목은 똑같이 틀렸는데 벽이 멀수록 크게 빗나간다.

변환의 회전 오차도 그렇다. 변환 $A$와 $B$를 곱하면 이동은 $R_A t_B + t_A$가 된다. $R_A$가 조금 틀리면 그 오차에 $t_B$의 길이가 곱해진다. 교재는 이것을 곱셈 오차라고 부른다[1].

그래서 고리마다 물어야 할 것은 두 가지다. **얼마나 틀어졌나**, 그리고 **틀어진 곳에서 목표까지 얼마나 먼가**. 두 번째가 지렛대의 길이다.

아래 그림은 네 고리를 똑같은 각도로, 한 번에 하나씩만 틀어 본 것이다. 초록 선이 지렛대다. 오른쪽 네모는 내시경 화면의 가운데를 크게 본 것으로, 검은 점이 그려져야 할 자리이고 초록 점이 실제로 그려지는 자리다.

<div class="fig3d" data-scene="error-levers">

![머리 안의 목표점까지 네 개의 초록 선이 이어져 있다. 내시경 마커에서 오는 선이 가장 길고 표지점의 중심에서 오는 선이 가장 짧다. 오른쪽에 확대한 내시경 화면이 있고 내시경 마커가 틀렸을 때 점이 가장 멀리 벗어나 있다](./ct-point-to-screen.webp)

</div>

*그림. 잘 보이도록 2°나 틀었다. 실제 장비의 오차는 이보다 훨씬 작다. 화면에서 벗어나는 방향은 서로 겹치지 않게 골랐다.*

- **내시경 마커**가 가장 길다. 마커에서 카메라까지 300 mm, 카메라에서 목표까지 100 mm를 더한 400 mm다. 2°에 14.0 mm가 벗어난다.
- **기준 마커**는 환자 몸에 붙어 있다. 168 mm에 5.9 mm다.
- **hand-eye**는 카메라에서 목표까지가 지렛대다. 100 mm에 3.5 mm다.
- **정합**은 표지점들의 중심을 축으로 돈다. [세 번째 글](/blog/posts/registration-error/)에서 본 그대로다. 80 mm에 2.8 mm다.

카메라에서 마커까지를 300 mm에서 100 mm로 줄여 보자. 내시경 마커의 지렛대가 200 mm가 되어 14.0 mm가 7.0 mm로 준다. 나머지 셋은 그대로다.

## 화면에서는 몇 픽셀인가

카메라 기준의 1 mm가 화면에서 몇 픽셀인지는 초점거리를 깊이로 나누면 나온다. 초점거리 800픽셀, 깊이 100 mm이면 1 mm가 8픽셀이다. 50 mm까지 다가가면 같은 1 mm가 16픽셀이 된다. **다가가면 같은 오차가 더 크게 보인다.**

방향도 중요하다. 같은 1 mm라도 옆으로 벗어나면 8픽셀이 움직이고, 깊이 방향으로 벗어나면 이 목표에서는 0.7픽셀밖에 움직이지 않는다. 화면에서 딱 맞게 겹쳐 보여도 깊이까지 맞았다는 뜻은 아니다.

카메라 보정의 오차는 성질이 반대다. 픽셀로 바로 들어온다. 주점이 4픽셀 틀렸다면 어디를 보든 4픽셀이 밀린다. 100 mm 앞에서는 0.5 mm에 해당하고 50 mm 앞에서는 0.25 mm에 해당한다.

## 넷이 함께 틀리면

이번에는 고리마다 있을 법한 크기의 오차를 넣는다. 특정 장비의 값이 아니라 계산을 위해 지어낸 값이다.

| 고리 | 넣은 오차 (축마다) | 목표 (mm) | 화면 (px) |
|---|---|---|---|
| 정합 | 표지점 네 개를 짚을 때 0.6 mm | 1.21 | 7.4 |
| 내시경 마커 | 0.1°, 0.1 mm | 1.01 | 8.0 |
| hand-eye | 0.2°, 0.3 mm | 0.72 | 5.2 |
| 기준 마커 | 0.1°, 0.1 mm | 0.45 | 2.7 |
| **모두** | | **1.80** | **12.5** |

정합은 지렛대가 가장 짧은데도 1등이다. 각이 크기 때문이다. 얼굴 한쪽에 모인 표지점 네 개를 0.6 mm씩 틀리게 짚으면 정합은 전체로 0.9°쯤 돌아간다. 추적기의 오차는 전체로 0.17°다. 지렛대가 다섯 배 길어도 각이 다섯 배 크면 비긴다.

두 마커는 추적기가 똑같은 정확도로 잰다. 그런데도 내시경 마커의 몫이 두 배가 넘는다. 이쪽은 온전히 지렛대의 차이다.

### 더하지 않고 제곱해서 더한다

네 값을 그냥 더하면 3.39 mm인데 실제로는 1.80 mm다. 오차가 서로 상관없이 생기면 같은 쪽으로 몰리는 일이 드물다. 서로 엇갈려 일부가 지워진다. 이때는 제곱해서 더한 뒤 제곱근을 씌운다.

$$
e = \sqrt{e_1^2 + e_2^2 + e_3^2 + e_4^2}
$$

West와 Maurer는 도구를 환자 기준 마커에 대해 추적할 때, 두 변환에서 생기는 추적 오차가 이렇게 더해진다는 것을 보였다[2]. 위의 값을 넣으면 1.79 mm로, 모두 한꺼번에 흔든 결과와 거의 같다.

피타고라스의 정리와 같은 식이니 그림으로 그릴 수 있다. 오차 하나가 변 하나이고, 앞의 빗변에 직각으로 다음 변을 세운다.

![정합 1.21, 내시경 마커 1.01, hand-eye 0.72, 기준 마커 0.45를 직각으로 이어 그리면 출발점에서 끝점까지가 1.79 mm다. 한 줄로 늘어놓으면 3.39 mm다](./right-triangles.svg)

*그림. 짧은 변은 빗변을 거의 늘리지 못한다.*

## 무엇부터 줄이나

그림에 답이 있다. **가장 긴 변부터 줄인다.** 고리 하나의 오차만 절반으로 줄여 보았다.

| 절반으로 줄인 고리 | 모두 합한 오차 (mm) |
|---|---|
| 없음 | 1.80 |
| 정합 | 1.46 |
| 내시경 마커 | 1.56 |
| hand-eye | 1.68 |
| 기준 마커 | 1.75 |

기준 마커의 오차는 아예 없애도 전체가 1.7 mm 아래로 내려가지 않는다. 이미 좋은 고리를 더 좋게 만드는 일은 화면에 거의 나타나지 않는다.

줄이는 길도 둘이다. 각을 줄이거나 지렛대를 줄인다. 마커에서도 구슬의 수와 퍼진 모양, 구슬에서 목표까지의 자리가 추적 오차를 정한다[2].

| 고리 | 각을 줄인다 | 지렛대를 줄인다 |
|---|---|---|
| 정합 | 표지점을 넓게 퍼뜨린다 | 표지점이 목표를 둘러싸게 한다 |
| 내시경 마커 | 마커의 구슬을 넓게 벌린다 | 마커를 카메라 가까이 붙인다 |
| hand-eye | 여러 방향으로 크게 기울여 보정한다 | 목표에 다가가서 본다 |
| 기준 마커 | 마커의 구슬을 넓게 벌린다 | 수술할 곳 가까이에 고정한다 |

내시경 마커를 카메라에서 100 mm 자리로 옮기면 그 고리의 오차가 1.01 mm에서 0.53 mm로 줄고 전체는 1.57 mm가 된다. 추적기를 바꾸지 않고 얻은 것이다. 물론 마커가 몸 밖에 남아 있고 추적기에서 보여야 하므로 마음대로 옮길 수는 없다.

순서는 숫자가 바뀌면 달라진다. 외울 것은 순서가 아니라 **고리마다 목표에서 몇 mm인지로 바꾸어 견주는 방법**이다. 추적기의 정확도, 보정의 재투영 오차, 정합의 FRE를 나란히 놓고는 어느 것이 큰지 알 수 없다.

## 수술 내비게이션에서는

### 어긋난 모양으로 고리를 찾는다

화면의 그림이 어긋났다. 어느 고리 때문일까. 목표를 화면 가운데에 두고 **내시경을 제 축으로 천천히 돌려 본다.**

| 돌리는 동안 | 의심할 고리 |
|---|---|
| 어긋난 방향이 **화면**에 붙어 있다 | hand-eye, 내시경 마커, 카메라 보정 |
| 어긋난 방향이 **환자**에 붙어 함께 돈다 | 정합, 기준 마커 |
| 방향 없이 떨린다 | 추적기의 흔들림 |

이유는 식의 순서에 있다. 사슬의 왼쪽, 카메라 쪽 고리가 틀리면 오차가 카메라 기준으로 정해진다. 카메라를 돌려도 화면에서는 늘 같은 쪽으로 밀린다. 오른쪽, 환자 쪽 고리가 틀리면 오차가 환자 기준으로 정해진다. 늘 같은 해부 구조 쪽으로 밀리니 화면에서는 함께 돈다.

### 굳은 오차는 평균으로 줄지 않는다

추적기의 떨림은 매번 다르니 여러 번 재어 평균하면 준다. 정합과 hand-eye는 다르다. 한 번 구해서 계속 쓴다. 앞의 1.21 mm는 정합을 여러 번 했을 때의 크기이고, 오늘 한 정합은 그중 하나로 굳어 있다. 수술 내내 같은 쪽으로 어긋난다. 다시 정합해야만 바뀐다.

### 이 계산에 없는 것

**시간.** 영상과 추적값이 같은 순간의 것이라고 두었다. 내시경이 1초에 50 mm를 움직이는데 둘이 0.1초 어긋나 있으면 그것만으로 5 mm다. 앞의 네 고리를 모두 합한 것보다 크다. 멈추면 맞고 움직이면 어긋난다면 시간을 의심한다.

**변형.** 사슬의 변환은 모두 강체 변환이다. 장기가 눌리거나 움직이면 네 고리가 완벽해도 어긋난다. [다섯 번째 글](/blog/posts/nonrigid-registration/)의 비강체 정합이 필요한 자리다.

그래서 **마지막 확인은 목표 가까이에서, 두 방향 이상에서 한다.** 정합에 쓰지 않은 점을 화면에 겹쳐 보고, 내시경의 방향을 바꾸어 한 번 더 본다. 한 방향에서는 깊이 오차가 보이지 않는다.

## 코드로 확인하기

먼저 사슬을 끝까지 이어 CT의 점을 픽셀로 바꾼다. `pose`는 첫 글과 같은 함수다.

```python
import numpy as np
inv, norm = np.linalg.inv, np.linalg.norm

def pose(deg, t):
    """x, y, z축 순서로 돌린 뒤 t만큼 옮기는 4x4 변환"""
    a = np.radians(deg)
    (cx, cy, cz), (sx, sy, sz) = np.cos(a), np.sin(a)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    T = np.eye(4)
    T[:3, :3], T[:3, 3] = Rz @ Ry @ Rx, t
    return T

# 이름은 T_도착_출발 순서다. 첫 번째 글과 같은 환자, 같은 추적기
T_tracker_patient = pose((-160, -50, -20), (-15, -20, 400))
T_image_patient = pose((75, 10, -15), (10, 90, 215))  # 정합
T_marker_camera = pose((0, 0, 30), (0, 0, 300))  # hand-eye
K = np.array([[800, 0, 640], [0, 800, 480], [0, 0, 1]])
k1, k2 = -0.2, 0.05  # 렌즈 왜곡

# 내시경은 CT에서 고른 점을 100 mm 앞에서 본다
target = np.array([142, 108, 112, 1.0])
T_image_camera = pose((-20, -126, 0), (0, 0, 0))
ahead = T_image_camera @ [8, -5, 100, 0]
T_image_camera[:3, 3] = (target - ahead)[:3]

# 그때 추적기가 재는 내시경 마커의 자세
T_tracker_marker = (T_tracker_patient @ inv(T_image_patient)
                    @ T_image_camera @ inv(T_marker_camera))

def to_camera(T_marker_camera, T_tracker_marker,
              T_tracker_patient, T_image_patient):
    """CT 좌표를 카메라 좌표로 바꾸는 사슬"""
    return (inv(T_marker_camera) @ inv(T_tracker_marker)
            @ T_tracker_patient @ inv(T_image_patient))

def to_pixel(p):
    x, y = p[:2] / p[2]
    r2 = x * x + y * y
    bend = 1 + k1 * r2 + k2 * r2 * r2
    return (K @ [x * bend, y * bend, 1])[:2]

links = [T_marker_camera, T_tracker_marker,
         T_tracker_patient, T_image_patient]
p = to_camera(*links) @ target
print("카메라 기준 (mm): {:.1f} {:.1f} {:.1f}".format(*p))
print("화면의 픽셀: {:.1f} {:.1f}".format(*to_pixel(p)))
```

```text
카메라 기준 (mm): 8.0 -5.0 100.0
화면의 픽셀: 703.9 440.1
```

다음으로 고리마다 오차를 넣어 5000번씩 되풀이한다. `register`는 [두 번째 글](/blog/posts/point-based-rigid-registration/)의 점 기반 정합이다.

```python
face = np.array([[70, 70, 165], [135, 50, 160], [80, 110, 195],
                 [145, 95, 198.0]])  # 얼굴에 붙인 표지점, CT 좌표

def register(p, q):
    """p를 q에 맞추는 강체 변환. 두 번째 글의 풀이"""
    P, Q = p - p.mean(axis=0), q - q.mean(axis=0)
    U, _, Vt = np.linalg.svd(P.T @ Q)
    T = np.eye(4)
    flip = np.linalg.det(Vt.T @ U.T)
    T[:3, :3] = Vt.T @ np.diag([1, 1, flip]) @ U.T
    T[:3, 3] = q.mean(axis=0) - T[:3, :3] @ p.mean(axis=0)
    return T

real = np.column_stack([face, np.ones(4)]) @ inv(T_image_patient).T
real = real[:, :3]  # 환자에서 짚어야 할 자리

def spread(size, trials=5000):
    """고리마다 size배의 오차를 넣고 목표가 벗어난 크기를 잰다"""
    rng, e = np.random.default_rng(0), []
    eye, scope, ref, reg = size

    def shake(deg, mm):
        return pose(rng.normal(0, deg, 3), rng.normal(0, mm, 3))

    for _ in range(trials):
        q = to_camera(
            T_marker_camera @ shake(0.2 * eye, 0.3 * eye),
            T_tracker_marker @ shake(0.1 * scope, 0.1 * scope),
            T_tracker_patient @ shake(0.1 * ref, 0.1 * ref),
            register(real + rng.normal(0, 0.6 * reg, (4, 3)), face)
        ) @ target
        e.append([*(q - p)[:3], *(to_pixel(q) - to_pixel(p))])
    x, y, z, u, v = np.sqrt(np.mean(np.square(e), axis=0))
    return np.sqrt(x*x + y*y + z*z), np.hypot(x, y), z, np.hypot(u, v)

names = ["hand-eye", "내시경 마커", "기준 마커", "정합"]
row = "{:8.2f} {:7.2f} {:9.2f} {:9.1f}  {}"
alone = [spread(one) for one in np.eye(4)]
print("목표(mm)  옆(mm)  깊이(mm)  화면(px)")
for name, e in zip(names, alone):
    print(row.format(*e, name))
together = np.sqrt(np.sum(np.square(alone), axis=0))
print(row.format(*together, "제곱해 더한 값"))
print(row.format(*spread(np.ones(4)), "모두 한꺼번에"))
print("하나의 오차를 절반으로 줄이면")
for name, one in zip(names, np.eye(4)):
    print("{:8.2f}  {}".format(spread(1 - one / 2)[0], name))
```

```text
목표(mm)  옆(mm)  깊이(mm)  화면(px)
    0.72    0.66      0.31       5.2  hand-eye
    1.01    1.00      0.10       8.0  내시경 마커
    0.45    0.34      0.30       2.7  기준 마커
    1.21    0.94      0.76       7.4  정합
    1.79    1.56      0.88      12.4  제곱해 더한 값
    1.80    1.57      0.88      12.5  모두 한꺼번에
하나의 오차를 절반으로 줄이면
    1.68  hand-eye
    1.56  내시경 마커
    1.75  기준 마커
    1.46  정합
```

`T_marker_camera`의 300을 100으로 바꾸면 마커를 카메라 가까이 옮긴 경우가 된다.

## 남은 질문

시리즈는 여기까지다. 점 하나를 옮기려고 열두 편이 걸렸다. 좌표계에 이름을 붙이고, 점으로 맞추고, 얼마나 틀렸는지 따지고, 짝을 모를 때와 모양이 변할 때를 보았다. 카메라를 숫자로 적고, 두 대로 깊이를 재고, X선 장치까지 카메라로 보았다. 그리고 잴 수 없는 변환을 움직여서 구했다.

편마다 되풀이된 질문은 결국 두 가지였다. **이 값은 어느 좌표계의 것인가. 그리고 틀렸다면 목표에서 몇 mm인가.**

풀지 않고 남겨 둔 것도 있다. 수술 중에 조직이 변하면 그것을 무엇으로 알아챌까. 표지를 붙이지 않고 내시경 영상만으로 정합할 수 있을까. 화면이 지금 몇 mm나 틀렸는지를 시스템이 스스로 말할 수 있을까. 개념을 정리하고 나니 질문이 조금 더 또렷해졌다.

## 참고문헌

1. J. Hong, *Surgical Navigation: Image-guided Surgery with Virtual and Augmented Reality*, ver. 0.1, DGIST, 2021.
2. J. B. West and C. R. Maurer, Jr., "Designing optically tracked instruments for image-guided surgery," *IEEE Transactions on Medical Imaging*, vol. 23, no. 5, pp. 533–545, 2004, doi: [10.1109/TMI.2004.825614](https://doi.org/10.1109/TMI.2004.825614).
