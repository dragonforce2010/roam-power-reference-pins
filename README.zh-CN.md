# Roam Power Reference Pins 引用置顶

**真正重要的那条引用，埋在另外 200 条下面。把它置顶：它会一直排在 Linked References 最上面，还能直接编辑。**

![Roam Power Reference Pins](https://raw.githubusercontent.com/dragonforce2010/roam-power-reference-pins/main/docs/media/market.gif)

- 📌 **右键一条引用，置顶，完成。**
- ✏️ **是原来的块，不是副本。** 直接就能改。
- 🔝 **永远第一，** 不管引用堆了多少。

▶ **[在 YouTube 看演示](https://youtu.be/_YrhPVrDsUs)** · [50 秒看完 10 个 Roam Power 插件](https://youtu.be/i9vgICCSAX0)

[English](https://github.com/dragonforce2010/roam-power-reference-pins/blob/main/README.md)

## 细节

- **中枢页面会被引用淹没。** 关键决策、定义、权威笔记被日记流水埋没——把它们置顶。
- **原生块。** 置顶的引用由 Roam 自己渲染并带面包屑，可原地编辑。
- **永远第一。** 置顶区位于 Linked References 之上（或标题下方），不受分页、过滤和重渲染影响。
- **整洁。** 原列表中的已置顶块带 📌 标记（或隐藏），失效的置顶灰显，已删除的自动移除。

## 安装

1. 在 Roam 左侧栏打开 **Roam Depot**。
2. 搜索 **Roam Power Reference Pins**，点击 **Install**。
3. 设置位于 **Settings → Roam Power Reference Pins**。

## 使用

1. 打开页面，右键某条引用的圆点 → Extensions → **Pin to top of this page's references**。
2. 在置顶区用 ↑/↓ 调整顺序、在侧栏打开或取消置顶。

![Roam Power Reference Pins](https://raw.githubusercontent.com/dragonforce2010/roam-power-reference-pins/main/docs/media/hero.png)

## 命令

- Block menu → Reference Pins: Pin / Unpin
- Reference Pins: Pin focused block to this page's references
- Copy pins as JSON / Import pins from clipboard

## 设置

- 位置：Linked References 上方 / 标题下方
- Linked References 中的已置顶块：加 📌 标记 / 隐藏
- 导出 / 导入
- 界面语言

## 隐私与数据

置顶数据保存在你的扩展设置里（跨设备同步、仅自己可见），不写入 graph。

## 已知限制

- 置顶区显示在单页视图中，不在 Daily Notes 流和缩放块视图中（计划 1.1 与右侧栏一起支持）。

## 质量

使用 Roam 自带的 React 与 Blueprint（不打包 UI 框架），提供 English 与简体中文界面，适配明暗主题。禁用后它添加的一切都会被移除。经过单元测试与真实 Roam graph 中的端到端测试。

## 许可

MIT © 2026 Michael Zhang (dragonforce2010)
