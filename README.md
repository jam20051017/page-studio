# 页面工坊 · HTML 可视化编辑器

[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f.svg)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/Vanilla%20JS-zero%20deps-f7df1e.svg)]()
[![Live Demo](https://img.shields.io/badge/demo-open%20in%20browser-ff5c00.svg)](https://jam20051017.github.io/page-studio/)

> **EN:** A zero-dependency visual HTML editor: drop in a page / folder / zip, edit text and images like a document, export clean HTML. Runs fully in your browser.

一个不用安装、双击就能用的网页编辑器。把网页文件、整个文件夹或 `.zip` 压缩包拖进来，像改文档一样改文字和图片，再导出为干净的 HTML。

纯前端、零依赖、零构建步骤，所有处理都在本机浏览器完成，不联网也不上传文件。推荐 Chrome / Edge。

## 在线体验

👉 **https://jam20051017.github.io/page-studio/**

打开后点「加载示例」即可试玩，或直接把自己的 HTML / 文件夹 / zip 拖进去。

## 功能

- **导入**：拖拽 / 选择文件 / 选择文件夹 / 选择 `.zip` / 直接粘贴 HTML 源码；多个页面时可搜索选择
- **隔离渲染**：导入页面通过 `iframe.contentDocument.open() + document.write()` 注入，原始样式不污染编辑器
- **文字编辑**：点选文字直接改写，支持加粗、字号、颜色、对齐、行高等排版
- **元素编辑**：插入元素、选中高亮、删除；图片可替换、删除、调大小与圆角
- **历史**：完整撤销 / 重做
- **预览**：编辑器 / 预览模式切换、设备宽度切换
- **导出**：下载干净的 HTML，自动清除编辑过程中注入的样式与标记
- **安全**：导入时移除 `script / noscript`、`on*` 属性与 `javascript:` 链接
- **持久化**：`localStorage` 会话恢复；支持 `file://` 直接打开

## 目录结构

```
index.html         应用外壳（三栏布局：结构大纲 / 画布 / 属性面板）
style.css          全部样式
app.js             全部逻辑（IIFE，约 1500 行）
build.mjs          打包脚本：内联样式与脚本，生成单文件版
dist/
├─ 页面工坊.html     单文件成品，可直接分发
└─ 使用说明.txt      面向最终用户的图文说明
```

## 使用

- 直接打开 `dist/页面工坊.html`（单文件版，推荐）
- 或打开根目录 `index.html` 使用源码版

重新生成单文件版：

```bash
node build.mjs
```

## 导出接口

页面暴露 `window.PageStudio = { load, export, download, state }`，便于测试与嵌入。

## 已知注意点

- 画布内容运行在 `#frame` iframe 内，拖入文件的 drag 事件会落在 iframe 文档上，父页面需显式接收并做 `preventDefault`，`dragover` 对非文件类型也必须 `preventDefault`，否则浏览器不会派发 `drop`。
- 历史快照基于 `body.cloneNode()` 后剥离 `data-wb-*` 属性，避免选中标记进入历史导致撤销失效。


---

## ⭐ 支持这个项目

如果它帮你省下了时间，欢迎点个 **Star**，也欢迎提 Issue 或 PR —— 这能让更多需要它的人看到。

- License: [MIT](./LICENSE)
