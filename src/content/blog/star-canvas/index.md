---
id: star-canvas
title: 给博客装上一片会呼吸的星空
date: "2026-12-18"
category: 技术笔记
tags:
  - Canvas
  - 前端
cover: orbit
summary: 从一颗星星开始，用 Canvas 画出有远近、有呼吸感的夜空，再让它跟着鼠标轻轻移动。
---

## 让星星有远近

把所有星星放在同一层时，它们看起来像屏幕上的灰尘。给每一颗星一个距离，近处的星亮一点，远处的星几乎不动，画面就有了纵深。

## 用时间控制呼吸

我把移动和闪烁拆开计算。移动跟随鼠标，闪烁则取决于时间。每颗星从不同的相位出发，亮度变化就不再整齐划一。

```JavaScript
// t 是动画帧的毫秒时间戳，phase 是每颗星自己的初始相位
function drawStar(ctx, x, y, depth, phase, t) {
  ctx.save();
  ctx.globalAlpha = 0.64 + 0.32 * Math.sin(t / 900 + phase);
  ctx.fillStyle = '#fff3c2';
  ctx.beginPath();
  ctx.arc(x, y, 0.6 + depth * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
```

## 在看不见时暂停

最后是让动画学会休息。滚动到文章区或切换标签页时暂停绘制，读者打开「减少动态效果」时，留下一幅安静的夜景。
