---
id: backup-check
category: 文档
date: "2025-12-17"
title: 家庭影像库：一次照片恢复演练
cover: cyber
tags:
  - Linux
  - 树莓派
summary: 用一次可以重复的恢复演练，确认备份里的照片真的能打开。
---

## 选一份样本

从已完成备份的相册中选一张照片。这里假设原件在 Pictures，照片备份盘挂载到 /mnt/backup。先记下原件的校验值，它可以用来判断文件内容是否发生过变化。

```Shell
sha256sum "$HOME/Pictures/tide.jpg"
```

## 恢复到临时目录

创建临时目录，把备份中的照片复制到这里。整个过程只读取备份和原片，两边都不需要改写。

```Shell
check_dir=$(mktemp -d)
cp /mnt/backup/tide.jpg "$check_dir/"
```

## 核对内容

比较两份 SHA-256 输出的第一列。相同表示恢复出的文件与当前原片逐字节一致。最后再用图片查看器打开恢复件；如果颜色、尺寸和拍摄时间都对得上，才把这次演练记入日志。

```Shell
sha256sum "$check_dir/tide.jpg"
```
