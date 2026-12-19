---
title: "표면 정합: ICP"
description: 표지점 없이 얼굴 표면을 훑어 환자와 영상을 맞춘다. 짝을 모르는 채 되풀이하면 왜 맞아 가는지, 언제 엉뚱한 곳에서 멈추는지 정리한다.
date: 2026-12-22 09:00:00 +0900
type: Technical Deep Dive
category: 3D 비전
tags: [정합, ICP, 표면정합, 수술내비게이션, 3D-Vision]
series: 수술 내비게이션을 위한 컴퓨터 비전
seriesOrder: 4
math: true
---

[점 기반 정합](/blog/posts/point-based-rigid-registration/)에서는 영상의 1번 점이 환자의 1번 점이라는 것을 미리 알고 시작했다. 그러려면 CT를 찍기 전에 표지를 붙여 두어야 한다.

표지 없이 해 보자. 수술대에 누운 환자의 얼굴을 추적되는 도구로 훑으면 점 수백 개를 얻는다. CT에서는 얼굴의 표면을 뽑아낼 수 있다. 두 모양은 같은 얼굴이니 겹칠 수 있어야 한다. 그런데 훑은 점 하나하나가 CT 표면의 어디에 해당하는지는 아무도 모른다.

- 짝을 모르는데 어떻게 맞추나
- 되풀이하면 왜 맞아 가나. 언제 엉뚱한 곳에서 멈추나
- 표면에 잘 붙었으면 맞은 것인가
- 얼굴의 어디를 훑어야 하나

## 모르는 것이 서로 물려 있다

짝을 알면 변환을 구할 수 있다. 두 번째 글에서 한 일이다. 거꾸로 변환을 알면 짝을 알 수 있다. 점을 옮겨 놓고 가장 가까운 표면의 점을 고르면 된다. 둘 다 모르는 것이 문제다.

이럴 때 쓰는 요령이 있다. **하나를 대충 정하고, 번갈아 고친다.** 눈을 감고 가면을 쓰는 일과 비슷하다. 얼굴에 대충 대고, 닿는 느낌에 맞추어 조금 움직이고, 다시 느껴 보고 또 움직인다. 처음에 어디가 어디에 닿아야 하는지 몰라도 코가 코 자리에 들어간다.

이 방법이 ICP(Iterative Closest Point)다. 1992년에 Besl과 McKay[2], Chen과 Medioni[3]가 각각 발표했다. 순서는 셋뿐이다.

1. **짝짓기.** 훑은 점마다 가장 가까운 표면의 점을 짝으로 삼는다.
2. **정합.** 그 짝이 맞다고 치고 회전과 이동을 구한다.
3. **옮기기.** 점을 옮기고 1번으로 돌아간다. 더 움직이지 않으면 멈춘다.

처음의 짝은 거의 다 틀렸다. 그래도 괜찮다. 틀린 짝들이 평균적으로 옳은 쪽을 가리키면 점들은 조금 나은 자리로 가고, 거기서 다시 지은 짝은 조금 덜 틀린다.

<div class="fig3d" data-scene="iterative-closest-point">

![CT에서 얻은 얼굴 표면과, 옆으로 30° 틀어진 채 놓인 훑은 점들. 점마다 가장 가까운 표면까지 선이 이어져 있다](./iterative-closest-point.webp)

</div>

*그림. 회색이 CT의 얼굴 표면, 초록이 훑은 점이다. 선은 그 순간의 짝을 잇는다. 얼굴은 식으로 만든 모양이다.*

- **30°에서 출발해 되풀이하면** 점들이 얼굴을 타고 돌아 들어간다. 열 번이면 표면까지 6.7 mm, 백 번이면 0.7 mm가 남는다.
- **75°에서 출발하면** 열 번쯤에서 멈추고, 아무리 되풀이해도 그대로다. 코가 뺨에 걸려 있다.

## 왜 멈추나

되풀이할 때마다 짝 사이의 거리를 제곱해 더한 값은 줄거나 그대로다. 늘어나는 일은 없다. 두 단계를 따로 보면 알 수 있다.

- 정합은 그 짝들의 거리 합을 가장 작게 만드는 변환을 고른다. 움직이지 않는 것도 선택지이므로 합이 늘 수 없다.
- 짝짓기는 점마다 더 가까운 상대가 있으면 바꾼다. 점마다 거리가 늘 수 없으니 합도 늘 수 없다.

줄기만 하는 값은 어딘가에서 멈춘다. 그래서 ICP는 언제나 수렴한다[2]. 안심이 되는 말 같지만, **어디에서** 멈추는지는 말하지 않는다.

안개 낀 산에서 내려오는 사람을 생각해 보자. 발밑의 기울기만 보고 낮은 쪽으로 한 걸음씩 간다. 언젠가는 더 내려갈 데가 없는 곳에 이른다. 그곳이 산 아래 마을일 수도 있고, 중턱의 움푹한 자리일 수도 있다. 어느 쪽인지는 출발한 곳이 정한다.

그래서 ICP에는 **처음 위치**가 필요하다. 수술 내비게이션에서는 눈꼬리나 코끝처럼 알아보기 쉬운 지점 서너 개를 짚어 점 기반 정합을 먼저 한다. 조금 부정확해도 된다. 산 아래 마을이 보이는 비탈에 내려놓기만 하면 나머지는 ICP가 한다. 출발점을 조금씩 바꾸어 여러 번 돌리고 가장 좋은 결과를 고르는 방법도 있다[4].

## 표면에 붙으려 하지 말고 미끄러지게

그림에서 30°를 되돌리는 데 백 번 가까이 걸렸다. 왜 이렇게 느릴까.

짝이 된 점까지 끌어당기기 때문이다. 점이 표면에 거의 붙으면, 가장 가까운 점은 바로 밑에 있는 점이다. 옆으로 가야 할 길이 멀어도 점들은 이미 짝 가까이에 있고, 서로를 제자리에 붙들어 둔다. 바닥에 자석으로 붙은 판을 옆으로 미는 것과 같다.

거리를 재는 방법을 바꾸면 풀린다. 짝이 된 점이 아니라, 그 점에서 표면에 접한 **평면**까지의 거리만 잰다.

![점-점은 훑은 점을 짝이 된 표면의 점까지 끌어당긴다. 점-평면은 접평면에 닿게만 하고 옆으로 움직이는 것은 막지 않는다](./two-distances.svg)

*그림. 점-점 거리와 점-평면 거리.*

짝이 된 점을 $q_i$, 거기서 표면에 수직인 방향을 $n_i$라고 하면 줄이려는 값은 이렇게 바뀐다.

$$
\sum_i \left\| R\,p_i + t - q_i \right\|^2
\ \longrightarrow\
\sum_i \left( (R\,p_i + t - q_i) \cdot n_i \right)^2
$$

$n_i$와 내적하면 수직 방향의 어긋남만 남는다. 옆으로 움직이는 데에는 벌점이 없으니 점들이 표면을 따라 미끄러진다. 얼굴의 여러 곳에서 수직 방향이 저마다 다르므로, 모든 점이 동시에 평면에 닿는 자리는 결국 하나로 좁혀진다.

이 식은 SVD로 한 번에 풀리지 않는다. 대신 한 번에 움직이는 각도가 작다고 보고 회전을 1차식으로 바꾸면 보통의 최소제곱이 된다. 어차피 되풀이하므로 한 번의 답이 조금 거칠어도 된다.

결과는 크게 다르다. 같은 30°를 점-점은 백 번 해도 2.7 mm 남기고, 점-평면은 열 번이면 끝난다. Rusinkiewicz와 Levoy도 여러 방식을 견주어 점-평면이 훨씬 빨리 수렴한다고 보고했다. 편평한 면에 얕은 홈이 있는 모양에서는 점-점이 아예 답에 이르지 못했다[4].

공짜는 아니다. 각도가 작다는 가정이 깨지는 먼 곳에서는 거리가 오히려 늘어날 수 있다. 앞 절에서 말한 "늘어나는 일은 없다"는 점-점에만 해당한다.

## 잘 붙었다고 맞은 것은 아니다

표면에 딱 붙은 정합을 보면 믿고 싶어진다. 그런데 ICP가 줄이는 것은 **가장 가까운 표면까지의 거리**다. **진짜 자리까지의 거리**가 아니다.

그림의 표에서 두 값을 견주어 볼 수 있다. 75°에서 멈춘 자리는 표면까지 10.0 mm인데, 진짜 자리까지는 76.7 mm다. 이 정도면 눈으로도 알아챈다. 더 위험한 것은 표면에는 아주 잘 붙었는데 옆으로 미끄러져 있는 경우다.

### 공은 어디로 돌려도 공이다

당구공의 표면을 훑어 점 천 개를 얻었다고 하자. 공의 중심은 정확히 알 수 있지만, 공이 얼마나 돌아가 있는지는 알 수 없다. 어떻게 돌려도 모든 점이 표면에 딱 붙는다. 원기둥이라면 축 둘레로 돌리는 것과 축을 따라 미는 것을 알 수 없다.

얼굴에도 공에 가까운 곳이 있다. 이마와 뺨이 그렇다. 훑는 부위를 바꾸어 가며 같은 조건으로 정합해 보았다. 점은 150개, 점마다 1 mm의 오차를 넣고, 머리 안쪽의 목표가 얼마나 어긋나는지를 스무 번씩 쟀다.

| 훑은 곳 | 표면까지 남은 거리 (mm) | 목표의 오차 (mm) |
|---|---|---|
| 이마 | 0.6 | 4.9 |
| 뺨 | 0.6 | 4.4 |
| 코 둘레 | 0.6 | 1.1 |
| 얼굴 전체 | 0.6 | 0.2 |

남은 거리는 네 경우가 모두 같다. 목표의 오차는 스무 배 넘게 차이 난다. [앞 글](/blog/posts/registration-error/)에서 FRE가 표지점의 배치를 알려 주지 않는다고 한 것과 같은 이야기다. 정합에 쓴 값으로는 정합을 채점할 수 없다.

### 어디를 훑나

표에서 답이 나온다.

- **굴곡이 있는 곳을 넣는다.** 콧대와 눈 둘레처럼 방향이 급히 바뀌는 곳이 미끄러짐을 막는다. 점의 수보다 수직 방향이 얼마나 다양한지가 중요하다. 훑은 점이 많을 때는 수직 방향이 고르게 섞이도록 골라 쓰기도 한다[4].
- **넓게 훑는다.** 코 둘레만 훑으면 굴곡이 있어도 1.1 mm가 남는다. 지렛대가 짧기 때문이다.
- **목표에 가까운 쪽을 넣는다.** TRE가 지렛대처럼 커지는 것은 표면 정합에서도 마찬가지다.

## 틀린 짝 솎아 내기

실제로 훑은 점에는 CT에 없는 것이 섞인다. 머리카락, 붙인 테이프, 도구로 눌려 들어간 피부가 그렇다. CT에서 얼굴이 잘린 가장자리도 문제다. 잘린 자리 너머를 훑은 점들은 모두 가장자리의 점과 짝이 되어, 전체를 그쪽으로 끌고 간다.

제곱을 줄이는 방법은 멀리 떨어진 몇 점에 크게 끌린다. 그래서 짝을 지은 뒤 의심스러운 것을 뺀다. 흔히 쓰는 기준은 이렇다[1, 4].

- 정해 둔 거리보다 먼 짝
- 거리가 먼 쪽의 10 %, 또는 표준편차의 2.5배를 넘는 짝
- 표면의 가장자리와 지은 짝

기준을 너무 빡빡하게 잡으면 처음의 짝이 대부분 빠져서 움직이지 못한다. 처음에는 느슨하게 두고 가까워질수록 조인다.

그래도 남는 것이 있다. 피부 자체가 CT를 찍을 때와 다르면 어떤 기준으로도 걸러지지 않는다. 신경외과 환자를 대상으로 한 연구들에서 표면 정합의 오차는 2~5 mm로 보고되었고, 모형에서는 2 mm 아래로 내려갔다. 그 차이의 원인으로 피부의 변화가 꼽힌다[5].

## 코드로 확인하기

그림과 같은 얼굴을 만들고 두 방식을 견준다. 첫 숫자는 표면까지, 둘째 숫자는 진짜 자리까지의 거리다.

```python
import numpy as np

BUMPS = [  # 방향, 너비, 높이: 코, 턱, 두 눈, 뒤통수
    ((0, -1, -0.15), 0.08, 0.40), ((0, -0.75, -0.8), 0.12, 0.20),
    ((0.4, -0.9, 0.15), 0.05, -0.14),
    ((-0.4, -0.9, 0.15), 0.05, -0.14),
    ((0, 1, 0.35), 0.60, 0.20)]

def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

def face(u):
    """방향 u에 있는 머리 표면의 점. 타원체에 굴곡을 붙였다"""
    u, h = unit(u), 1
    for c, width, height in BUMPS:
        d2 = ((u - unit(np.array(c))) ** 2).sum(axis=1, keepdims=True)
        h = h + height * np.exp(-d2 / width)
    return u * [70, 84, 106] * h

def directions(n):
    """공 위에 고르게 퍼진 방향 n개"""
    i = np.arange(n)
    z, a = 1 - (2 * i + 1) / n, i * np.pi * (3 - np.sqrt(5))
    r = np.sqrt(1 - z ** 2)
    return np.stack([r * np.cos(a), r * np.sin(a), z], axis=1)

def normals(u, e=1e-4):
    """표면에 수직인 방향"""
    a = np.cross(u, [0.3, 0.5, 0.8])
    b = np.cross(u, a)
    return unit(np.cross(face(u + e * a) - face(u - e * a),
                         face(u + e * b) - face(u - e * b)))

def turn(v):
    """벡터 v를 축으로 하고, 그 길이만큼(라디안) 돌리는 회전"""
    a = np.linalg.norm(v) + 1e-12
    x, y, z = np.array(v) / a
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def register(p, q):
    """점-점: 짝끼리의 거리를 줄인다 (2편)"""
    p0, q0 = p.mean(axis=0), q.mean(axis=0)
    U, _, Vt = np.linalg.svd((p - p0).T @ (q - q0))
    R = Vt.T @ np.diag([1, 1, np.linalg.det(U @ Vt)]) @ U.T
    return R, q0 - R @ p0

def register_plane(p, q, n):
    """점-평면: 짝의 접평면까지의 거리를 줄인다"""
    p0 = p.mean(axis=0)
    A = np.hstack([np.cross(p - p0, n), n])
    x = np.linalg.lstsq(A, ((q - p) * n).sum(axis=1), rcond=None)[0]
    R = turn(x[:3])
    return R, p0 + x[3:] - R @ p0

def nearest(p):
    """CT 표면에서 가장 가까운 점의 번호"""
    return ((Q ** 2).sum(axis=1) - 2 * p @ Q.T).argmin(axis=1)

def gap(p):
    """표면까지 남은 거리"""
    i = nearest(p)
    return np.sqrt((((p - Q[i]) * N[i]).sum(axis=1) ** 2).mean())

def icp(p, steps, plane=False):
    for _ in range(steps):
        i = nearest(p)
        if plane:
            R, t = register_plane(p, Q[i], N[i])
        else:
            R, t = register(p, Q[i])
        p = p @ R.T + t
    return p

def rms(v):
    return np.sqrt((v ** 2).sum(axis=1).mean())

ct = directions(6000)
Q, N = face(ct), normals(ct)  # CT에서 얻은 표면
u = directions(400)
S = face(u[u[:, 1] < -0.35])  # 얼굴을 훑은 점들의 진짜 자리
tries = [("출발", 0, False), ("점-점", 10, False),
         ("점-점", 100, False), ("점-평면", 10, True)]
for angle in (30, 75):
    P = S @ turn([0, 0, np.radians(angle)]).T + [8, -14, 10]
    print(f"{angle}° 틀어진 채 출발")
    for name, steps, plane in tries:
        X = icp(P, steps, plane)
        print(f"  {steps:3}번 {gap(X):5.1f} {rms(X - S):5.1f} {name}")
```

```text
30° 틀어진 채 출발
    0번  18.5  44.4 출발
   10번   6.7  27.2 점-점
  100번   0.7   2.7 점-점
   10번   0.0   0.0 점-평면
75° 틀어진 채 출발
    0번  20.0  87.1 출발
   10번  10.0  76.4 점-점
  100번  10.0  76.7 점-점
   10번   9.1  74.3 점-평면
```

점-평면은 30°에서 열 번 만에 진짜 자리로 돌아온다. 75°에서는 어느 쪽도 돌아오지 못한다. 짝짓는 방식을 바꾸어도 처음 위치가 필요하다는 사실은 그대로다.

이어서 훑는 부위를 바꾸어 본다. 앞의 표가 이 결과다.

```python
places = {"이마": (0, -0.75, 0.66), "뺨": (-0.8, -0.58, -0.15),
          "코 둘레": (0, -1, -0.15)}
u, rng = directions(6000), np.random.default_rng(0)
target = np.array([0, 20, 0])  # 머리 안쪽의 목표
for name in [*places, "얼굴 전체"]:
    if name in places:
        centre = unit(np.array(places[name]))
        spot = u[((u - centre) ** 2).sum(axis=1) < 0.12]
    else:
        spot = u[u[:, 1] < -0.35]
    S = face(spot[np.linspace(0, len(spot) - 1, 150).astype(int)])
    left, miss = [], []
    for _ in range(20):
        P = S + rng.normal(0, 1 / np.sqrt(3), S.shape)  # 1 mm의 오차
        P = P @ turn(rng.normal(0, 0.05, 3)).T + rng.normal(0, 3, 3)
        X = icp(P, 15, plane=True)
        left.append(gap(X))
        R, t = register(S, X)  # 진짜 자리에서 얼마나 벗어났나
        miss.append(R @ target + t - target)
    print(f"{np.mean(left):4.1f} {rms(np.array(miss)):4.1f} {name}")
```

```text
 0.6  4.9 이마
 0.6  4.4 뺨
 0.6  1.1 코 둘레
 0.6  0.2 얼굴 전체
```

점 하나에 1 mm의 오차를 넣었는데 0.6 mm만 남는 것은, 표면에 수직인 성분만 재기 때문이다. 세 방향 가운데 하나여서 $1/\sqrt{3}$이 된다.

## 남은 질문

지금까지는 머리를 단단한 물체로 다루었다. 어느 글에서나 구한 것은 회전 하나와 이동 하나였다. 뼈에는 잘 맞는다.

그러나 배를 열면 간은 주저앉고, 숨을 쉬면 폐가 부풀고, 머리뼈를 열면 뇌가 가라앉는다. 어떤 회전과 이동으로도 겹칠 수 없다. 모양이 바뀌는 것을 맞추려면 변환 자체를 다르게 적어야 한다. 다음 글에서 다룬다.

## 참고문헌

1. J. Hong, *Surgical Navigation: Image-guided Surgery with Virtual and Augmented Reality*, ver. 0.1, DGIST, 2021.
2. P. J. Besl and N. D. McKay, "A method for registration of 3-D shapes," *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 14, no. 2, pp. 239–256, 1992, doi: [10.1109/34.121791](https://doi.org/10.1109/34.121791).
3. Y. Chen and G. Medioni, "Object modelling by registration of multiple range images," *Image and Vision Computing*, vol. 10, no. 3, pp. 145–155, 1992, doi: [10.1016/0262-8856(92)90066-C](https://doi.org/10.1016/0262-8856(92)90066-C).
4. S. Rusinkiewicz and M. Levoy, "Efficient variants of the ICP algorithm," *Proceedings of the Third International Conference on 3-D Digital Imaging and Modeling*, pp. 145–152, 2001, doi: [10.1109/IM.2001.924423](https://doi.org/10.1109/IM.2001.924423).
5. J. M. Fitzpatrick, "The role of registration in accurate surgical guidance," *Proceedings of the Institution of Mechanical Engineers, Part H: Journal of Engineering in Medicine*, vol. 224, no. 5, pp. 607–622, 2010, doi: [10.1243/09544119JEIM589](https://doi.org/10.1243/09544119JEIM589).
