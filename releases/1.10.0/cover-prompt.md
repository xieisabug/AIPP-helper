# 自动化与分组

保留原有的琥珀色计时刻度。上方是「每日备份」任务卡，右下是管家的助手列表。「研发组」展开显示前端和测试助手，「内容组」收起。两张卡片沿同一方向倾斜，在右上方露出发光的刻度，左下留给 AIPP 叠加版本号和标题。

## 底图提示词

使用内置 imagegen 生成。

Use case: ads-marketing. A luxury, restrained background artwork for a software changelog banner about scheduled automation. Extreme wide panoramic 2.73:1 landscape, edge to edge. Inky warm charcoal black everywhere. On the RIGHT only, extreme macro product photograph of a high-end black anodized timer dial seen obliquely from above, its huge circular outer ring runs out of frame to the right and below. The leftmost edge of the dial is at 49 percent of the frame width. The dial is almost flush with the background, understated. A rhythmic arc of fine precisely engraved radial minute tick marks across the upper right quadrant, alternating long and short satin graphite strokes. A small section of the arc glows with luminous molten amber and rich tangerine orange, with a single brighter fine elongated index tick. Soft reflected warm light on machined dark metal, a glint of cool white on a finely beveled black rim, velvety film grain, softening toward the top right edge. Dial itself has a completely blank dark center, no hands. The left 45% and lower left must remain uninterrupted near-black, vignetted negative space for future type. A real dark studio still life, beautifully minimal, quiet and precise. No text, numbers, lettering, logos, screens, UI, words, badges, frames, hands, pointers, cables, clock numerals, gears or buttons. No other objects. Render just the full-bleed background.

## 产品画面

用 AIPP 的 ScheduleResult 组件渲染深色任务卡，示例数据为「每日备份」、每天 22:00、待授权、2 项自动化步骤。分组使用 ContactDirectory 和 ButlerAvatar，以示例数据渲染，保留助手与群聊标签、分组箭头和新建分组按钮。联系人行只展示头像和名称。为封面调整光影、间距、字号和透视。网页画布 728 × 267，按 3 倍像素密度导出，用 ffmpeg 转为 WebP。卡片只作展示，实际操作在管家聊天中完成。
