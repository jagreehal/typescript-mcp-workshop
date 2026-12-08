---
title: 'Exercise 4: An agent skill'
---

# Exercise 4: An agent skill

Your server gives the agent **capabilities**: tools it can call. A
[skill](https://agentskills.io/) gives it **know-how**: when to use those
tools, in what order, and what not to do. You'll write a skill that plans a
shopping trip for an event, then have your server hand it out, so everyone
who connects gets it.

Keep the store running and your agent connected.

> **Behind?** `cp workshop/solutions/exercise3/* workshop/`

## Step 1: Where skills live

A skill is a folder with a `SKILL.md` in it, and optionally more files:

```text
event-shopping-planner/
├── SKILL.md                 name, description, instructions
└── references/
    └── quantity-guide.md    read only when SKILL.md points at it
```

The agent loads only the **name and description** of every skill up front.
When your request matches a description, it reads the rest of `SKILL.md`,
and reads other files only if the instructions send it there. So a hundred
skills cost a hundred descriptions, not a hundred documents.

| Agent                     | Project skills folder                                         |
| ------------------------- | ------------------------------------------------------------- |
| GitHub Copilot in VS Code | `.agents/skills/` (also `.github/skills/`, `.claude/skills/`) |
| Claude Code               | `.claude/skills/`                                             |

## Step 2: Write it

Create `.agents/skills/event-shopping-planner/SKILL.md` (Copilot) or
`.claude/skills/event-shopping-planner/SKILL.md` (Claude Code). Start from
[the solution's](solutions/exercise4/skills/event-shopping-planner/SKILL.md)
and change the products and occasions to fit your store. The shape:

```markdown
---
name: event-shopping-planner
description: Plan and buy from the store MCP server for an event, such as a party, brunch, or team meeting, for a number of guests and a budget. Use when the user asks what to buy for an event or wants to shop for a group.
---

# Event shopping planner

## Workflow

1. **Gather the details.** Occasion, number of guests, budget. If the count or the budget is missing, ask before calling any tool.
2. **Check the inventory.** Call `list_products`. Never guess names, prices or stock. Prices are in pence.
3. **Plan the quantities.** Pick products and a quantity of each that serves every guest.
4. **Fit the budget and stock.** If it doesn't fit, cut or swap, and say what you traded off.
5. **Present the plan.** A table of Product, Quantity, Unit price, Subtotal, then the total.
6. **Buy only after approval.** Then call `buy_product` once per line.
7. **Wrap up.** Summarise what was bought. If `show_inventory_chart` exists, call it.

## Rules

- Use only the store's tools for stock and purchases. Don't read the server's source code.
- Never call `buy_product` before the user approves the plan.
```

What makes it work:

- The **description** says what _and when_, in words a user would say. It's the only part the agent sees before choosing.
- The **workflow** names your tools and their order. Tool schemas say how to call one tool; only a skill can say how to combine them.
- The **rules** are guardrails a schema can't express.

## Step 3: Try it

Start a **new** chat so the agent discovers the skill. Type `/` and look for
`event-shopping-planner`. Then, without naming it:

```text
I'm hosting 12 people for brunch on Saturday and can spend £60. What should I get?
```

The agent should read `SKILL.md`, call `list_products`, and show a plan
**without buying**. Approve it, and confirm each purchase in the form from
exercise 3. Two layers: the skill asks about the plan, the server asks about
each purchase, even when no skill is loaded.

Then test the gap-filling rule:

```text
Help me shop for a party
```

It should ask for the guest count and budget before touching a tool.

If the agent doesn't pick the skill on its own, call it by name:

```text
/event-shopping-planner 8 people, team meeting, £40 budget
```

> **Ignored skill?** The description is usually why. Use the words people
> say, and keep it narrow enough not to match unrelated requests.

## Step 4: Add a reference file

Create `references/quantity-guide.md` inside the skill folder: a table of
items per guest by occasion, and a rule or two (round up; no product more
than half the order). See [the solution's](solutions/exercise4/skills/event-shopping-planner/references/quantity-guide.md).

Point step 3 of the workflow at it:

```markdown
3. **Plan the quantities.** Read [the quantity guide](references/quantity-guide.md), then choose quantities that follow it.
```

New chat, same brunch prompt. Check that it reads the guide and follows it.

## Step 5: Serve the skill from your server

A skill in your repo reaches only people with your repo. Served over MCP
(the [skills extension, SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension)),
it reaches everyone who connects, and updates when you redeploy.

Move the folder next to your server, so the agent doesn't also load it from
disk:

```bash
mkdir -p workshop/skills
mv .agents/skills/event-shopping-planner workshop/skills/    # or .claude/skills/...
```

In `store-server.ts`, load the folder once at start-up and attach it in the
factory:

```ts
import { fileURLToPath } from 'node:url';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';

const skills = await loadSkills(
  fileURLToPath(new URL('skills', import.meta.url)),
);

// in buildServer, before return:
skills.attach(server);
```

`loadSkills` validates as it loads: a name that doesn't match its folder,
or a symlink, is reported rather than served. Every file gets a digest, and
a host verifies what it reads against it.

Restart, then look at what's served:

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:8101/mcp --transport http --method resources/templates/list
```

```bash
pnpm check:4
```

The check connects as a host would, lists the skills, and verifies
`SKILL.md` against its digest.

Reconnect your agent and start a new chat. VS Code asks whether to allow
skills from the server; Claude Code names it `store:event-shopping-planner`.
Send the brunch prompt again.

> **Agent support.** Skills over MCP are new. VS Code 1.147+ and Claude Code
> support them; check your agent's docs for the others.

## Take it further

- **Let the agent write one.** `Create a project skill named restock-advisor that uses the store's tools to find low stock and recommend reorder quantities. It must not buy anything.` Check that the folder matches the `name`, and the description says _when_.
- **A skill for someone else's server.** One that answers Azure questions from the mslearn server, with links to the docs it used.
- **Add a script.** Put one in `scripts/` that works out quantities from the guest count, and tell the agent in `SKILL.md` to run it with `node`.
- **Install one.** [Anthropic's skills](https://github.com/anthropics/skills) or [Awesome Copilot](https://github.com/github/awesome-copilot).

## Related reading

- [Agent Skills specification](https://agentskills.io/specification)
- [Skills in Claude Code](https://code.claude.com/docs/en/skills)
- [Agent skills in VS Code](https://code.visualstudio.com/docs/copilot/customization/agent-skills)
