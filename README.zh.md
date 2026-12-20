# 对话导航栏 · dsh-folder-tree

给 DeepSeek Harness 侧栏加上文件夹、筛选 Tab 和搜索。不离开侧栏就能把工作区与对话分组收好，按条件筛到眼前，或按会话名和提问内容找回一次对话。

[English](README.md)

![对话导航栏——DSH 侧栏里的文件夹](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/folders.png)

## 安装

在 DSH 插件市场搜索 **dsh-folder-tree** 安装，或运行：

```bash
dsh plugin --profile <profile> add @zxncjxzg/dsh-folder-tree
```

需要 DeepSeek Harness `0.2.1-rc.5` 或更新版本。

## 功能

### 工作区与会话文件夹

- 工作区文件夹最多两层。拖动工作区进出文件夹，排序、折叠、就地改名、给文件夹选颜色。
- 每个工作区有自己独立的一套会话文件夹，只有一层。没进文件夹的会话仍直接留在工作区下。
- 没建文件夹时界面和原生一致：不多一行标题、不出现「未分组」、不弹引导。
- 删除文件夹只是把里面的工作区或会话移回未分组，不会删掉它们；确认框会写明将移出哪些内容。
- 文件夹名称、颜色、顺序和折叠状态重启后保留。

### 筛选 Tab

![侧栏顶部的筛选 Tab](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/tabs.png)

- **全部** 始终一键可达。
- 内置 **颜色**、**待处理**、**今日** 三个 Tab，分别只看标过色的会话、在等你的会话和今天的会话。
- 也可以新建 Tab：按背景色、运行状态、时间范围、工作区和／或文件夹组合条件，会话要同时满足该 Tab 的全部条件。
- Tab 页设置可改名、隐藏、删除，并支持拖动和键盘调整顺序；每个 Tab 还有独立的工作区范围筛选。

![Tab 页设置](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/tab-settings.png)

### 搜索

- 按会话名称、我的提问和文件夹名称搜索。
- 搜索可限定到某一个工作区。
- 选中文件夹结果，插件会展开文件夹树并定位到它。

### 会话操作

- 置顶／取消置顶、归档／取消归档、重命名、派生、复制会话 ID、定位到工作区。
- 把会话移动到另一个工作区。
- 进入多选，一次删除多个会话。

文件夹视图保留了原生的全部工作区与会话操作。

### 自动标色

- 会话开始运行时，给还没有颜色的会话标上自动标色。
- 在 **设置 → 对话导航栏**（英文界面：**Settings → Session Navigator**）里开关或换颜色。
- 默认颜色是 `#3f9f6e`。

![自动标色设置](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/settings.png)

## 数据与隐私

- 文件夹结构、颜色和偏好由插件 Host 存在本机：`<DSH home>/dsh-folder-tree/folders.v1.json`（默认 `~/.dsh/dsh-folder-tree/folders.v1.json`）。
- 插件不发起网络请求，不向任何地方发送数据。
- 停用或卸载插件后恢复原生侧栏浏览器；数据文件仍留在磁盘上。

## 兼容性

- 目标 DeepSeek Harness `0.2.1-rc.5` 及以上；在 DSH `0.3.0-rc.4` 上验证。
- 插件会接管原生侧栏工作区浏览器来绘制文件夹树。若 DSH 更新改动了这个浏览器的界面契约，可能需要更新插件。
- 桌面端与 Web 界面均可用。

## 开发

```bash
npm test
npm run check
```

## 许可

MIT
