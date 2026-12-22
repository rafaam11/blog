# 3D 그림의 모형

| 파일 | 원본 | 작성자 | 사용 조건 |
|---|---|---|---|
| `head.glb` | Human Base Meshes 1.4.1의 `GEO-head_animation_realistic` | Dan Ulrich | CC0 |

`scripts/build-head.py`가 Blender로 원본에서 머리만 잘라 만든다. 실제 사람이나 의료영상에서 얻은 모양이 아니다.
글의 표지점 네 개가 피부에 놓이도록 모양을 조금 맞췄다.

```
blender --background --factory-startup --disable-autoexec human_base_meshes_bundle.blend --python scripts/build-head.py -- src/figures3d/models/head.glb
```
