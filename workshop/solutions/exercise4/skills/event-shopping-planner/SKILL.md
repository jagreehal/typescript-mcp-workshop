---
name: event-shopping-planner
description: Plan and buy plants and pots from the leaf-and-pot store for an event or a space, such as an office, a housewarming, or a wedding table, given a number of guests or rooms and a budget. Use when the user asks what to buy for an event or wants to shop for a group.
---

# Event shopping planner

Plan an order from the leaf-and-pot MCP server's tools.

## Workflow

1. **Gather the details.** Find the occasion, the number of guests or rooms, and the budget. If the count or the budget is missing, ask before calling any tool.
2. **Check the inventory.** Call `list_products`. Never guess names, prices, or stock. Prices are in pence.
3. **Plan the quantities.** Read [the quantity guide](references/quantity-guide.md), then pick products and quantities that follow it.
4. **Fit the budget and stock.** Keep the total within budget and every quantity within stock. If it doesn't fit, cut or swap, and say what you traded off.
5. **Present the plan.** A table of Product, Quantity, Unit price, Subtotal, then the total and what's left of the budget.
6. **Buy only after approval.** When the user approves, call `buy_product` once per line. If one fails, report it and ask before changing the plan.
7. **Wrap up.** Summarise what was bought and the total. If `show_inventory_chart` exists, call it.

## Rules

- Use only the leaf-and-pot tools for stock and purchases. Don't read the server's source code to answer.
- Never call `buy_product` before the user approves the plan.
