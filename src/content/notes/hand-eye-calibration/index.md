---
title: 'Hand-eye 보정: AX=XB와 AX=YB'
description: 자로 잴 수 없는 마커와 카메라 사이의 변환을 움직임으로 구하는 원리, 어떤 움직임이 필요한지, 왜 크게 돌려야 하는지를 정리한다.
date: 2026-12-24 09:00:00 +0900
type: Technical Deep Dive
category: 3D 비전
tags: [hand-eye, AX=XB, 카메라보정, 좌표변환, 수술내비게이션]
series: 수술 내비게이션을 위한 컴퓨터 비전
seriesOrder: 10
draft: true
math: true
---

내시경 화면 위에 CT에서 찾은 신경의 위치를 겹쳐 그리고 싶다. 그러려면 내시경 속 카메라가 어디서 어디를 보고 있는지 알아야 한다. 추적기는 내시경 손잡이에 붙인 **마커**의 위치를 알려 준다. 알고 싶은 것은 긴 막대 끝에 있는 **카메라**의 위치다.

마커와 카메라는 한 물건에 단단히 붙어 있다. 둘 사이의 변환은 변하지 않으니 한 번만 알아 두면 된다. 문제는 잴 수가 없다는 것이다. 카메라 좌표계의 원점은 렌즈 안쪽 어딘가에 있는 계산상의 점이고, 축의 방향은 눈에 보이지 않는다. 자를 댈 곳이 없다.

- 잴 수 없는 변환을 왜 움직여서 구하나
- 어떻게 움직여야 구해지나
- AX=XB와 AX=YB는 무엇이 다른가

## 손과 눈

이 문제는 로봇에서 먼저 나왔다. 로봇 팔 끝에 카메라를 달면, 로봇은 자기 **손**이 어디 있는지 알고 카메라는 **눈**에 무엇이 보이는지 안다. 눈에 보이는 것을 손으로 잡으려면 손과 눈 사이의 변환이 필요하다. 그래서 hand-eye 보정이라고 부른다[1]. 1989년에 나온 Shiu와 Ahmad[2], Tsai와 Lenz[3]의 방법이 고전으로 꼽힌다. 내시경에서는 마커가 손이고 카메라가 눈이다.

구하려는 것을 $X$라고 하자.

$$
X = T_{\text{marker}\leftarrow\text{camera}}
$$

## 돌려 보면 길이가 드러난다

눈을 감고 긴 막대를 쥐었다고 하자. 가만히 들고만 있으면 막대 끝이 어디 있는지 알기 어렵다. 막대를 들고 옆으로 한 걸음 걸어도 마찬가지다. 손이 1 m 가면 끝도 1 m 간다. 이번에는 손목을 돌려 본다. 손은 제자리인데 끝은 크게 움직인다. 같은 각도라도 **막대가 길수록 더 멀리** 간다. 끝이 움직인 거리를 알면 막대의 길이가 나온다.

아래 그림에서 해 보자. 내시경 하나를 두 위치에 놓았다. 바둑판은 움직이지 않는다.

<div class="fig3d" data-scene="hand-eye-loop">

![마커와 카메라가 붙은 내시경을 두 위치에 그렸다. 두 마커를 잇는 A, 두 카메라를 잇는 B, 내시경마다 하나씩 있는 X가 네 변짜리 고리를 이룬다](./hand-eye-calibration.webp)

</div>

*그림. 마커에서 카메라까지 150 mm로 그렸다. 초록 선은 마커의 움직임 A와 카메라의 움직임 B이다.*

- **돌리기를 0°로 하면** 마커와 카메라가 간 거리가 똑같다. 둘이 얼마나 떨어져 있는지 알 수 없다.
- **옮기기를 0 mm로 하고 돌리면** 마커는 제자리인데 카메라만 간다. 이 거리에 150 mm가 들어 있다.
- **돌아간 각은 늘 같다.** 한 물건에 붙어 있으니 당연하다.

마커의 움직임은 추적기가 잰다. 카메라의 움직임은 바둑판을 보고 [일곱 번째 글](/blog/posts/camera-calibration/)의 방법으로 구한다. 두 움직임을 견주면 $X$가 나온다. **잴 수 없는 것을 움직임의 차이로 바꾸어 재는 것**이 hand-eye 보정의 전부다.

## 고리를 식으로: AX = XB

그림의 네 변이 식이다. 위치 2의 카메라에서 위치 1의 마커로 가는 길이 둘 있다.

- 위치 2의 마커를 거쳐 간다. 먼저 $X$, 그다음 $A$.
- 위치 1의 카메라를 거쳐 간다. 먼저 $B$, 그다음 $X$.

어느 길로 가도 도착하는 곳은 같다.

$$
A X = X B
$$

$A$와 $B$는 잰 값으로 만든다.

$$
\begin{aligned}
A &= T_{\text{tracker}\leftarrow\text{marker}_1}^{-1}\; T_{\text{tracker}\leftarrow\text{marker}_2} \\
B &= T_{\text{camera}_1\leftarrow\text{board}}\; T_{\text{camera}_2\leftarrow\text{board}}^{-1}
\end{aligned}
$$

$X$가 양쪽에 끼어 있어서 나누어 없앨 수가 없다. 변환은 [곱하는 순서](/blog/posts/surgical-navigation-coordinate-frames/)를 바꿀 수 없기 때문이다. 대신 회전과 이동으로 나누면 쉬운 문제 두 개가 된다.

### 회전: 축을 맞춘다

회전만 뽑으면 $R_A R_X = R_X R_B$다. 이 식이 하는 말은 단순하다. 같은 움직임을 마커의 눈으로 보면 축 $a$ 둘레의 회전이고, 카메라의 눈으로 보면 축 $b$ 둘레의 회전이다. 두 축은 같은 축을 다른 좌표계에서 적은 것이다.

$$
a = R_X\, b
$$

움직일 때마다 짝이 되는 화살표가 한 쌍씩 생긴다. 화살표들을 가장 잘 겹치는 회전을 찾으면 된다. [두 번째 글](/blog/posts/point-based-rigid-registration/)에서 중심을 맞춘 점들로 하던 일과 똑같고, 같은 SVD로 풀린다. 회전축으로 보는 이 풀이는 Park과 Martin이 정리했다[4].

### 이동: 일차식이다

회전을 알고 나면 이동은 일차식이다.

$$
(R_A - I)\, t_X = R_X t_B - t_A
$$

움직임마다 식이 세 개씩 생기니 모두 쌓아서 최소제곱으로 푼다.

## 어떻게 움직여야 하나

식이 세 개인데 모르는 것도 셋이니 한 번 움직이면 될 것 같다. 그렇지 않다.

$R_A - I$에 회전축 방향의 화살표를 곱하면 0이 된다. 축 위의 점은 돌려도 제자리에 있기 때문이다. **돌린 축의 방향으로 얼마나 떨어져 있는지는 그 회전으로 알 수 없다.** 막대를 길이 방향의 축으로 팽이처럼 돌리면 끝이 움직이지 않는 것과 같다. 회전도 마찬가지다. 화살표 한 쌍을 겹쳐 놓고도 그 화살표를 축으로 여전히 돌릴 수 있다.

정리하면 한 번의 움직임 뒤에는 회전 하나와 이동 하나가 정해지지 않고 남는다[2]. 축의 방향이 다른 움직임이 하나 더 있어야 한다.

| 움직임 | $X$의 여섯 숫자 가운데 정해지는 것 |
|---|---|
| 세 방향으로 옮기기만 한다 | 3개 (회전만) |
| 한 축으로 한 번 돌린다 | 4개 |
| 같은 축으로 여러 번 돌린다 | 5개 |
| 서로 다른 두 축으로 돌린다 | **6개** |

같은 축으로는 아무리 여러 번 돌려도 축 방향의 거리 하나가 끝까지 남는다. 최소 조건은 **평행하지 않은 두 축으로 두 번 움직이는 것**이고, 위치로 세면 세 곳이다[5].

## 크게 돌릴수록 좋다

조건을 채웠다고 정확한 것은 아니다. 회전이 작으면 $R_A - I$가 0에 가까워서 잰 값의 작은 흔들림이 크게 번진다.

보정판을 100 mm 앞에 두고 여러 방향으로 기울여 보는 실험을 했다. 추적기와 카메라가 잰 자세를 0.1°와 0.1~0.2 mm씩 흔들었다.

| 기울기 | 위치 수 | 회전 오차 (°) | 이동 오차 (mm) | 100 mm 앞의 오차 (mm) |
|---|---|---|---|---|
| 5° | 8 | 1.30 | 3.43 | 2.71 |
| 10° | 8 | 0.65 | 1.72 | 1.37 |
| 20° | 8 | 0.33 | 0.88 | 0.72 |
| 40° | 8 | 0.17 | 0.48 | 0.43 |
| 20° | 3 | 0.53 | 1.41 | 1.16 |
| 20° | 20 | 0.21 | 0.55 | 0.45 |

기울기를 두 배로 하면 오차가 거의 절반이 된다. 위치를 8곳에서 20곳으로 늘려도 비슷한 효과를 얻는다. **많이 찍기보다 크게 돌리기가 먼저다.**

마지막 열을 따로 적은 까닭이 있다. 회전이 0.5° 틀리면 100 mm 앞에서는 0.9 mm가 벗어난다. 화면에 겹쳐 그린 그림에는 이동 오차와 회전 오차가 함께 나타난다. 표에서 이 값이 이동 오차보다 작은 것은 보정판이 있던 100 mm 부근에서 둘이 조금 상쇄되기 때문이다. 그보다 가깝거나 멀어지면 다시 커진다. **쓰는 거리에서 보정하는 편이 낫다.**

## 하나를 없애지 않으면: AX = YB

$AX=XB$는 두 위치의 차이를 쓴다. 차이를 내기 전의 식은 이렇다.

$$
\underbrace{T_{\text{tracker}\leftarrow\text{marker}}}_{A}\; X =
\underbrace{T_{\text{tracker}\leftarrow\text{board}}}_{Y}\;
\underbrace{T_{\text{board}\leftarrow\text{camera}}}_{B}
$$

양쪽 모두 카메라에서 추적기로 가는 변환이다. 왼쪽은 마커를, 오른쪽은 보정판을 거친다. 이번에는 모르는 것이 둘이다. $X$ 말고도, 추적기가 볼 때 보정판이 어디에 있는지를 나타내는 $Y$를 모른다. 두 위치의 식을 나누어 $Y$를 지운 것이 앞의 $AX=XB$다. 같은 글자를 쓰지만 $A$와 $B$의 뜻이 다르니 주의한다. 여기서는 움직임이 아니라 **자세 그 자체**다.

| | AX = XB | AX = YB |
|---|---|---|
| $A$, $B$ | 두 위치 사이의 움직임 | 한 위치의 자세 |
| 구하는 것 | $X$ | $X$와 $Y$ |
| 좋은 점 | 모르는 것이 하나다 | 잰 자세를 그대로 쓴다. $Y$로 검산할 수 있다 |

필요한 움직임의 조건은 같다. $Y$까지 함께 구하는 방법은 Dornaika와 Horaud[6], Shah[7] 등이 내놓았다. Shah의 방법은 행렬의 곱을 크로네커 곱으로 펼쳐서 일차식으로 만든다.

### 나누어 풀까, 함께 풀까

회전을 먼저 풀고 이동을 풀면 쉽다. 대신 **회전의 오차가 이동으로 넘어간다**[1][6]. 처음부터 함께 풀면 넘어갈 일이 없지만, 각도의 오차와 mm의 오차를 어떤 비율로 더할지 정해야 한다[1]. 여러 방법을 견준 연구들은 회전과 이동을 함께 다듬는 비선형 최적화가 잡음에 가장 안정적이라고 보고했다[5][6]. 식을 풀어 얻은 답을 출발점으로 쓰고 다듬는 순서는 카메라 보정과 같다.

## 수술 내비게이션에서는

**회전각을 먼저 견준다.** $A$와 $B$의 회전각은 같아야 한다. 움직임마다 두 각을 견주면 잘못 잰 위치를 풀기 전에 찾아낼 수 있다. 추적기와 카메라의 시각이 어긋났거나 마커가 흔들렸다면 여기서 드러난다.

**멈추고 잰다.** 추적기와 카메라는 따로 움직이는 장치다. 손에 들고 움직이는 동안 재면 둘이 서로 다른 순간을 본다.

**다시 끼우면 다시 한다.** $X$가 일정하다는 것이 모든 식의 바탕이다. 마커를 떼었다 붙이거나 카메라 헤드를 돌려 끼우면 $X$가 달라진다.

**작은 오차가 아니라 쓰는 곳의 오차를 본다.** 식이 얼마나 잘 맞는지보다, 보정에 쓰지 않은 점을 화면에 그려 보고 얼마나 어긋나는지 재는 편이 낫다.

## 코드로 확인하기

앞의 표를 만든 코드다. 기울기와 위치 수를 바꾸며 300번씩 되풀이했다.

```python
import numpy as np

def turn(w):
    """벡터 w의 방향을 축으로 |w| 라디안 도는 회전"""
    a = np.linalg.norm(w)
    if a < 1e-12:
        return np.eye(3)
    x, y, z = w / a
    S = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * S + (1 - np.cos(a)) * S @ S

def axis(R):
    """회전 행렬의 축에 회전각을 곱한 벡터. turn의 반대다"""
    D = R - R.T
    v = np.array([D[2, 1], D[0, 2], D[1, 0]])
    s, c = np.linalg.norm(v) / 2, (np.trace(R) - 1) / 2
    return v / 2 if s < 1e-9 else v / (2 * s) * np.arctan2(s, c)

def rigid(R, t):
    return np.vstack([np.column_stack([R, t]), [0, 0, 0, 1]])

def hand_eye(As, Bs):
    """AX = XB를 회전, 이동의 순서로 푼다"""
    a = np.array([axis(A[:3, :3]) for A in As])
    b = np.array([axis(B[:3, :3]) for B in Bs])
    U, _, Vt = np.linalg.svd(b.T @ a)  # 두 번째 글의 풀이 그대로
    D = np.diag([1, 1, np.linalg.det(Vt.T @ U.T)])
    R = Vt.T @ D @ U.T
    M = np.vstack([A[:3, :3] - np.eye(3) for A in As])
    v = np.hstack([R @ B[:3, 3] - A[:3, 3] for A, B in zip(As, Bs)])
    return rigid(R, np.linalg.lstsq(M, v, rcond=None)[0])

inv = np.linalg.inv
X = rigid(turn(np.array([0.1, -0.4, 0.2])), [12, -8, 180])
Y = rigid(turn(np.array([1.2, 0.3, -0.5])), [60, -200, 1500])

def shake(rng, mm):
    """재는 동안 생기는 작은 흔들림. 회전은 0.1도"""
    return rigid(turn(rng.normal(0, np.radians(0.1), 3)),
                 rng.normal(0, mm, 3))

def record(tilt, n, rng):
    """보정판을 n방향에서 tilt도 기울여 보며 잰 자세"""
    A, B = [], []
    for way in np.arange(n) * 2 * np.pi / n:
        w = np.radians(tilt) * np.array([np.cos(way), np.sin(way), 0])
        board = rigid(turn(w), [0, 0, 100])  # 카메라 <- 보정판
        marker = Y @ inv(board) @ inv(X)     # 추적기 <- 마커
        A.append(marker @ shake(rng, 0.1))
        B.append(board @ shake(rng, 0.2))
    return A, B

def test(tilt, n, trials=300):
    rng, e = np.random.default_rng(0), []
    for _ in range(trials):
        A, B = record(tilt, n, rng)
        pairs = [(i, j) for j in range(n) for i in range(j)]
        E = hand_eye([inv(A[i]) @ A[j] for i, j in pairs],
                     [B[i] @ inv(B[j]) for i, j in pairs])
        p = np.array([0, 0, 100, 1])  # 카메라 앞 100 mm
        w = axis(E[:3, :3].T @ X[:3, :3])
        e.append([np.degrees(np.linalg.norm(w)),
                  np.linalg.norm(E[:3, 3] - X[:3, 3]),
                  np.linalg.norm((E - X) @ p)])
    return np.sqrt(np.mean(np.square(e), axis=0))

print("기울기  자세  회전(도)  이동(mm)  100 mm 앞(mm)")
for tilt, n in [(5, 8), (10, 8), (20, 8), (40, 8), (20, 3), (20, 20)]:
    print("{:4d}° {:5d} {:9.2f} {:9.2f} {:11.2f}".format(
        tilt, n, *test(tilt, n)))
```

```text
기울기  자세  회전(도)  이동(mm)  100 mm 앞(mm)
   5°     8      1.30      3.43        2.71
  10°     8      0.65      1.72        1.37
  20°     8      0.33      0.88        0.72
  40°     8      0.17      0.48        0.43
  20°     3      0.53      1.41        1.16
  20°    20      0.21      0.55        0.45
```

이어서 움직임이 $X$의 숫자를 몇 개까지 정하는지 센다. $X$를 조금씩 바꾸었을 때 $AX$와 $XB$가 어긋나는지 본다. 어긋나지 않는 방향이 있으면 그만큼은 알 수 없다.

```python
def known(motions):
    """움직임 (회전 벡터, 이동)들이 X의 숫자를 몇 개 정하나"""
    As = [rigid(turn(np.radians(w)), t) for w, t in motions]
    Bs = [inv(X) @ A @ X for A in As]

    def gap(d):  # X를 d만큼 바꾸었을 때 AX와 XB의 차이
        Z = X @ rigid(turn(d[:3]), d[3:])
        return np.hstack([(A @ Z - Z @ B).ravel()
                          for A, B in zip(As, Bs)])

    J = [(gap(d) - gap(-d)) / 2e-4 for d in 1e-4 * np.eye(6)]
    return np.linalg.matrix_rank(np.array(J), tol=1e-3)

still = [0, 0, 0]
for name, motions in [
    ("세 방향으로 옮기기만 한다", [(still, [40, 0, 0]),
                        (still, [0, 40, 0]), (still, [0, 0, 40])]),
    ("한 축으로 한 번 돌린다", [([30, 0, 0], [5, 20, 10])]),
    ("같은 축으로 세 번 돌린다", [([30, 0, 0], [5, 20, 10]),
                       ([50, 0, 0], [0, 5, 30]),
                       ([-20, 0, 0], [8, -10, 0])]),
    ("서로 다른 두 축으로 돌린다", [([30, 0, 0], [5, 20, 10]),
                        ([0, 30, 0], [0, 5, 30])]),
]:
    print(f"{name}: {known(motions)}개")
```

```text
세 방향으로 옮기기만 한다: 3개
한 축으로 한 번 돌린다: 4개
같은 축으로 세 번 돌린다: 5개
서로 다른 두 축으로 돌린다: 6개
```

## 남은 질문

크게, 여러 축으로 돌려야 한다고 했다. 그런데 내시경은 길다. 마커는 손잡이에 있고 카메라는 긴 막대의 끝에 있다. 보정판을 화면에 담은 채 크게 기울이려면 손잡이가 아주 멀리 돌아가야 하고, 마커는 추적기의 시야에서 벗어난다.

내시경을 가만히 두고 **보정판을 움직이면** 어떨까. 다음 글에서 다룬다.

## 참고문헌

1. J. Hong, *Surgical Navigation: Image-guided Surgery with Virtual and Augmented Reality*, ver. 0.1, DGIST, 2021.
2. Y. C. Shiu and S. Ahmad, "Calibration of wrist-mounted robotic sensors by solving homogeneous transform equations of the form AX=XB," *IEEE Transactions on Robotics and Automation*, vol. 5, no. 1, pp. 16–29, 1989, doi: [10.1109/70.88014](https://doi.org/10.1109/70.88014).
3. R. Y. Tsai and R. K. Lenz, "A new technique for fully autonomous and efficient 3D robotics hand/eye calibration," *IEEE Transactions on Robotics and Automation*, vol. 5, no. 3, pp. 345–358, 1989, doi: [10.1109/70.34770](https://doi.org/10.1109/70.34770).
4. F. C. Park and B. J. Martin, "Robot sensor calibration: solving AX=XB on the Euclidean group," *IEEE Transactions on Robotics and Automation*, vol. 10, no. 5, pp. 717–721, 1994, doi: [10.1109/70.326576](https://doi.org/10.1109/70.326576).
5. R. Horaud and F. Dornaika, "Hand-eye calibration," *The International Journal of Robotics Research*, vol. 14, no. 3, pp. 195–210, 1995, doi: [10.1177/027836499501400301](https://doi.org/10.1177/027836499501400301).
6. F. Dornaika and R. Horaud, "Simultaneous robot-world and hand-eye calibration," *IEEE Transactions on Robotics and Automation*, vol. 14, no. 4, pp. 617–622, 1998, doi: [10.1109/70.704233](https://doi.org/10.1109/70.704233).
7. M. Shah, "Solving the robot-world/hand-eye calibration problem using the Kronecker product," *Journal of Mechanisms and Robotics*, vol. 5, no. 3, 2013, doi: [10.1115/1.4024473](https://doi.org/10.1115/1.4024473).
