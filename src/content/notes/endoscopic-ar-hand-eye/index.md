---
title: 내시경 증강현실의 hand-eye 보정
description: 긴 내시경을 보정할 때 내시경 대신 보정판을 움직이는 이유와 그때 생기는 식, 보정과 정합을 한꺼번에 푸는 방법을 정리한다.
date: 2026-12-25 09:00:00 +0900
type: Technical Deep Dive
category: 3D 비전
tags: [hand-eye, 내시경, 증강현실, 카메라보정, 수술내비게이션]
series: 수술 내비게이션을 위한 컴퓨터 비전
seriesOrder: 11
draft: true
math: true
---

[앞 글](/blog/posts/hand-eye-calibration/)에서 마커와 카메라 사이의 변환 $X$를 구하려면 여러 축으로 크게 돌려야 한다고 했다. 로봇이라면 어렵지 않다. 팔에 움직일 각도를 알려 주면 된다.

내시경은 사람이 손에 든다. 게다가 길다. 카메라는 몸속에 들어가는 끝에 있고, 마커는 몸 밖에 남는 손잡이에 붙는다. 보정판을 화면에 담은 채 크게 기울이기가 쉽지 않다.

- 내시경 대신 보정판을 움직이면 무엇이 좋아지나
- 모르는 변환이 하나 더 생기는데 어떻게 푸나
- 보정도 정합도 잘됐는데 왜 화면의 그림이 어긋나나

## 긴 막대를 흔드는 일

낚싯대 끝으로 바닥의 동전을 가리킨다고 하자. 끝을 동전에 둔 채 낚싯대를 20° 기울이려면 손은 크게 움직여야 한다. 반대로 낚싯대를 가만히 두고 동전을 20° 기울이는 것은 손가락으로 할 수 있다. 낚싯대에서 본 동전의 모습은 두 경우가 같다.

<div class="fig3d" data-scene="scope-or-board">

![왼쪽은 긴 내시경을 네 방향으로 기울인 모습이고 마커가 크게 벌어져 있다. 오른쪽은 내시경을 세워 두고 작은 보정판을 기울인 모습이고 마커가 거의 움직이지 않는다](./endoscopic-ar-hand-eye.webp)

</div>

*그림. 카메라에서 보정판까지 100 mm, 카메라에서 마커까지 300 mm, 보정판에서 마커까지 60 mm로 그렸다. 초록 선이 마커가 간 거리다.*

카메라가 보는 것은 양쪽이 똑같다. 기울기를 20°로 하면 왼쪽 마커는 274 mm를 가고 오른쪽 마커는 41 mm만 간다. 이 차이가 왜 중요할까.

**추적기의 오차는 자리마다 다르다.** [여덟 번째 글](/blog/posts/stereo-geometry-optical-tracking/)에서 보았듯이 멀수록, 또 깊이 방향으로 더 크게 틀린다. 마커가 넓은 범위를 돌아다니면 자리마다 다른 오차가 섞인다.

**손이 떨린다.** 긴 물건을 기울인 채로 들고 있으면 끝이 떨린다. 내시경을 세워 두면 이 문제가 없다.

**마커가 보여야 한다.** 크게 기울이면 마커가 추적기를 등지거나 측정 범위를 벗어난다.

내시경을 움직이는 방법과 보정판을 움직이는 방법을 실제로 견준 연구에서도 보정판을 움직이는 쪽이 더 정확했다. 연구팀은 추적기의 오차가 측정 범위 안에서 고르지 않은 것과 내시경을 든 손의 떨림을 까닭으로 꼽았다[2].

## 고리에 변이 하나 늘어난다

보정판이 움직이면 추적기가 보정판도 따라가야 한다. 보정판에 마커를 하나 더 붙인다. 그러면 모르는 변환이 또 생긴다. 보정판에 붙인 마커와 보정판의 무늬 사이의 변환이다. $Z$라고 하자.

![추적기에서 내시경 마커와 보정판 마커로 잰 변환 A와 C, 카메라와 보정판 사이의 B를 실선으로, 구할 변환 X와 Z를 점선으로 그린 고리](./loop.svg)

*그림. 화살표는 출발 좌표계에서 도착 좌표계로 그렸다.*

카메라에서 추적기로 가는 두 길이 같다는 것이 식이다[1].

$$
A_i\, X = C_i\, Z\, B_i
$$

| 기호 | 뜻 | 어떻게 아나 |
|---|---|---|
| $A_i$ | $T_{\text{tracker}\leftarrow\text{marker}}$ (내시경) | 추적기가 잰다 |
| $C_i$ | $T_{\text{tracker}\leftarrow\text{marker}}$ (보정판) | 추적기가 잰다 |
| $B_i$ | $T_{\text{board}\leftarrow\text{camera}}$ | 사진에서 구한다 |
| $X$ | $T_{\text{marker}\leftarrow\text{camera}}$ | **구할 것** |
| $Z$ | $T_{\text{marker}\leftarrow\text{board}}$ | 모른다. 덤으로 나온다 |

앞 글의 $AX=YB$와 견주어 보자. $Y$가 있던 자리에 $C_iZ$가 들어갔다. 보정판이 가만히 있을 때는 추적기에서 본 보정판의 자리가 하나의 값 $Y$였는데, 이제는 움직이므로 움직이는 부분 $C_i$와 변하지 않는 부분 $Z$로 나눈 것이다.

## 어느 쪽부터 푸나

모르는 것이 둘이니 푸는 순서를 고를 수 있다[1][3].

| 방법 | 하는 일 |
|---|---|
| 직접 | $Z$를 지우고 $X$만 구한다 |
| 동시 | $X$와 $Z$를 한꺼번에 구한다 |
| 순차 | $Z$를 먼저 구하고, 그것으로 $X$를 구한다 |

**직접**은 $C_i^{-1}A_i$를 한 덩어리로 보는 것이다. 그러면 $AX=YB$와 같은 꼴이 되고, 두 위치의 식을 나누면 $Z$가 사라져 $AX=XB$가 된다.

**순차**는 내시경이 가만히 있다는 사실을 쓴다. 카메라도 가만히 있으니 $C_i Z B_i$는 $i$가 바뀌어도 같은 값이다. 이 식에는 $X$가 없다. 여기서 $Z$를 먼저 구한다. $Z$를 알고 나면 $X$는 곱셈으로 나온다.

$$
X = A_i^{-1}\, C_i\, Z\, B_i
$$

사진마다 $X$가 하나씩 나오니 평균을 낸다.

세 방법은 잰 값에 오차가 없으면 같은 답을 준다. 오차가 있으면 다르다. 여러 방법을 견준 연구에서는 카메라에서 마커까지가 보정판에서 마커까지보다 **멀 때** 순차가 가장 좋았다[3]. 내시경이 바로 그런 경우다.

까닭은 지렛대의 길이로 짐작할 수 있다. 회전이 조금 틀리면 멀리 있는 것일수록 크게 벗어난다. 직접 방법은 마커의 작은 회전 오차에 300 mm짜리 지렛대를 물린 채 $X$의 이동을 연립해서 푼다. 순차 방법은 60 mm짜리 $Z$를 먼저 풀고, 긴 쪽은 곱셈과 평균으로만 다룬다.

### Z를 미리 재어 둘 수도 있다

보정판의 모서리는 눈에 보인다. 추적되는 프로브로 모서리를 여러 개 짚으면, 판의 좌표와 마커의 좌표로 짝이 되는 점들이 생긴다. [두 번째 글](/blog/posts/point-based-rigid-registration/)의 점 기반 정합으로 $Z$를 바로 구할 수 있다[1]. 카메라의 원점은 짚을 수 없지만 보정판의 모서리는 짚을 수 있기 때문이다. **잴 수 없는 $X$를, 잴 수 있는 $Z$로 옮겨 놓은 셈이다.**

## 얼마나 달라지나

그림과 같은 치수로 계산했다. 추적기와 카메라가 잰 자세를 0.1°와 0.1~0.2 mm씩 흔들었고, 열두 방향으로 기울였다.

| 움직인 것 | 기울기 | 마커가 간 거리 (mm) | $X$의 이동 오차 (mm) | 100 mm 앞의 오차 (mm) |
|---|---|---|---|---|
| 내시경 | 10° | 139 | 1.50 | 1.27 |
| 내시경 | 20° | 274 | 0.80 | 0.70 |
| 보정판, 직접 | 20° | 41 | 0.88 | 0.76 |
| 보정판, 순차 | 20° | 41 | 0.65 | 0.54 |
| 보정판, 순차 | 40° | 77 | 0.40 | 0.38 |

같은 20°끼리 견주면 내시경과 보정판의 차이가 크지 않다. 보정판을 움직이고 직접 풀면 오히려 조금 나쁘다. 마커를 하나 더 재야 해서 오차도 하나 더 들어오기 때문이다.

차이는 **얼마나 기울일 수 있느냐**에서 난다. 마커가 움직일 수 있는 범위가 140 mm라면 내시경은 10°가 한계다. 보정판은 40°를 기울여도 그 절반 남짓만 쓴다. 그때의 오차는 1.27 mm와 0.38 mm다. 이 계산에는 자리마다 다른 추적기 오차와 손 떨림을 넣지 않았다. 둘을 넣으면 차이는 더 벌어질 것이다.

## 따로 잘 맞춘 것을 곱하면

증강현실 화면을 그리려면 $X$ 말고도 필요한 것이 있다. CT와 환자를 맞추는 정합이다. 보통은 둘을 따로 한다. 정합은 프로브로 점을 짚어서, hand-eye는 보정판을 보면서.

각각은 자기 조건에서 가장 좋은 답이다. 그런데 화면에는 둘을 **곱한 것**이 나온다. 정합의 작은 회전 오차는 hand-eye의 이동을 만나 커지고, 그 위에 추적기의 오차가 또 얹힌다. 각자 100점을 받은 둘을 이어 붙였는데 이음매가 벌어지는 것이다.

그렇다면 처음부터 화면에 그려지는 조건에서 둘을 함께 구하면 어떨까[4]. 변환의 고리를 다시 그려 보자. 보정판을 환자로 바꾸면 된다.

$$
\begin{aligned}
A\,X &= Y\,B \\[4pt]
A &= T_{\text{patient}\leftarrow\text{marker}}, &
X &= T_{\text{marker}\leftarrow\text{camera}} \\
Y &= T_{\text{patient}\leftarrow\text{image}}, &
B &= T_{\text{image}\leftarrow\text{camera}}
\end{aligned}
$$

양쪽 모두 카메라에서 환자로 가는 변환이고, 앞 글의 $AX=YB$와 같은 식이다. 앞 글에서는 $Y$가 버리는 값이었는데 여기서는 **$Y$가 바로 정합**이다. 식 하나를 풀면 hand-eye와 정합이 함께 나온다.

$A$는 추적기가 잰다. $B$는 내시경 사진에서 구한다. CT에도 보이고 내시경에도 보이는 표지를 여러 개 붙여 두면, CT에서의 위치와 사진에서의 픽셀이 짝이 된다. 위치를 아는 점들이 찍힌 사진 한 장에서 카메라의 자세를 구하는 문제를 PnP라고 한다. [일곱 번째 글](/blog/posts/camera-calibration/)의 보정과 같은 식인데 카메라의 속 $K$를 이미 안다는 점만 다르다. 모르는 것이 여섯 개뿐이라 점 세 개면 답이 몇 개로 좁혀지고, 하나 더 있으면 가릴 수 있다.

이 방법을 제안한 연구는 모형 실험에서 따로 하는 방법보다 화면의 그림이 유의하게 더 정확했다고 보고했다[4]. 공짜는 아니다. 내시경에 표지가 여러 개 보이는 자리가 있어야 한다.

## 수술 내비게이션에서는

**보정판의 마커는 판에 바짝 붙인다.** 뒤의 코드에서 보듯이 60 mm이던 거리가 300 mm가 되면 오차가 0.65 mm에서 1.08 mm로 커진다. 내시경의 마커는 옮길 수 없지만 보정판의 마커는 마음대로 붙일 수 있다.

**내시경은 손에 들지 말고 세워 둔다.** 거치대에 고정하고 보정판만 손으로 기울인다. 순차 방법은 내시경이 가만히 있다고 놓고 푸는 것이라, 움직이면 식이 맞지 않는다.

**추적기 가까이에서 한다.** 보정판과 내시경을 추적기에 되도록 가까이 두는 편이 좋다[2].

**마지막 확인은 화면에서 한다.** $X$의 오차와 정합의 오차를 따로 적어 두는 것만으로는 화면이 얼마나 어긋날지 알 수 없다. 위치를 아는 점을 화면에 겹쳐 그려 보아야 한다.

## 코드로 확인하기

앞의 표를 만든 코드다. `turn`, `axis`, `rigid`는 앞 글과 같은 함수이고, `solve`는 앞 글의 $AX=XB$ 풀이다. 코드의 `B`는 사진에서 바로 나오는 카메라 ← 보정판이라 글의 $B$와 방향이 반대다.

```python
import numpy as np
inv, norm = np.linalg.inv, np.linalg.norm

def turn(w):
    """벡터 w의 방향을 축으로 |w| 라디안 도는 회전"""
    a = max(norm(w), 1e-12)
    x, y, z = np.asarray(w) / a
    S = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * S + (1 - np.cos(a)) * S @ S

def axis(R):
    """turn의 반대"""
    D = R - R.T
    v = np.array([D[2, 1], D[0, 2], D[1, 0]])
    s = max(norm(v) / 2, 1e-12)
    return v / (2 * s) * np.arctan2(s, (np.trace(R) - 1) / 2)

def rigid(R, t):
    return np.vstack([np.column_stack([R, t]), [0, 0, 0, 1]])

def nearest(M):
    """M에 가장 가까운 회전 행렬"""
    U, _, Vt = np.linalg.svd(M)
    return U @ np.diag([1, 1, np.linalg.det(U @ Vt)]) @ Vt

def solve(P, Q):
    """P_i X Q_i가 모든 i에서 같아지는 X. 앞 글의 AX = XB다"""
    pairs = [(i, j) for j in range(len(P)) for i in range(j)]
    As = [inv(P[i]) @ P[j] for i, j in pairs]
    Bs = [Q[i] @ inv(Q[j]) for i, j in pairs]
    R = nearest(sum(np.outer(axis(A[:3, :3]), axis(B[:3, :3]))
                    for A, B in zip(As, Bs)))
    M = np.vstack([A[:3, :3] - np.eye(3) for A in As])
    v = np.hstack([R @ B[:3, 3] - A[:3, 3] for A, B in zip(As, Bs)])
    return rigid(R, np.linalg.lstsq(M, v, rcond=None)[0])

def direct(A, C, B):
    return solve([inv(c) @ a for a, c in zip(A, C)], B)

def sequential(A, C, B):
    Z = solve(C, [inv(b) for b in B])  # 짧은 쪽을 먼저 푼다
    Xs = [inv(a) @ c @ Z @ inv(b) for a, c, b in zip(A, C, B)]
    return rigid(nearest(sum(T[:3, :3] for T in Xs)),
                 np.mean([T[:3, 3] for T in Xs], axis=0))

def shake(rng, mm):
    """재는 동안 생기는 작은 흔들림. 회전은 0.1도"""
    return rigid(turn(rng.normal(0, np.radians(0.1), 3)),
                 rng.normal(0, mm, 3))

def test(move, tilt, how, x=300, z=60, n=12, trials=300):
    """x는 카메라에서, z는 보정판에서 마커까지의 거리 (mm)"""
    R, S = turn([0.1, -0.4, 0.2]), turn([0.3, 0.2, 1.0])
    X, Z = rigid(R, R @ [0, 0, x]), rigid(S, S @ [-z, 0, 0])
    Y = rigid(turn([1.2, 0.3, -0.5]), [60, -200, 1500])
    way = np.arange(n) * 2 * np.pi / n
    tilts = np.radians(tilt) * np.array([np.cos(way), np.sin(way),
                                         0 * way])
    B = [rigid(turn(w), [0, 0, 100]) for w in tilts.T]  # 카메라<-판
    if move == "내시경":
        A, C = [Y @ inv(b) @ inv(X) for b in B], [Y @ inv(Z)] * n
    else:
        still = Y @ rigid(np.eye(3), [0, 0, -100])  # 추적기<-카메라
        A, C = [still @ inv(X)] * n, [still @ b @ inv(Z) for b in B]
    p = np.array([T[:3, 3] for T in (A if move == "내시경" else C)])
    rng, e = np.random.default_rng(0), []
    for _ in range(trials):
        a, c = [[T @ shake(rng, 0.1) for T in Ts] for Ts in (A, C)]
        b = [T @ shake(rng, 0.2) for T in B]
        E = solve(a, b) if move == "내시경" else how(a, c, b)
        e.append([norm(E[:3, 3] - X[:3, 3]),
                  norm((E - X) @ [0, 0, 100, 1])])
    travel = norm(p[:, None] - p[None], axis=-1).max()
    return travel, *np.sqrt(np.mean(np.square(e), axis=0))

print("움직인 것    기울기  마커가 간 거리  X의 이동  100 mm 앞")
for move, tilt, how, name in [
        ("내시경", 10, None, "     "),
        ("내시경", 20, None, "     "),
        ("보정판", 20, direct, " 직접"),
        ("보정판", 20, sequential, " 순차"),
        ("보정판", 40, sequential, " 순차")]:
    print("{}{} {:5d}° {:13.0f} {:10.2f} {:10.2f}".format(
        move, name, tilt, *test(move, tilt, how)))
```

```text
움직인 것    기울기  마커가 간 거리  X의 이동  100 mm 앞
내시경         10°           139       1.50       1.27
내시경         20°           274       0.80       0.70
보정판 직접    20°            41       0.88       0.76
보정판 순차    20°            41       0.65       0.54
보정판 순차    40°            77       0.40       0.38
```

마커를 붙인 거리를 바꾸어 본다. 보정판을 20° 기울였을 때 $X$의 이동 오차다.

```python
print("카메라~마커  보정판~마커   직접   순차 (mm)")
for x in (60, 300):
    for z in (60, 300):
        e = [test("보정판", 20, how, x, z)[1]
             for how in (direct, sequential)]
        print("{:8d} {:12d} {:9.2f} {:6.2f}".format(x, z, *e))
```

```text
카메라~마커  보정판~마커   직접   순차 (mm)
      60           60      0.73   0.61
      60          300      1.16   1.06
     300           60      0.88   0.65
     300          300      1.26   1.08
```

순차의 이득은 카메라 쪽이 길고 보정판 쪽이 짧은 셋째 줄에서 가장 크다.

## 남은 질문

열한 편에 걸쳐 변환을 하나씩 구했다. 정합은 CT와 환자를, 추적기는 환자와 내시경을, hand-eye는 마커와 카메라를, 카메라 모델은 공간과 픽셀을 이어 준다.

이제 모두 곱해서 CT의 점 하나를 화면에 올릴 차례다. 변환마다 조금씩 틀렸다면 화면에서는 얼마나 어긋날까. 어느 것을 먼저 줄여야 할까. 마지막 글에서 다룬다.

## 참고문헌

1. J. Hong, *Surgical Navigation: Image-guided Surgery with Virtual and Augmented Reality*, ver. 0.1, DGIST, 2021.
2. S. Lee, H. Lee, H. Choi, S. Jeon, and J. Hong, "Effective calibration of an endoscope to an optical tracking system for medical augmented reality," *Cogent Engineering*, vol. 4, no. 1, art. 1359955, 2017, doi: [10.1080/23311916.2017.1359955](https://doi.org/10.1080/23311916.2017.1359955).
3. S. Lee, H. Lee, H. Choi, S. Jeon, H. Ha, and J. Hong, "Comparative study of hand–eye calibration methods for augmented reality using an endoscope," *Journal of Electronic Imaging*, vol. 27, no. 4, art. 043017, 2018, doi: [10.1117/1.JEI.27.4.043017](https://doi.org/10.1117/1.jei.27.4.043017).
4. S. Lee, S. Shim, H.-G. Ha, H. Lee, and J. Hong, "Simultaneous optimization of patient–image registration and hand–eye calibration for accurate augmented reality in surgery," *IEEE Transactions on Biomedical Engineering*, vol. 67, no. 9, pp. 2669–2682, 2020, doi: [10.1109/TBME.2020.2967802](https://doi.org/10.1109/tbme.2020.2967802).
