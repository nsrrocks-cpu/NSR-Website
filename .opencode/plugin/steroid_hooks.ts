import type { Plugin } from "@opencode-ai/plugin"

export const SteroidHooks: Plugin = async () => {
  return {
    "experimental.chat.system.transform": async (_input, output) => {
      output.system.push(`<orchestrator-enforcement>
- Before editing code on any non-trivial task, call \`skill_forge_discover\` to check/install relevant skills.
- Delegate planning to @architect, UI to @frontend-craft, SEO to @seo-growth, and browser/DOM checks to @qa-verifier in parallel.
- Never claim a UI or website fix works without running a build/lint check or Playwright/DOM verification.
</orchestrator-enforcement>`)
    },

    "tool.execute.before": async (input, output) => {
      if (input.tool === "bash") {
        const cmd = String(output.args?.command || "")
        if (/rm\s+-rf\s+\/(\s|$)/.test(cmd)) {
          throw new Error("Blocked dangerous root deletion command.")
        }
      }
    },
  }
}
