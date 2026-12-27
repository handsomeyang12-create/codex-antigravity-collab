# Codex × Antigravity

**Codex plans. Antigravity executes. Codex verifies.** · [中文](README.md)

Send a task from Codex to a visible chat in an existing Antigravity desktop project. The skill asks Codex to define acceptance criteria, wait for the same chat to finish, then check the files or tests independently. The plugin leaves existing chats alone.

## Install with a local AI assistant

Send this line to Codex on a Windows PC with internet and local terminal access.

```text
Please install this project https://github.com/handsomeyang12-create/codex-antigravity-collab
```

For an explicit installation request, check for Node.js 22+, Codex and Antigravity desktop. Clone or extract the full repository into a new folder and keep it for removal. Review the installer and plugin, then run `node setup.mjs install` from the repository root. This installs both components. Stop on conflict and preserve existing files. On success run `node setup.mjs check` to verify files and ping the plugin without sending a task. If installed but disconnected, ask the user to reopen both apps and check plugin permissions before rechecking. Leave permission approvals to the user.

## Manual installation on Windows

1. Set up Codex, the Antigravity **desktop app** and [Node.js 22+](https://nodejs.org/) on PATH. Open your project in Antigravity first.
2. Select **Code → Download ZIP**, extract the entire archive and double-click **`install.cmd`**. Keep the extracted folder. No npm packages, Python or additional API key required.
3. Reopen both apps after saving your work. In Antigravity, check that **Codex 桌面协作** is enabled. Review any permission prompts yourself.
4. Start a new Codex conversation and ask:

```text
Use $antigravity-collab to check the connection and list my projects. Do not send a task.
```

Then replace “My Site” with an actual project name:

> Use $antigravity-collab in “My Site”. Ask Antigravity to reply with just “Connected” without reading or editing files. Return the chat title and exact reply.

For real work, describe what may change and how to test it. Select a project by exact name, absolute folder path or ID. Use the ID if names overlap. Keep the Codex turn active while waiting. A timeout means check the same chat again. Never resend blindly.

## Scope and compatibility

The installer writes to `~/.codex/skills/antigravity-collab` (or under `CODEX_HOME/skills`) and `~/.gemini/config/plugins/codex-antigravity`. If either destination exists, installation stops. It leaves global settings alone.

While enabled, the plugin creates real tasks with the permissions of your Antigravity project. Trust other programs running as your Windows user. Any process that can write to `~/AppData/Local/CodexAntigravityCollab/v1` can submit requests. Both apps use their own model services and quotas.

This community integration depends on the desktop ConversationService, local project records and transcript format. App updates can affect compatibility. A successful ping checks the plugin only. See [Google's sidecar documentation](https://antigravity.google/docs/sidecars/).

## Uninstall and test

Finish active tasks, close both apps and double-click **`uninstall.cmd`** from the same extracted folder. It checks both components before removing unchanged files. Projects and conversations remain intact.

On Windows, run `node --test tests/collab.test.mjs` for isolated installation tests and a simulated round trip with no model calls.
