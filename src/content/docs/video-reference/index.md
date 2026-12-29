---
id: video-reference
category: 文档
date: "2026-03-15"
title: FFmpeg 速查：截取封面与导出预览
cover: dusk
tags:
  - 视频
  - FFmpeg
summary: 从一段原片中抽一张图，再导出一份方便手机播放的小文件。
---

## 确认素材信息

先检查源文件的时长、分辨率和音轨。以下示例在原片所在的目录运行，文件名里有空格时要保留引号。

```Shell
ffprobe -hide_banner "source.mov"
```

## 提取一帧

在输入之前用 -ss 跳到第 5 秒。只取一帧，写入 JPEG。短片不足 5 秒时，换一个更早的时间点。输出文件已存在时，-n 会停止，避免误覆盖。

```Shell
ffmpeg -n -ss 00:00:05 -i "source.mov" -frames:v 1 cover.jpg
```

## 导出 MP4 预览

等比缩放到 720 像素高，宽度自动取偶数。视频用 H.264、音频用 AAC。+faststart 将索引移到开头，浏览器不用下载完整文件就能开始播放。

```Shell
ffmpeg -n -i "source.mov" -vf scale=-2:720 -c:v libx264 -crf 23 -c:a aac -movflags +faststart preview.mp4
```
