# 岛屿渲染

## 场景加载与坐标

进入探索时并行加载角色模型、Meshopt 解码器和场景脚本。首次到访从大鱼之家南门出发；回访时按上次停留位置构图，链接指定的目的地优先。小院、海岸和四景共用场景、日光和相机。进入时就创建四处景观的完整轮廓，并同时请求橘子洲头的高精度雕塑。书籍正文仍在打开阅读器时加载。

`coast.js` 以米为单位描述 D 形海岸、山体、环岛公路与支路。公路全长约 4.66 公里。树木按 96 米方格组织，在晴天雾线以外预留 32 米。小院、四景和林地还会按镜头实际视野保留斜向远景，避免宽屏边缘突然变空。`estate.js` 使用小院局部坐标，向东为 X 正方向、向南为 Z 正方向。`estate-world.js` 负责与全岛坐标换算。地图、车道、落脚高度、庭院水面边界和雷达共用地形数据，`estate-rides.js` 单独约束自行车和小舟可达区域。

## 画质

在岛内打开左上角时钟，点击画质依次切换自动、节能、精细。`dirj-quality` 保存在本机；旧的 `ultra` 对应精细，`balanced` 对应自动。`driver.applyQuality(level)` 同步调整主画布和主光阴影，不重建场景。节能、常规、精细三档的像素上限依次为 92 万、214 万、420 万，主光阴影边长分别为 1024、2048、3072（宽屏 4096）。

自动模式在浮点颜色缓冲不可用、纹理或渲染缓冲边长上限不足 4096、浏览器报告逻辑核心数 ≤4 或内存 ≤4 GiB 时选节能。实际尺寸还受设备像素比、视口与 WebGL 上限约束。节能关闭多重采样，保留屏幕抗锯齿；精细开启超采样与体积光。主光沿天空太阳方位照射，适当抬高以越过屋檐；角色减弱白天自发光，脚下用径向渐隐贴图模拟接触阴影，离地后减淡。

## 场景与素材

使用仓库内的 Three.js r160。模型和纹理由本站提供，风场和光效由项目代码生成。角色 GLB 保留原网格和动画，头部贴图按原分辨率重新压缩后，模型从 3,718,956 字节减至 2,665,632 字节。

家中的材质改编自 Poly Haven 的 [CC0](https://polyhaven.com/license) 素材：[胡桃木](https://polyhaven.com/a/natural_walnut_veneer)（Jenelle van Heerden）、[灰泥](https://polyhaven.com/a/grey_plaster)（Rob Tuytel）、[花岗岩](https://polyhaven.com/a/granite_tile_03)（Charlotte Baglioni）、[粗麻布](https://polyhaven.com/a/rough_linen)（colormass、Rico Cilliers）。保留表面明暗、重新配色并按米铺设。`-surface.webp` 将切线空间法线的 X、Y 分量存入红、蓝通道，绿色通道保存粗糙度。

橘子洲头的《毛泽东青年艺术雕塑》（黎明、胡建国）使用 `orange-isle.glb`。雕塑和基座合计东西长 83 米、南北宽 41 米、高 32 米，朝向东南，尺寸参考[岳麓山风景名胜区管理局的介绍](http://www.yuelu.gov.cn/zjxq/xqsj/202506/t20250630_11901612.html)。雕塑按地上高度等比缩放，基座外沿与步行、行车和停车共用同一条轮廓。造型依据实景照片近似还原，并非现场扫描。

纹理改编自 Huangdan2060 的[正面](https://commons.wikimedia.org/wiki/File:Young_Mao_Zedong_statue,_2010110303.jpg)和[侧面](https://commons.wikimedia.org/wiki/File:Young_Mao_Zedong_statue,_2010110306.jpg)照片，经过裁剪、投影、混合和调色，按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 署名。场景从远处到近处都使用同一张精细网格。若下载较慢，先显示同一位置、朝向和高度的简化模型。下载完成时，若镜头距雕塑不足 480 米或仍能拍到橘子洲头，须等到远离且移出画面后才替换，避免取景时突然变化。[素材署名与许可](../public/assets/island/orange-isle-LICENSE.txt)

- 橘子洲头、红河哈尼梯田、故居和延安宝塔是按实景特征建模的四处观景地，采用同一米制比例。它们在岛上的相对位置为游览设计。
- 大鱼之家由三栋徽派房屋围合。南门、廊道、书桌、床榻、画案和茶室都在连续的步行场景内。
- `print-light.js` 在岛外生成固定的喀斯特峰丛。远景镜头与步行镜头共用视点、朝向和视角，单独计算远处的深度。潮位裁切山脚，水面按同一组山体的镜像计算倒影，岸边波纹随风变化。峰丛为参照桂林地貌设计的虚构山水。
- `environment.js` 从 Open-Meteo 分别获取天气与海面高度。默认跟随北京时间，菜单可以分别固定时段和模拟天气。天气影响能见度、天空、光照、降水、草木和海面。网络不可用时按太阳位置和潮汐周期估算，界面标注离线状态。

## 复测南门首屏与操作延迟

1. 通过本地 HTTP 服务打开构建产物的 `/island/?walk&stop=home`。使用 1100×620 视口、DPR 1、自动画质和默认跟随镜头，模拟 120 毫秒延迟、下行 10 Mbit/s、上行 4 Mbit/s。用新浏览器上下文测首次加载，再在同一标签页访问同一网址测缓存加载。
2. 从导航开始计时，单独记录 `light.render()` 首次返回和浏览器合成画面中第一次看见南门的时刻。可用 Chromium 的 `Page.startScreencast` 逐帧采集，按 `metadata.timestamp` 对齐 `performance.timeOrigin`。
3. 看到南门后按住 W。从键盘事件的 `timeStamp` 算到画面首次显示角色移动，核对角色附近的画面变化。只计输入处理函数或首帧提交时间，会漏掉排队、绘制和合成的延迟。

`npx playwright test tests/island.spec.ts tests/excursions.spec.ts tests/scenes.spec.ts --workers=1` 检查启动时机、远近景连续性和实时切档。
