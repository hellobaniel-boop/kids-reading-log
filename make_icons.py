#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""투아이 책육아 독서록 아이콘 생성 (192 / 512 / maskable-512 / apple-touch 180).

원본 아트(책 세 권 + 연필 + 별, 크림색 타일 위)를 아이콘용 풀블리드 정사각형으로
다듬어 리사이즈한다. 원본 타일의 둥근 모서리와 테두리 하이라이트/그림자는
가장자리 색 복제(fill)로 지워서, 아이콘 자체의 마스크(iOS 스퀘어클·안드로이드
적응형)와 겹쳐 보이지 않게 한다.

사용법:
    python3 make_icons.py [원본.png]
    (기본값: /workspace/downloads/reading_icon_1_books.png)
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

OUT = os.path.dirname(os.path.abspath(__file__))
DEFAULT_SRC = "/workspace/downloads/reading_icon_1_books.png"

# 원본 1254x1254 안에서 크림 타일의 경계(측정값)
PLATE = dict(left=93, top=77, right=1156, bottom=1160, radius=263)
# 타일 안쪽으로 살짝 들어가 잘라낼 정사각형 (테두리 하이라이트·바닥 접지 그림자 제거)
CROP = dict(x=100, y=90, size=1050)
# 타일 테두리에서 이만큼 안쪽까지는 색을 늘려 덮는다(테두리 하이라이트·둥근 모서리 제거)
INSET = 42


def _round_rect_mask(w, h, rect, radius):
    """rect=(x0,y0,x1,y1) 모서리 반경 radius 인 둥근 사각형 안쪽 = 255."""
    x0, y0, x1, y1 = rect
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = np.clip(xx, x0 + radius, x1 - radius)
    cy = np.clip(yy, y0 + radius, y1 - radius)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    return np.where(d <= radius, 255, 0).astype(np.uint8)


def _nearest_fill(img, mask):
    """mask(255=채울 곳) 픽셀을 가장 가까운 유효 픽셀 색으로 채운다."""
    valid = (mask == 0)
    # distanceTransformWithLabels: 0 이 아닌 픽셀에서 가장 가까운 0 픽셀의 라벨을 준다
    # → 거리를 잴 대상은 채울 곳(mask), 0 은 남길 픽셀(valid)
    src_for_dt = np.where(valid, 0, 255).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(
        src_for_dt, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL
    )
    ys, xs = np.nonzero(valid)
    lut = np.zeros((int(labels.max()) + 1, 2), dtype=np.int32)
    lut[labels[ys, xs]] = np.stack([ys, xs], axis=1)
    filled = img.copy()
    my, mx = np.nonzero(mask)
    src = lut[labels[my, mx]]
    filled[my, mx] = img[src[:, 0], src[:, 1]]
    return filled


def clean_plate(src_bgr):
    """원본에서 크림 타일 아트만 남겨 풀블리드 정사각형(RGB PIL)으로 만든다."""
    x, y, s = CROP["x"], CROP["y"], CROP["size"]
    crop = src_bgr[y:y + s, x:x + s].copy()

    # 자르기 좌표계에서의 타일 사각형
    k = INSET
    rect = (
        PLATE["left"] - x + k,
        PLATE["top"] - y + k,
        PLATE["right"] - x - k,
        PLATE["bottom"] - y - k,
    )
    inside = _round_rect_mask(s, s, rect, PLATE["radius"] - k)
    band = 255 - inside  # 바깥 전체 + 테두리 하이라이트 밴드
    filled = _nearest_fill(crop, band)

    # 채운 영역만 살짝 블러해 경계 단차를 없앤다
    soft = cv2.GaussianBlur(filled, (0, 0), 4.0)
    alpha = cv2.GaussianBlur(band.astype(np.float32) / 255.0, (0, 0), 5.0)[..., None]
    out = filled.astype(np.float32) * (1 - alpha) + soft.astype(np.float32) * alpha
    return Image.fromarray(cv2.cvtColor(out.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB))


def edge_pad(img, frac):
    """가장자리 색을 바깥으로 늘려 여백을 만든다(마스커블 안전영역용)."""
    w, h = img.size
    pad = int(round(w * frac))
    a = np.asarray(img)
    big = cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    # 늘린 여백이 띠처럼 보이지 않게 아주 약하게 블러
    blur = cv2.GaussianBlur(big, (0, 0), pad * 0.35)
    m = np.zeros(big.shape[:2], np.uint8)
    m[pad:pad + h, pad:pad + w] = 255
    m = cv2.GaussianBlur(m, (0, 0), pad * 0.25)[..., None].astype(np.float32) / 255.0
    out = big.astype(np.float32) * m + blur.astype(np.float32) * (1 - m)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def save(img, name, size):
    out = img.resize((size, size), Image.LANCZOS).convert("RGB")
    # 256색 팔레트로 압축(아이콘 크기에서는 차이 거의 보이지 않고 용량은 1/3)
    out = out.quantize(colors=256, method=Image.Quantize.FASTOCTREE,
                       dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")
    out.save(os.path.join(OUT, name), optimize=True)
    print("wrote", name, f"{size}x{size}", f"{os.path.getsize(os.path.join(OUT, name)) // 1024}KB")


def polish(img):
    """원본 아트의 미세한 그레인을 살짝 다듬는다."""
    a = np.asarray(img)
    return Image.fromarray(cv2.bilateralFilter(a, 7, 12, 7))


def recenter(img, dy_frac=-0.039):
    """책 뭉치의 세로 무게중심을 아이콘 중앙으로 올린다(아래로 처져 보이지 않게)."""
    a = np.asarray(img)
    h, w = a.shape[:2]
    m = np.float32([[1, 0, 0], [0, 1, dy_frac * h]])
    shifted = cv2.warpAffine(a, m, (w, h), flags=cv2.INTER_LANCZOS4,
                             borderMode=cv2.BORDER_REPLICATE)
    return Image.fromarray(shifted)


def main():
    src_path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SRC
    src = cv2.imread(src_path)
    if src is None:
        raise SystemExit(f"원본을 열 수 없습니다: {src_path}")

    master = recenter(polish(clean_plate(src)))
    icon = edge_pad(master, 0.06)  # 아이콘 여백(책이 가장자리에 붙지 않게)
    save(icon, "icon-192.png", 192)
    save(icon, "icon-512.png", 512)
    save(icon, "apple-touch-icon.png", 180)

    # maskable: 내용을 75% 정도로 줄여 안드로이드 적응형 안전영역 확보
    save(edge_pad(master, 0.13), "icon-maskable-512.png", 512)


if __name__ == "__main__":
    main()
