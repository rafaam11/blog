---
title: 비강체 정합
description: 회전과 이동으로 겹칠 수 없을 때 변형을 어떤 함수로 나타내는지, 짝 점이 없으면 무엇을 보고 맞추는지, 얼마나 휘게 둘지를 정리한다.
date: 2026-12-24 09:00:00 +0900
type: Technical Deep Dive
category: 3D 비전
tags: [정합, 비강체정합, 스플라인, 상호정보량, 의료영상]
series: 수술 내비게이션을 위한 컴퓨터 비전
seriesOrder: 5
math: true
draft: true
---

지금까지는 머리를 단단한 물체로 다루었다. 머리뼈는 정말 그렇다. 그러나 머리뼈를 열면 안쪽은 그렇지 않다. 뇌가 중력 쪽으로 가라앉는다. 수술 28건에서 뇌 표면의 움직임을 잰 연구는 평균 1 cm쯤 이동했다고 보고한다[2].

이때 수술 전에 찍은 영상은 옛날 지도가 된다. 회전과 이동을 아무리 잘 골라도 겹칠 수 없다. 영상의 모양 자체를 바꾸어야 한다.

- 모양이 바뀌는 것을 어떤 함수로 나타내나
- 짝 점을 모두 정확히 맞추면 좋은 정합인가
- 짝 점이 없으면 무엇을 보고 맞추나

## 점마다 다르게 움직인다

강체 정합에서는 모든 점이 같은 회전과 이동을 겪는다. 숫자 여섯 개면 끝난다. 비강체 정합에서는 점마다 움직이는 방향과 거리가 다르다. 지도 위의 모든 자리에 작은 화살표가 하나씩 붙어 있다고 생각하면 된다. 이것을 변위장이라고 한다.

자리는 끝없이 많으니 화살표도 끝없이 많다. 그대로는 구할 수 없어서, **숫자 몇 개로 변위장 전체를 정하는 방법**이 필요하다. 어떤 방법을 고르느냐가 어떤 변형을 나타낼 수 있느냐를 정한다.

![정사각 격자에 강체, 아핀, 얇은 판 스플라인, B-스플라인 변환을 적용한 모양](./transforms.svg)

*그림. 같은 격자를 네 가지 방법으로 옮겼다. 오른쪽 두 개는 흰 점을 검은 점 자리로 당긴 것이다.*

**아핀 변환.** 회전과 이동에 늘이기와 기울이기를 더한다. 3차원에서는 숫자가 열두 개다. 직선은 직선으로, 나란한 선은 나란한 선으로 남는다. 전체의 크기나 비율이 다를 때는 이것으로 되지만, 한 군데만 움푹 들어간 모양은 나타내지 못한다.

**얇은 판 스플라인.** 얇은 철판의 몇 곳을 손가락으로 밀어 정해 준 자리에 고정한다고 하자. 나머지 부분은 가장 덜 휘는 모양으로 알아서 자리를 잡는다. 그 모양을 식으로 쓴 것이다[3]. 짝이 되는 점 몇 개만 주면 그 사이를 자연스럽게 채워 준다. 대신 한 점을 밀면 판 전체가 조금씩 움직인다.

**B-스플라인.** 영상 위에 성긴 격자를 얹고, 격자점마다 화살표를 하나씩 둔다. 그 사이의 자리는 둘레에 있는 화살표를 섞어서 정한다. 격자점 하나를 당기면 그 근처만 움직인다. 격자가 성기면 큰 변형만, 촘촘하면 잘게 휘는 변형까지 나타낼 수 있다. 1999년에 Rueckert 등이 유방 MR 영상을 맞추면서 전체는 아핀으로, 나머지는 이 방법으로 나타내는 틀을 제안했다[4].

점이 몇 개 있고 그 사이를 채우고 싶으면 앞의 것이, 영상 전체를 보며 조금씩 고쳐 갈 때는 뒤의 것이 다루기 쉽다. 한 곳을 고쳐도 먼 곳을 다시 계산하지 않아도 되기 때문이다.

## 짝을 모두 지나면 좋은가

얇은 판 스플라인은 짝이 되는 점을 **정확히** 지나게 할 수 있다. 표지점에 남는 거리가 0이 된다. 좋은 일일까.

단면의 위쪽이 12 mm쯤 주저앉는 변형을 지어내고, 짝 점 40개를 2 mm씩 틀리게 짚었다. 짝 점에 남은 거리와, 짝으로 쓰지 않은 다른 점의 오차를 견준다.

| 변환 | 짝 점에 남은 거리 (mm) | 다른 점의 오차 (mm) |
|---|---|---|
| 강체 | 3.4 | 2.8 |
| 아핀 | 2.4 | 1.6 |
| 스플라인, 모든 짝을 지남 | 0.0 | 2.3 |
| 스플라인, 덜 휘게 함 | 1.8 | 1.0 |

짝을 모두 지나는 스플라인은 남은 거리가 0인데, 다른 점에서는 아핀보다도 나쁘다. 그림을 보면 까닭을 알 수 있다.

![진짜 변형은 위쪽만 부드럽게 들어갔다. 짝을 모두 지나게 하면 격자가 구불구불해지고, 덜 휘게 하면 진짜와 비슷해진다](./overfit.svg)

*그림. 검은 점이 짚은 자리다. 가운데는 짚을 때 생긴 오차까지 따라 휘었다.*

[세 번째 글](/blog/posts/registration-error/)에서 강체 정합은 손잡이가 여섯 개뿐이라 오차의 일부만 따라간다고 했다. 스플라인은 점의 수만큼 손잡이가 있어서 오차를 **전부** 따라간다. 그래서 비강체 정합에서 짝 점에 남은 거리는 강체 정합에서보다 더 믿을 것이 못 된다. 마음먹으면 언제나 0으로 만들 수 있는 숫자이기 때문이다.

### 휘는 데 값을 매긴다

해결책은 점을 지나는 것과 덜 휘는 것을 함께 따지는 것이다.

$$
\min_f\ \sum_i \left\| f(p_i) - q_i \right\|^2 + \lambda\,E(f)
$$

$E(f)$는 변형이 휜 정도이고, $\lambda$는 거기에 매기는 값이다. $\lambda$가 0이면 모든 짝을 지난다. 아주 크면 전혀 휘지 못해서 아핀과 같아진다. 그 사이 어딘가에 가장 나은 값이 있다. 이렇게 답에 조건을 얹는 것을 정칙화라고 한다.

비강체 정합에서 정칙화는 덤이 아니라 꼭 필요한 것이다[5]. 주어진 정보만으로는 답이 하나로 정해지지 않기 때문이다. 간의 안쪽처럼 밝기가 고른 곳에서는 속이 어떻게 움직여도 영상이 똑같아 보인다. 그곳의 움직임은 영상이 아니라 우리가 얹은 조건이 정한다. 결과를 읽을 때 **어디까지가 데이터이고 어디부터가 가정인지** 나누어 보아야 하는 까닭이다.

### 접히지 않았는지 본다

휘는 정도를 풀어 주면 격자가 접히기도 한다. 서로 다른 두 점이 같은 자리로 가거나 앞뒤가 뒤바뀐다. 영상은 그럴듯해 보여도 실제 조직은 그렇게 움직이지 못한다.

접힘은 야코비안 행렬식으로 찾는다. 변환이 그 자리의 부피를 몇 배로 바꾸는지를 나타내는 값이다. 1이면 그대로, 0.5면 절반으로 줄어든 것이고, 0보다 작으면 뒤집힌 것이다. 이 값이 어디서나 0보다 크면 접힌 데가 없다[5]. B-스플라인은 매끄럽지만 접히지 않는다는 보장은 없다[5]. 그래서 정합을 마치면 이 값을 확인한다.

## 짝 점이 없으면 무엇을 보나

몸속에서 짝 점 수십 개를 짚는 것은 쉽지 않다. 대신 영상의 밝기를 통째로 쓸 수 있다. 한 영상을 조금씩 휘어 보면서 다른 영상과 가장 **닮아 보이는** 모양을 찾는다. 그러려면 닮았다는 말을 숫자로 바꾸어야 한다.

흔히 쓰는 것은 세 가지다[1, 5].

**차이의 제곱(SSD).** 같은 자리의 밝기를 빼서 제곱하고 더한다. 같은 조직이 두 영상에서 같은 밝기로 나올 때 쓴다. CT와 CT를 맞출 때가 그렇다.

**상관계수.** 한쪽이 전체로 조금 더 밝거나 대비가 다를 때 쓴다. 두 밝기가 직선 관계이기만 하면 된다.

**상호정보량.** 밝기의 관계를 미리 정하지 않는다. CT와 MR처럼 원리가 다른 영상에 쓴다.

### CT와 MR을 겹친다

CT에서는 뼈가 가장 밝고 공기가 어둡다. MR에서는 둘 다 어둡다. CT에서 거의 구별되지 않는 종양이 MR에서는 환하게 보이기도 한다. 밝은 곳끼리 맞춘다는 생각은 통하지 않는다.

질문을 바꾸어 보자. 두 밝기가 같은지를 묻는 대신, **CT의 밝기를 알면 MR의 밝기를 짐작할 수 있는지**를 묻는다. 제대로 겹쳐 있으면 짐작할 수 있다. CT에서 이만큼 밝은 곳은 뼈이고, 뼈는 MR에서 언제나 어둡다. 어긋나 있으면 같은 CT 밝기에 온갖 MR 밝기가 걸려서 짐작이 어려워진다.

![CT와 MR을 흉내 낸 그림 두 장과, 두 밝기의 짝을 모은 그림 두 장. 맞은 자리에서는 짝이 몇 군데에 모이고, 어긋난 자리에서는 흩어진다](./joint-histogram.svg)

*그림. 오른쪽 두 개는 가로가 CT의 밝기, 세로가 MR의 밝기다. 같은 자리에 있는 두 밝기를 점으로 찍어 모았다. 영상은 설명을 위해 지어낸 것이다.*

이 "짐작할 수 있는 정도"를 정보 이론의 말로 잰 것이 상호정보량이다.

$$
I(A, B) = \sum_{a,\,b} p(a, b)\, \log_2 \frac{p(a, b)}{p(a)\,p(b)}
$$

$p(a, b)$는 두 밝기가 함께 나올 확률, $p(a)$와 $p(b)$는 따로 나올 확률이다. 두 영상이 아무 상관이 없으면 분수가 1이 되어 값이 0이다. 짝이 몇 군데에 모일수록 커진다. Maes 등은 CT, MR, PET를 강체 정합하면서, 뼈나 윤곽을 미리 따 두지 않고 이 값만으로 맞출 수 있음을 보였다[6].

그림의 두 영상을 옆으로 밀어 가며 세 가지 값을 재어 보았다. 어긋나지 않은 자리가 정답인데, 차이의 제곱은 17칸, 상관계수는 22칸 어긋난 자리를 가장 좋다고 골랐다. 상호정보량만 제자리를 골랐다.

상호정보량은 밝기의 짝만 세고 **자리**는 보지 않는다. 아주 작은 부분만 떼어 놓고 재면 셀 것이 모자라서 값이 흔들린다. 그래서 비강체 정합에서는 휘는 데 매긴 값과 함께 써야 한다.

## 되풀이해서 푼다

변환과 닮음의 정도를 정했으면, 둘을 합친 값을 가장 작게 만드는 숫자들을 찾는다.

$$
\min_f\ D(f) + \lambda\,E(f)
$$

$D(f)$는 변형을 적용한 영상이 다른 영상과 **안 닮은 정도**다. 한 번에 풀리지 않으므로 조금씩 고쳐 가며 내려간다. [ICP](/blog/posts/iterative-closest-point/)와 마찬가지로 엉뚱한 골짜기에서 멈출 수 있다. 그래서 순서를 지킨다. 먼저 강체로, 다음에 아핀으로 큰 어긋남을 없애고, 성긴 격자에서 촘촘한 격자로 옮겨 간다. 큰 변형부터 잡고 잔 변형으로 내려가는 이 방식은 의료영상 정합에서 흔히 쓴다[5].

## 수술 내비게이션에서는

**뼈에는 쓰지 않는다.** 단단한 것에 휘는 변환을 쓰면 짚을 때 생긴 오차가 가짜 변형으로 바뀐다. 앞의 표에서 본 그대로다. 움직일 수 있는 만큼만 움직이게 하는 것이 낫다.

**수술 중에는 일부만 보인다.** 수술 전의 CT나 MR은 속까지 찍혀 있지만, 수술 중에 얻는 것은 드러난 표면이나 초음파 단면 정도일 때가 많다. 보이지 않는 안쪽은 변형 모델이 채운다. 표면이 잘 맞았다고 안쪽까지 맞았다고 할 수 없다.

**확인은 쓰지 않은 점으로 한다.** 닮은 정도나 짝 점에 남은 거리는 정합이 스스로 줄인 값이다. 정합에 넣지 않은 혈관의 갈림길 같은 곳에서 재어야 한다.

## 코드로 확인하기

앞의 표를 만든 코드다. 2차원 단면으로 계산했고, 점을 새로 뽑아 50번 되풀이해 평균했다.

```python
import numpy as np

def sag(p):
    """지어낸 변형: 위쪽 가운데가 최대 12 mm쯤 주저앉는다"""
    x, y = p.T
    depth = 12 * np.clip((y + 40) / 110, 0, None) ** 1.5
    depth = depth * np.exp(-(x - 10) ** 2 / 2450)
    return np.stack([x, y - depth], axis=1)

def rigid(p, q):
    p0, q0 = p.mean(axis=0), q.mean(axis=0)
    U, _, Vt = np.linalg.svd((p - p0).T @ (q - q0))
    R = U @ np.diag([1, np.linalg.det(U @ Vt)]) @ Vt
    return lambda x: (x - p0) @ R + q0

def ones(x):
    return np.hstack([np.ones((len(x), 1)), x])

def affine(p, q):
    w = np.linalg.lstsq(ones(p), q, rcond=None)[0]
    return lambda x: ones(x) @ w

def bend(x, p):
    """얇은 판 스플라인의 바탕 함수 r² log r²"""
    r2 = ((x[:, None] - p) ** 2).sum(axis=2)
    return r2 * np.log(r2 + 1e-12)

def spline(p, q, stiff):
    """stiff = 0이면 모든 짝을 정확히 지나고, 클수록 아핀에 가까워진다"""
    K = bend(p, p) + stiff * np.eye(len(p))
    A = np.block([[K, ones(p)], [ones(p).T, np.zeros((3, 3))]])
    w = np.linalg.solve(A, np.vstack([q, np.zeros((3, 2))]))
    return lambda x: np.hstack([bend(x, p), ones(x)]) @ w

def rms(v):
    return np.sqrt((v ** 2).sum(axis=1).mean())

rng = np.random.default_rng(0)
def disc(n):
    """반지름 70 mm인 단면에서 고른 점 n개"""
    a, r = rng.uniform(0, 2 * np.pi, n), 70 * np.sqrt(rng.random(n))
    return np.stack([r * np.cos(a), r * np.sin(a)], axis=1)

models = {"강체": rigid, "아핀": affine}
for stiff in (0, 1e4, 1e6):
    models[f"스플라인 {stiff:g}"] = lambda p, q, s=stiff: spline(p, q, s)
rows = {name: [] for name in models}
for _ in range(50):
    p, others = disc(40), disc(500)
    q = sag(p) + rng.normal(0, 2 / np.sqrt(2), p.shape)  # 2 mm의 오차
    for name, fit in models.items():
        f = fit(p, q)
        miss = rms(f(others) - sag(others))
        rows[name].append([rms(f(p) - q), miss])
print("짝의 점  다른 점")
for name, r in rows.items():
    print("{:7.1f} {:7.1f}".format(*np.mean(r, axis=0)), name)
```

```text
짝의 점  다른 점
    3.4     2.8 강체
    2.4     1.6 아핀
    0.0     2.3 스플라인 0
    1.8     1.0 스플라인 10000
    2.4     1.6 스플라인 1e+06
```

덜 휘게 하는 값을 아주 크게 하면($10^6$) 아핀과 같은 결과가 된다.

다음은 세 가지 닮음의 정도를 견준 것이다. 한 칸을 1 mm로 보면 된다.

```python
import numpy as np

def ellipse(cx, cy, a, b):
    y, x = np.mgrid[-80:80, -80:80] + 0.5
    return ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 < 1

tissue = np.zeros((160, 160), int)                 # 0 공기
tissue[ellipse(0, 0, 62, 72)] = 1                  # 뼈
tissue[ellipse(0, 0, 55, 65)] = 2                  # 물
tissue[ellipse(0, 0, 50, 60)] = 3                  # 뇌
tissue[ellipse(-12, -4, 7, 20) | ellipse(12, -4, 7, 20)] = 2
tissue[ellipse(24, 28, 11, 9)] = 4                 # 종양
rng = np.random.default_rng(0)
noise = rng.normal(0, 6, (2, 160, 160))
ct = np.array([0, 250, 60, 90, 95])[tissue] + noise[0]
mr = np.array([10, 20, 40, 150, 230])[tissue] + noise[1]

def mutual_information(a, b):
    joint = np.histogram2d(a.ravel(), b.ravel(), bins=32)[0]
    joint /= joint.sum()
    apart = joint.sum(axis=1, keepdims=True) * joint.sum(axis=0)
    seen = joint > 0
    return (joint[seen] * np.log2(joint[seen] / apart[seen])).sum()

shifts = np.arange(-30, 31)
pairs = [(ct[:, 30 + s:130 + s], mr[:, 30:130]) for s in shifts]
ssd = [-((a - b) ** 2).mean() for a, b in pairs]
corr = [np.corrcoef(a.ravel(), b.ravel())[0, 1] for a, b in pairs]
info = [mutual_information(a, b) for a, b in pairs]
for name, score in [("차이의 제곱", ssd), ("상관계수", corr),
                    ("상호정보량", info)]:
    best = np.argmax(score)
    print(f"{name}: {shifts[best]:3d} 칸 어긋난 자리가 가장 좋다고 본다")
```

```text
차이의 제곱:  17 칸 어긋난 자리가 가장 좋다고 본다
상관계수:  22 칸 어긋난 자리가 가장 좋다고 본다
상호정보량:   0 칸 어긋난 자리가 가장 좋다고 본다
```

같은 종류의 영상이었다면 차이의 제곱도 제자리를 골랐을 것이다. 어느 하나가 늘 좋은 것이 아니라, 두 영상의 밝기가 어떤 관계인지에 맞추어 고른다.

## 남은 질문

여기까지가 환자와 영상을 맞추는 이야기다. CT의 좌표를 환자에게 옮길 수 있게 되었다.

이제 화면 차례다. 수술 장면을 찍는 카메라 영상 위에 CT에서 본 종양을 겹쳐 그리려면, 공간의 점 하나가 **몇 번째 픽셀에** 찍히는지 알아야 한다. 다음 글부터 카메라를 다룬다.

## 참고문헌

1. J. Hong, *Surgical Navigation: Image-guided Surgery with Virtual and Augmented Reality*, ver. 0.1, DGIST, 2021.
2. D. W. Roberts, A. Hartov, F. E. Kennedy, M. I. Miga, and K. D. Paulsen, "Intraoperative brain shift and deformation: a quantitative analysis of cortical displacement in 28 cases," *Neurosurgery*, vol. 43, no. 4, pp. 749–758, 1998, doi: [10.1097/00006123-199810000-00010](https://doi.org/10.1097/00006123-199810000-00010).
3. F. L. Bookstein, "Principal warps: thin-plate splines and the decomposition of deformations," *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 11, no. 6, pp. 567–585, 1989, doi: [10.1109/34.24792](https://doi.org/10.1109/34.24792).
4. D. Rueckert, L. I. Sonoda, C. Hayes, D. L. G. Hill, M. O. Leach, and D. J. Hawkes, "Nonrigid registration using free-form deformations: application to breast MR images," *IEEE Transactions on Medical Imaging*, vol. 18, no. 8, pp. 712–721, 1999, doi: [10.1109/42.796284](https://doi.org/10.1109/42.796284).
5. A. Sotiras, C. Davatzikos, and N. Paragios, "Deformable medical image registration: a survey," *IEEE Transactions on Medical Imaging*, vol. 32, no. 7, pp. 1153–1190, 2013, doi: [10.1109/TMI.2013.2265603](https://doi.org/10.1109/TMI.2013.2265603).
6. F. Maes, A. Collignon, D. Vandermeulen, G. Marchal, and P. Suetens, "Multimodality image registration by maximization of mutual information," *IEEE Transactions on Medical Imaging*, vol. 16, no. 2, pp. 187–198, 1997, doi: [10.1109/42.563664](https://doi.org/10.1109/42.563664).
