---
title: 'Hands-on workshop'
---

# Hands-on workshop: build an MCP server in TypeScript

Three hours, four exercises and an optional fifth, one server you write yourself. You start by
plugging a coding agent into someone else's MCP server, then build a small
shop that the agent can browse and buy from, give it a UI that renders inside
the chat, make it ask before it spends money, and finally teach the agent how
to use it with a skill that the server hands out itself.

Every step has a check you run:
`pnpm check:2` runs the same story suite that proves the solutions, pointed
at _your_ server. It names the step you missed.

The [sixteen modules](../README.md#the-examples) are the reference behind
this. Each exercise links the modules that go deeper.

## Who it's for

TypeScript developers who are curious about building tools for AI agents. You
should be comfortable with `async` functions and reading a type error. No
prior AI or MCP experience needed.

## Set-up

Pick one. All three end with the repo open and `pnpm install` done.

| Option                              | You need                                      | Notes                                                               |
| ----------------------------------- | --------------------------------------------- | ------------------------------------------------------------------- |
| **GitHub Codespaces** (recommended) | A GitHub account                              | Code → Codespaces → _Create codespace on main_. Copilot Free works. |
| **Dev Container**                   | Docker, VS Code, the Dev Containers extension | Clone, open, _Reopen in Container_. Same image as Codespaces.       |
| **Local**                           | Node.js 24.22.1+, pnpm                        | `git clone`, `pnpm install`, `pnpm doctor` checks the rest.         |

You also need a coding agent that speaks MCP. The exercises give steps for
**GitHub Copilot in VS Code** and **Claude Code** (CLI or Desktop). Others
work, but MCP feature support varies; the [client feature
matrix](https://modelcontextprotocol.io/clients) says which.

No model API key is needed: your coding agent is the model.

## Exercises

| Exercise                                         | You build                                                                           | Checked by          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------- |
| [1. Agents and MCP servers](exercise1.md)        | Nothing yet. Connect an agent to a public server, then to one of this repo's        | the agent's answers |
| [2. Build a store server](exercise2.md)          | `list_products` and `buy_product`, tested with your agent, the Inspector and MCPJam | `pnpm check:2`      |
| [3. An MCP App and a confirmation](exercise3.md) | A chart that renders in the chat, and a purchase that asks first                    | `pnpm check:3`      |
| [4. An agent skill](exercise4.md)                | A skill that plans a shopping trip, then served by your server                      | `pnpm check:4`      |
| [5. A React View](exercise5.md) (optional)       | The chart rebuilt in React with mountly-mcp, with a restock button only it can use  | `pnpm check:5`      |

## Agenda

| Section                                              | Time   |
| ---------------------------------------------------- | ------ |
| Welcome and set-up check                             | 10 min |
| MCP 101: hosts, clients, servers, tools (Exercise 1) | 35 min |
| Build an MCP server (Exercise 2)                     | 50 min |
| Break                                                | 10 min |
| MCP Apps and confirmation (Exercise 3)               | 40 min |
| Agent skills (Exercise 4)                            | 25 min |
| A React View (Exercise 5, optional, or take-home)    | 30 min |
| Ship it: tests, security, deployment                 | 10 min |

The last slot is a tour, not an exercise: [module 16](../src/16-testing) for
tests, [the threat checklist](../docs/security.md), and [deploying a stateless
server](../docs/deployment.md).

## Behind

Every exercise has a solution. Copy it over your file and carry on:

| To start   | Run                                                               |
| ---------- | ----------------------------------------------------------------- |
| Exercise 3 | `cp workshop/solutions/exercise2/store-server.ts workshop/`       |
| Exercise 4 | `cp workshop/solutions/exercise3/* workshop/`                     |
| Exercise 5 | Exercise 4's row, then its skills: see [exercise 5](exercise5.md) |

The solutions sell plants, so they replace your products. Run any of them
directly with `pnpm solution:2` to `pnpm solution:5`.

## Facilitating

- `pnpm test:story` runs every check against every solution, building the
  exercise 5 View first. Run it the morning of the workshop: if the SDK or
  an agent moved, you find out first.
- Exercise 5's `pnpm view:verify` needs Chromium: `npx playwright install chromium`.
- The store listens on 8101, separate from the modules' 8082 to 8100, so a
  module left running doesn't block it.
