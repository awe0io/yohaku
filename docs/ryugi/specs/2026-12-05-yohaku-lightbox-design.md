# Yohaku 图片灯箱 · 纸页

> Design: `.artideck/artifacts/document/yohaku-lightbox-design/doc.xml`（未提交，本文件是它的完整导出）· Boards: `artboard/yohaku-lightbox` · Approved: 2026-12-05

把 `feat/ramka-lightbox` 分支上已经换成 `@ramka/react` 的图片灯箱，按三轮画板定下的「纸页」设计重做外观和交互。读者在文章里点开一张图，看清它、读它的说明，翻同一篇里的其他图，然后回到原来读的地方。

## 为什么

现在的灯箱沿用通用查看器的样子：圆形灰按钮、方形缩略图、说明压在底部，和 Yohaku 文章的纸感、衬线说明、80px 分隔线不是一回事。Artideck 的文档灯箱也是基于 ramka 的，但它的外观是中性的文档界面，不能直接拿来用。Yohaku 的灯箱要像把一张冲印的照片放在纸上：图是主角，说明跟着图走，周围的东西都退后。

## 目标、非目标、反目标

- **目标**：Web 端所有能点开放大的文章图片（Markdown 图片、`Gallery` 相册、富文本宿主通过 `openPhotoGallery` 打开的图）都用同一套纸页外观。桌面和手机两种布局，浅色和深色主题都要有。
- **目标**：在 `feat/ramka-lightbox` 现有的 `PhotoLightbox` / `PhotoZoom` / `ZoomGroup` 结构上改，保留画廊数据层（订阅、排序、焦点恢复），只把 ramka 的调用迁移到 0.1.x。
- **非目标**：Yohaku 的 iOS 应用；编辑器里的图片；视频。
- **非目标**：图片下载、分享、原图链接这类新功能，这次不加。
- **反目标**：黑色沉浸背景和玻璃胶囊控件（第 1 轮的「暗房」）；把整页染成照片颜色的彩纸（第 2 轮的 12%）；从正文放大飞出的 morph 动画（第 3 轮没选）。

## 视觉方向

| 维度 | 决定 |
| --- | --- |
| 谁、做什么 | 读者在读一篇随笔或游记，想看清某张图、读说明，顺便翻一下同篇的其他图，看完回到原来的位置。 |
| 气质 | 安静；像冲印的照片；跟着文章走，不像一个独立的应用。 |
| 世界 | 纸、冲印照片、印样（contact sheet）、写在照片背面的拍摄参数。中性色用 Yohaku 自己的纸色和 neutral 色阶，不引入新颜色。 |
| 重点 | 图片本身和它下面的说明。其余控件都是淡色的小元素。 |
| 标志细节 | 说明上方那条 80px 细线加衬线说明文字，和正文里 `figcaption` 的样子一样；缩略图保持原比例，像一张印样。 |

## 画板上定下的选择

画板：[artboard/yohaku-lightbox](ryugi:artboard/yohaku-lightbox)。下面每一条都写清楚了，不打开画板也能照着做。

| 轮次 | 问题 | 选择 | 画板 |
| --- | --- | --- | --- |
| 1 | 整体方向 | 纸页：图像是一张放在纸上的照片，说明跟着图走 | [artboard/yohaku-lightbox#r1-paper](ryugi:artboard/yohaku-lightbox#r1-paper) |
| 2 | 桌面怎么翻相册 | 底部缩略图条，加上两侧箭头（推荐的是只留箭头，没被选） | [artboard/yohaku-lightbox#r2-nav-thumbs](ryugi:artboard/yohaku-lightbox#r2-nav-thumbs) |
| 2 | EXIF 放在哪 | 说明下面一行等宽小字 | [artboard/yohaku-lightbox#r2-exif-line](ryugi:artboard/yohaku-lightbox#r2-exif-line) |
| 2 | 放大看细节时周围留什么 | 只留 ×，其他都收起 | [artboard/yohaku-lightbox#r2-zoom-hide](ryugi:artboard/yohaku-lightbox#r2-zoom-hide) |
| 2 | 纸要不要带照片颜色 | 带 6% | [artboard/yohaku-lightbox#r2-tint-6](ryugi:artboard/yohaku-lightbox#r2-tint-6) |
| 2 | 手机上怎么知道第几张 | 顶部计数 + 底部小点 | [artboard/yohaku-lightbox#r2-phone-dots](ryugi:artboard/yohaku-lightbox#r2-phone-dots) |
| 3 | 打开和关闭怎么过渡 | 纸页淡入，图片轻轻放大一点（推荐的是从正文放大，没被选） | [artboard/yohaku-lightbox#r3-open-fade](ryugi:artboard/yohaku-lightbox#r3-open-fade) |
| 3 | 缩略图长什么样 | 保持原比例，像一张印样 | [artboard/yohaku-lightbox#r3-thumb-sheet](ryugi:artboard/yohaku-lightbox#r3-thumb-sheet) |
| 3 | 鼠标不动时收不收起控件 | 一直在 | [artboard/yohaku-lightbox#r3-idle-keep](ryugi:artboard/yohaku-lightbox#r3-idle-keep) |

## 规格

数值都取自画板上的页面（`.artideck/artifacts/artboard/yohaku-lightbox/pages/lightbox/` 下的 `paper.css`、`paper-r2.css`、`open.js`）。颜色一律用 Yohaku 已有的变量：`--color-paper`、`--color-neutral-1` 到 `-10`、发丝线 `rgba(24,24,27,.08)`（深色 `rgba(255,255,255,.1)`）、whisper 阴影 `0 4px 24px rgba(0,0,0,.05)`（深色 `.3`）、`--ease-spring`。

### 桌面（宽度 ≥ 640px）

- **底色**：`color-mix(in oklab, <当前图片 accent> 6%, var(--color-paper))`，换页时 `background-color` 用 520ms ease 过渡。图片没有 accent 时就是纯纸色。背景不透明，不是半透明遮罩。
- **顶栏**：高 64px，左右内边距 28px / 20px。左边是计数，用两位补零的格式 `04 / 06`，衬线 13px，字距 0.08em，`neutral-7`，数字等宽。右边依次是放大（18px 图标）和关闭 ×（20px），按钮 36px 圆形，平时 `neutral-6`，悬停时底色 `neutral-2`、图标 `neutral-9`。
- **照片**：每页内边距 72px 128px，底部留给缩略图条的空间是 116px（40 + 76）。图片按 contain 适配，圆角 6px，外加一圈发丝线和 whisper 阴影。图片最大高度要扣掉说明区：没有 EXIF 时扣 64px，有 EXIF 时扣 88px。
- **说明**：在图片正下方，跟着每一页一起滑动，不固定在屏幕底部。上边距 18px，先是一条 80×1px 的 `neutral-4` 细线，间距 10px，下面是衬线 15px/1.6、`neutral-8`、字距 0.02em 的文字，居中。图片没有说明时，细线也不显示。
- **EXIF 行**：在说明下方 6px，等宽字体 12px/1.5，`neutral-6`，内容为 `设备 · 焦距 · f/光圈 · 快门 · ISO`，数据来自 `useImageExifData(src)`，拼法和现有的 `formatImageExifRows` 一致，只用当前页的图。读不到 EXIF 时这一行不出现，也不占位。
- **两侧箭头**：左右各一块宽 120px 的透明热区，上下各让出 64px，图标是 22px 的 chevron，`neutral-6`。第一张没有左箭头，最后一张没有右箭头，直接隐藏，不是置灰。
- **缩略图条（印样）**：贴底 20px 居中，间距 8px，高 40px，宽 = 40px × 图片宽高比（竖图就是窄条），圆角 2px，底对齐。未选中的透明度 0.45，选中的为 1，外加一圈双环 `0 0 0 2px paper, 0 0 0 3px neutral-8`，过渡 200ms。图多到放不下时横向滚动，并让当前那张保持在可见范围内（现有的 scrollIntoView 逻辑保留）。缩略图条和箭头一直显示，鼠标不动时也不自动收起。
- **翻页**：滑动动画用 `transform 520ms var(--ease-spring)`。键盘 ← → 、箭头热区、点缩略图三种方式都走这个动画（ramka 的按钮和键盘默认是瞬间切换，需要像 Artideck 那样在每页内部加一段位移；见下文「实现路径」）。
- **放大**：进入放大状态后（双击、捏合、Ctrl/⌘ + 滚轮、放大按钮），只留下 × 。计数、放大按钮、箭头、说明、EXIF、缩略图都淡出（opacity 0），顶栏背景改成从纸色到透明的渐变，免得 × 压在图片上看不清。缩回原大小后这些控件再淡入。

### 手机（宽度 < 640px）

- 颜色和桌面一样，跟随站点主题；画板上的手机都是深色主题，看到的就是深色纸。
- 顶栏放在安全区下方，高 48px：左边计数（格式同桌面），右边一个 ×（22px）。没有放大按钮，用捏合或双击放大。
- 每页内边距 120px 16px；图片圆角 4px；说明 14px，左右各留 12px，居中。
- 没有箭头，也没有缩略图条。底部（安全区上方 18px）是一排 4px 的小点，间距 6px，普通点 `neutral-4`，当前点 `neutral-7`。
- 保留现有的左右滑动翻页和下拉关闭；下拉时顶栏和底部小点淡出，和现在 `[data-pulling]` 的处理一样。

### 打开和关闭

- 关掉 View Transitions 的 morph（`viewTransition={false}`），改成淡入淡出。
- 打开：整层不透明度 0→1，220ms ease-out；同时当前图片从 `scale(.96)` 回到原大小，480ms `--ease-spring`。
- 关闭：整层不透明度 1→0，180ms ease-in；图片同时缩回到 `.96`。焦点回到打开它的那张图（现有的 `restoreFocus` 保留）。
- 关闭方式：Esc、点 ×、点图片和说明以外的空白纸面、手机下拉。点图片本身不关闭。
- 开启「减少动态效果」（`prefers-reduced-motion`）时，淡入淡出、翻页、缩放的动画都变成瞬间完成（保留现有的规则）。

### 只有一张图

不显示计数、箭头、缩略图条和手机上的小点；顶栏只有放大按钮和 ×（手机上只有 ×）。说明和 EXIF 行照常显示。

## 数据

- `Photo`（`apps/web/src/lib/photo-zoom.ts`）增加可选的 `accent` 字段。`ZoomedImage` 已经能拿到 `accent || imageMeta?.accent`，传给 `PhotoZoom` 就行；Lexical 图片节点也有 `node.accent`（见 `extract-lexical-images.ts`）。
- `openPhotoGallery` 目前只传 `images: string[]`，除了当前那张，其他图都没有 alt。这份数据来自 `yohaku-oss` 子模块（公开仓库）里 `@yohaku/rich-content` 的 `OpenImagePayload`，在 `create-renderer.tsx` 里组装。我的决定：在这个载荷上加一个可选字段 `items?: {src, caption, accent, width, height}[]`，`images: string[]` 原样保留，所以 iOS 应用那边的桥接不用改，多出来的字段直接忽略。这项改动在 `yohaku-oss` 里提交，主仓库更新子模块指针；推送到公开仓库前先确认。宽高拿不到时，缩略图按 1:1 显示，底色退回纯纸色。
- 灯箱里的说明和文章里看到的 figcaption 必须是同一段文字。富文本图片沿用 `@haklex/rich-renderer-image` 的 `getCaptionText` 规则：有 `caption` 就用 `caption`；没有的话，只有 `alt` 以 `!` / `¡` 开头时才用 alt（去掉这个前缀），否则不显示说明。Markdown 图片按文章里的规则用 `title || alt`。`alt` 本身仍然作为图片的无障碍文本。

## 实现路径

1. **基于最新 main 重建分支**
   `feat/ramka-lightbox` 只有一个提交 `48d8e5427`，是三周前基于 main 做的，用的是 `@ramka/react` 0.0.2。先把它 rebase 到当前 main，再升级到 0.1.1（我的决定）：0.1.x 按 `itemId` 标识每一张图、去掉了 `count`，点缩略图也不再走 view transition，这样三种翻页方式才能共用同一段 520ms 的滑动，Artideck 的 `slide-nav.ts` 也能直接参考。画廊的数据层（`createPhotoGallery` 的订阅、排序、焦点恢复）保留，只把 `Trigger` / `Item` / `handle` 的调用改成 0.1.x 的写法，同时更新 `photo-zoom.test.ts`。
2. **结构**
   改 `PhotoLightbox.tsx`：顶栏放计数、放大、关闭；箭头改成两侧热区；说明和 EXIF 行从底部 footer 移到每个 `Lightbox.Slide` 里、放在图片下面；缩略图条留在底部，每个缩略图带上自己的宽高比；手机布局用 CSS 断点切换，不再单独写一套组件。
3. **外观**
   重写 `apps/web/src/styles/image-zoom.css`，换成上面的规格。底色 6% 用 CSS 变量 `--photo-accent`，在切换到当前页时设置。
4. **动效**
   Root 上设置 `viewTransition={false}`，在 ramka 打开或关闭的状态属性上做淡入淡出和 .96 的缩放。翻页的弹簧位移参考 Artideck 的 `slide-nav.ts`（ryugi-cloud 仓库 `packages/artifacts/src/document/viewer/features/lightbox/`）。
5. **数据**
   加上 `accent`，改 `openPhotoGallery` 的入参，EXIF 只给当前页调用 `useImageExifData`。
6. **验证**
   在 `/dev-demos/photo-viewer` 里覆盖这些情况：单张图、6 张图、12 张以上需要滚动的相册、有竖图、没有说明、没有 EXIF、深色主题、宽度 390px 的手机；再用一篇真实的文章走一遍打开 → 翻页 → 放大 → 关闭，最后和画板对照。

## 留给实现者

- 组件怎么拆、文件怎么组织，以及 ramka 各个部件怎么组合，只要视觉和交互符合规格就行。
- 缩略图的图片来源（用 `currentSrc` 还是另外请求一张小图）。
- 说明很长时怎么处理：我的建议是最多 3 行，再多就在说明区内滚动，和现在一样。
- EXIF 读取失败或比较慢时怎么占位：我的建议是不占位，读到了再淡入，避免图片跳动。

## 用到的制品

- 画板 `artboard/yohaku-lightbox`（本仓库 `.artideck/artifacts/artboard/yohaku-lightbox/`，[在线链接](https://artideck.dev/a/bsAFx7lLnHypx51nvV4wB)）：三轮共 11 个问题，结论见上表。示例照片来自 picsum，EXIF 数值是示意，不是真实数据。
- Artideck 文档灯箱（ryugi-cloud 提交 `2282e872e`）：同样基于 ramka，翻页弹簧和点空白关闭的写法可以参考。
