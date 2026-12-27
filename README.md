# Codex × Antigravity

**GPT 出计划，反重力干活，GPT 验收。**<br>
Codex plans. Antigravity executes. Codex verifies.

[中文安装指南](#安装) · [English](README.en.md)

## 一句话安装

将下面这行发给能联网、能在你 Windows 电脑上执行命令的 Codex。

```text
帮我安装这个项目 https://github.com/handsomeyang12-create/codex-antigravity-collab
```

需要已安装 Codex、Antigravity 桌面版和 [Node.js 22+](https://nodejs.org/)。安装包含 **Codex Skill 和 Antigravity 桌面插件**。如果应用提示审核插件权限，请自行查看并确认。

### 给执行安装的 AI

仅在用户明确请求安装时执行。确认当前是用户的 Windows 本机，检查 `node -v`。将完整仓库克隆或解压到用户可写的独立新目录，保留目录供卸载。查看 `setup.mjs` 和插件代码后在仓库根目录依次执行以下命令，安装报错时停止。

```powershell
node setup.mjs install
node setup.mjs check
```

无需 npm 安装。不要只复制技能文件夹，也不要运行会暂停等待按键的 CMD 脚本。遇到已有版本请保留原文件，报告冲突路径。检查命令只验证安装文件和插件连接，不派发任务。若显示 `installed: true` 但 `connected: false`，说明文件已安装，请用户保存工作后重新打开两端并确认插件已启用，再运行检查。不要代用户关闭应用或批准权限。

## 使用示例

把下面这句话发给 Codex，把「我的网站」换成你在 Antigravity 桌面版里已有的项目名。

> GPT 出主意，反重力干活。让「我的网站」项目里的反重力只读检查首页，找出手机上横向滚动的原因。你来核对代码，先不要改文件。

Codex 会确定范围和验收标准，在指定的 Antigravity 项目里新建一条**可见对话**，等回复后再独立核验。你可以在 Antigravity 里查看进度，无需复制提示词、切换窗口或交出鼠标。

| 阶段 | 在哪里看 | 会发生什么 |
| --- | --- | --- |
| 制定计划 | Codex | 确认项目、目标、可改范围、验收方法 |
| 执行任务 | Antigravity 桌面版 | 插件创建对话，返回对话 ID，原有对话保留 |
| 验收结果 | Codex | 读取最终回复，检查实际文件、差异或测试。获准后才发起返工 |

## 安装

需要 Windows、能正常使用的 Codex 和 **Antigravity 桌面版**，以及已加入 PATH 的 [Node.js 22 或更高版本](https://nodejs.org/)。首次使用请先在 Antigravity 中打开目标文件夹并建好项目。仅安装 IDE 或命令行工具无法运行此插件。

1. 在仓库主页点 **Code → Download ZIP**，将整个压缩包解压到一个普通文件夹。
2. 双击 **`install.cmd`**。无需管理员权限、Python、npm 安装或额外 API Key。保留解压目录供卸载使用。
3. 保存工作后重新打开 Antigravity 和 Codex。在 Antigravity 的插件列表里确认 **Codex 桌面协作** 已启用。若出现审核提示，请先查看权限再决定是否启用。
4. 在新的 Codex 对话中发送下面这句话，检查连接且不创建任务。

```text
$antigravity-collab 检查连接并列出项目，不派发任务。
```

连接成功后，可在测试项目试一次往返。把「我的网站」替换成实际项目名。

```text
用 $antigravity-collab 在「我的网站」新建对话，要求反重力只回复“连接成功”，不读写文件。你读回结果后告诉我对话标题和原文。
```

## 使用边界

- **选项目** 支持项目全名、本机文件夹绝对路径或项目 ID。重名时用 ID。只发送用户授权的任务内容，模型和额度由两端各自的账号及设置决定。
- **等待** 保持 Codex 当前轮次运行。超时后按原对话 ID 查询，避免重复派发。已经结束的 Codex 对话不会自动唤醒。
- **权限** 插件可在你的 Antigravity 项目里创建真实任务，执行端可能修改文件。先用测试项目验证。任务经当前 Windows 用户的本地目录传递，同一账号下可写该目录的程序也能提交请求。仅在可信环境启用。两个客户端仍会按各自设置调用模型服务。
- **兼容性** 本项目是社区工具。桌面通信依赖 Antigravity 的本机 ConversationService、项目文件和日志格式，更新可能影响兼容性。连接检查只验证插件响应，完整往返以实际任务为准。参见 [Google 的 Sidecar 说明](https://antigravity.google/docs/sidecars/)。

## 安装位置与卸载

| 用途 | 位置 |
| --- | --- |
| Codex Skill | `%USERPROFILE%\.codex\skills\antigravity-collab`，已设置 `CODEX_HOME` 时使用其下的 `skills` |
| Antigravity 插件 | `%USERPROFILE%\.gemini\config\plugins\codex-antigravity` |
| 本机临时请求 | `%USERPROFILE%\AppData\Local\CodexAntigravityCollab\v1` |

任一安装目录已存在时，安装器都会停止。安装器不修改全局配置，不关闭应用。卸载时先等任务结束，关闭两端，双击同一解压目录下的 **`uninstall.cmd`**。卸载器只移除本版本安装且内容未变的组件，保留项目和对话。遇到自定义版本或文件变更时会停止，先备份并核对差异。

## 排查问题

| 现象 | 处理 |
| --- | --- |
| 提示找不到 Node.js | 安装 Node.js LTS 后重新打开应用，在终端运行 `node -v` 确认版本 |
| Codex 找不到技能 | 新开对话，确认安装目录与当前 Codex 的 `CODEX_HOME` 一致 |
| 连接失败 | 确认打开的是桌面版，插件已启用，重启后重新检查 |
| 找不到项目 | 先在桌面版创建普通项目，再列出项目。重名时指定项目 ID |
| 已创建对话但没有回执 | 检查原对话是否等待授权或仍在执行，记录 ID，勿重复发送 |

开发者可在 Windows 仓库根目录运行 `node --test tests/collab.test.mjs`。测试使用独立临时目录和模拟服务，不会提交真实模型任务。
