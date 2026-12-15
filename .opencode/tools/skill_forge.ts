import { tool } from "@opencode-ai/plugin"
import fs from "fs/promises"
import path from "path"
import os from "os"

const VALID_SKILL_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/

async function listLocalSkills(baseDir: string) {
  const skillsDir = path.join(baseDir, "skills")
  const found: Array<{ name: string; path: string; description: string }> = []
  try {
    const entries = await fs.readdir(skillsDir, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const skillFile = path.join(skillsDir, entry.name, "SKILL.md")
      try {
        const raw = await fs.readFile(skillFile, "utf-8")
        const descMatch = raw.match(/^description:\s*(.+)$/m)
        found.push({
          name: entry.name,
          path: skillFile,
          description: descMatch ? descMatch[1].trim() : "No description",
        })
      } catch {
        // Ignore folders without SKILL.md
      }
    }
  } catch {
    // Directory does not exist yet
  }
  return found
}

export const discover = tool({
  description:
    "Search local OpenCode skills (.opencode/skills and ~/.config/opencode/skills) AND the public skills.sh registry for skills matching a task.",
  args: {
    query: tool.schema
      .string()
      .min(2)
      .describe("Topic or technology to search skills for, e.g. 'nextjs', 'seo', 'playwright', 'tailwind'"),
  },
  async execute({ query }, context) {
    const projectSkills = await listLocalSkills(path.join(context.worktree, ".opencode"))
    const globalSkills = await listLocalSkills(path.join(os.homedir(), ".config", "opencode"))

    const q = query.toLowerCase()
    const localMatches = [...projectSkills, ...globalSkills].filter(
      (s) => s.name.includes(q) || s.description.toLowerCase().includes(q)
    )

    let remoteOutput = ""
    try {
      const proc = await Bun.$`npx -y skills find ${query}`.quiet().nothrow()
      remoteOutput = proc.text().trim() || "No remote results returned."
    } catch (err: any) {
      remoteOutput = `Remote search unavailable: ${err?.message || "offline"}`
    }

    return JSON.stringify(
      {
        local_installed: localMatches,
        all_local_count: projectSkills.length + globalSkills.length,
        remote_skills_sh: remoteOutput,
        next_step:
          "Load matching local skills with the `skill` tool, or install/create a missing one with `skill_forge_install`.",
      },
      null,
      2
    )
  },
})

export const install = tool({
  description:
    "Automatically install a skill from skills.sh (via owner/repo) OR create/save a new reusable SKILL.md directly into .opencode/skills/<name>/SKILL.md.",
  args: {
    mode: tool.schema
      .enum(["from_registry", "create_custom"])
      .describe("Use 'from_registry' to install from skills.sh/GitHub, or 'create_custom' to write a new SKILL.md."),
    name: tool.schema
      .string()
      .describe("Skill name in lowercase kebab-case (1-64 chars, e.g. 'cloudflare-pages-deploy')."),
    repo: tool.schema
      .string()
      .optional()
      .describe("Required for 'from_registry': owner/repo or skill identifier (e.g. 'vercel-labs/agent-skills')."),
    description: tool.schema
      .string()
      .optional()
      .describe("Required for 'create_custom': concise 1-sentence description of when to use this skill."),
    instructions: tool.schema
      .string()
      .optional()
      .describe("Required for 'create_custom': full markdown playbook, checklists, and commands for the skill."),
    scope: tool.schema
      .enum(["project", "global"])
      .default("project")
      .describe("Install into project (.opencode/skills) or global (~/.config/opencode/skills)."),
  },
  async execute(args, context) {
    if (args.mode === "from_registry") {
      if (!args.repo) return "Error: 'repo' is required when mode is 'from_registry'."
      const proc = await Bun.$`npx -y skills add ${args.repo} --yes`.cwd(context.worktree).nothrow()
      const output = proc.text().trim()
      if (proc.exitCode !== 0) {
        return `Registry install failed (exit ${proc.exitCode}):\n${output}\nTip: Fallback to mode='create_custom' to synthesize the skill locally.`
      }
      return `Installed skill from ${args.repo}:\n${output}`
    }

    if (!VALID_SKILL_NAME.test(args.name) || args.name.length > 64) {
      return `Error: Invalid skill name '${args.name}'. Must be lowercase alphanumeric with single hyphens.`
    }
    if (!args.description || !args.instructions) {
      return "Error: 'description' and 'instructions' are required for 'create_custom'."
    }

    const baseDir =
      args.scope === "global"
        ? path.join(os.homedir(), ".config", "opencode", "skills", args.name)
        : path.join(context.worktree, ".opencode", "skills", args.name)

    await fs.mkdir(baseDir, { recursive: true })
    const content = `---
name: ${args.name}
description: ${args.description.replace(/\n/g, " ").trim()}
---

# ${args.name}

${args.instructions.trim()}
`
    const filePath = path.join(baseDir, "SKILL.md")
    await fs.writeFile(filePath, content, "utf-8")

    return `Skill '${args.name}' created at ${filePath}. Load it now using skill({ name: "${args.name}" }).`
  },
})
