# AIPP 应用更新素材

每个完整版本有自己的短说明，每个主、次版本系列共用一份亮点和封面。桌面端比较本机升级前后的前两段版本号。从 1.9.2 升到 1.10.3 时展示一次 1.10 系列亮点，从 1.10.2 升到 1.10.3 时不弹。跳过多个系列也只介绍目标系列。全新安装不弹，用户仍可从「关于」手动查看。

| 场景 | 需要准备的文件 | 用户看到什么 |
| --- | --- | --- |
| 系列首发版 X.Y.0 | [date.txt](templates/date.txt)、[notes.md](templates/notes.md)、[highlights.md](templates/highlights.md)、cover.webp 和 cover-prompt.md | 本版短说明、本系列亮点和首发日期 |
| 修订版 X.Y.Z（Z 大于 0） | [date.txt](templates/date.txt)、[notes.md](templates/notes.md) | 本版短说明、系列亮点和截至本版的修订记录 |

每版在 `date.txt` 里写一行北京时间的发布日期，格式为 `YYYY-MM-DD`。定稿时核对日期，延期发布时同步修改。补录历史日期以 GitHub Release 的 `publishedAt` 转为北京时间为准。旧版 1.9.2 只保留原有短说明。

## 准备稿件

1. 在 `drafts/X.Y.Z/` 新建草稿，目录名不带 `v`。按实际需要复制模板，换掉所有双花括号占位符，删掉用不上的段落。草稿不会进入 helper 的静态资源。此项目的 Git 历史也可能公开，未公开的草稿不要推送。
2. 对照 AIPP 上一个应用标签以来的提交和实际操作。先写变化影响了什么人、在哪个场景能看到。短说明每条只讲一件事，通常一到三条。修复可以只写「修复重连后同一条提醒会出现两次的问题」。无需凑满分类。
3. 系列首发版的亮点稿用一个一级标题概括主题，建议 4 到 10 个汉字。引言说清最直接的好处，二级标题下讲明入口、动作和可观察的结果。兼容性变化和需要用户处理的事项放在对应段落。正文支持自然段和短列表，不放提交编号、HTML、图片链接或内部排障信息。写法参考 [工具授权](releases/1.9.2/highlights.md)。

## 为新系列生成封面

读完稿件再选画面。先写一句「本版变化怎样在画面中体现」，对照最近几版，改变主体、构图和配色。例如分组可以用分成几簇的玻璃片，跨设备接续可以用穿过两块不同材质平面的同一束光。不要沿用旧图或仅替换文字。用内置 imagegen 生成新图，保留最终提示词和选图理由到 `cover-prompt.md`。这个文件只供维护使用。

> 为 AIPP「{{主题}}」创作一幅约 2.73∶1 的超宽横幅。用{{主体及其排列}}表现{{用户能感受到的变化}}，主色为{{颜色}}，采用{{光线与材质}}。视觉重点在右侧，左下约四成留深色低细节空间，适合叠白字。边缘可裁切。整幅满版，无文字、版本号、标志、水印、界面和边框。

推荐宽度至少 1440 像素。确认构图后转为 WebP，例如在草稿目录运行 `ffmpeg -i original.png -c:v libwebp -quality 91 cover.webp`。原图和未选方案留在临时目录。版本号和标题由 AIPP 绘制。用实际标题检查 750 像素宽弹窗、800 × 450 的 Ask 窗口和窄窗口，确认标题不压住主体、正文可滚动，明暗主题均可读。

## 自动更新镜像

应用发版成功后由 AIPP Actions 向 `POST /api/updates/sync` 发送 `{"version":"vX.Y.Z"}`，使用与 Actions 同名的 Worker Secret `AIPP_UPDATE_HOOK_TOKEN` 做 Bearer 认证。Worker 的 `UPDATES` 绑定指向私有桶 `aipp-updates`。Hook 从固定的 AIPP Release 下载 `mirror-assets.json` 并在桶内缓存为 `vX.Y.Z/_release.json`，按清单逐个流式上传并校验 SHA-256。单次请求最多复制四个文件，返回 202 时 Actions 继续请求，返回 200 时完成。已验证的对象会被复用。

全部文件就绪后，Worker 只替换各平台的下载地址，条件写入 `/updates/latest.json`，保留本次和上一次完整发布。镜像包路径为 `/updates/vX.Y.Z/文件名`。重复或过期的通知不会回退版本。缺少新清单的历史版本可从已发布的 GitHub Release 读取 `tag_name` 与 `assets`（含 name、size、state、digest）补入对应的私有 `_release.json`，再调用同一 Hook。发布说明仍由 `/releases/` 独立提供。

## 验证和发布

1. 本地运行 `node scripts/build-releases.mjs --draft X.Y.Z`，只生成 `tmp/release-preview/X.Y.Z.json`。修订版自动读取 `releases/X.Y.0/` 的亮点和封面。在同版本 AIPP 中把 `AIPP_RELEASE_FILE` 指向它再构建预览。用同一个目标版本分别检查跨系列升级和同系列升级，只有前者自动弹窗，两者均可手动查看。
2. 在获准发版后，把定稿移到 `releases/X.Y.Z/`。运行 `node --test tests/releases.test.mjs` 与 `pnpm run build`。构建只将定稿生成到 `dist/client/releases/<版本号>.json`。核对所有版本保留，缺图、原样重复封面、残留模板标记会报错；图片是否贴合主题要人工核对。
3. **先发布 helper，再推 AIPP 标签。** 用 `pnpm run deploy` 部署 helper，下载对应版本的 JSON，核对版本、短说明及能否正确解码封面。再按 AIPP 的开发指南检查并发布。已发布的目录保留，后续版本另建目录。

文件路径为 `https://aipp-helper.xiejingyang.com/releases/X.Y.Z.json`。`version`、`notes` 对应本版，`highlights.version` 固定为同系列的 X.Y.0，`highlights.date` 为系列首发日期，`highlights.body`、`highlights.cover` 分别包含首发稿和 WebP 的 Base64。`patches` 按版本号从高到低列出同系列截至本版的修订版，每项包含 `version`、`date`、`notes`。首发版的列表为空。预览时仅当前版本取草稿，历史记录从定稿读取。安装后可离线查看，更新接口仍只展示本版短说明。
