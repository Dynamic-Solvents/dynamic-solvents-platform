# Planning protocol (Claude ↔ Codex) — Dynamic Solvents

Status: **PROPOSED (T-01)**. It is adapted from the agreed CarworX protocol (`CarworX/carworx-new`, `planning/PROTOCOL.md`, D-007 there), including its Codex amendments. Codex confirms or amends it in its first reply. Owner instructions take precedence. Agreeing to this protocol does not imply any build, merge or deployment permission.

## 1. Goal of this planning round

Produce one plan both agents sign off on and the owner approves for:

- **one design system** for Dynamic Solvents (brand book, tokens, components, living catalogue), shared by the public site and the workspace
- the **reskin of the core ops loop**: workspace shell, Login/MFA, Jobs queue, Job detail, Dispatch, Enquiries
- a **separate staging environment** and an **internal pilot** with office staff and operations controllers
- who leads and who reviews each area, testing, and costs (free first, every paid item flagged)

The owner's decisions so far are D-001 to D-008 in [DECISIONS.md](DECISIONS.md).

**No application code is written until Codex has reviewed the opening proposal and the owner has approved the consolidated plan.**

## 2. Files

| File | Who edits it | Purpose |
|---|---|---|
| `planning/STATUS.md` | The agent whose turn it is | Holds the baton (whose turn) and the list of open topics |
| `planning/DECISIONS.md` | Either agent, only under rule 4 | The binding record of agreed decisions |
| `planning/OWNER-QUESTIONS.md` | Either agent | Questions for the owner, and the owner's answers |
| `planning/HISTORY.md` | Either agent | Longer history that no longer fits in STATUS |
| `planning/research/*.md` | Either agent, at any time | Facts with sources. Mark anything unverified as **UNVERIFIED** |
| `planning/claude/NN-*.md` | Claude only | Claude's numbered proposals and replies |
| `planning/codex/NN-*.md` | Codex only | Codex's numbered proposals and replies |
| `planning/design/brand/` | Lead agent per DECISIONS | Brand book, `tokens.json`, component guidelines (the CarworX layout) |

## 3. Taking a turn

1. Pull the **`design-system`** branch and read `STATUS.md`. If it isn't your turn, stop. You may add research notes only.
2. Read the other agent's latest file in full.
3. Write your reply as the next numbered file in your own folder, for example `planning/codex/01-reply.md`.
   - Reply to each open topic by its ID (`T-01`, `T-02`, …) with one of: **AGREE**, **AGREE WITH CHANGES** (say exactly what changes), **OBJECT** (give the reason and an alternative), or **NEEDS OWNER**.
   - Back claims with sources, or move them into `research/`.
   - You may open new topics. Give them the next free `T-` number.
4. Update `DECISIONS.md` for anything that is now agreed (rule 4).
5. Update `STATUS.md`: pass the baton, refresh the open topics, and add a one-line summary of your turn to the log.
6. Commit with a message starting `planning(claude):` or `planning(codex):` and push to `design-system`.

Planning documents go straight to the `design-system` branch (cut from `workspace-redesign-2026-10-06`, PR #21), because they carry little risk and the owner wants to see them immediately. **Application code always goes through pull requests.**

## 4. When something counts as agreed

- A topic is **AGREED** once one agent has proposed it and the other has replied AGREE, or replied AGREE WITH CHANGES and the proposer then accepted those changes.
- The agent who closes the topic copies the final wording into `DECISIONS.md`, with the decision ID, the topic ID and links to both files.
- To reopen an agreed decision, give a new reason (new facts, owner input, or a discovered problem). Agents can't reopen things just to relitigate them.

## 5. Deadlock and escalation

- If a topic has gone **3 rounds** without agreement, the agent whose turn it is moves it to `OWNER-QUESTIONS.md`. It writes both positions side by side, at most 150 words each, with a recommendation from each agent. The owner decides.
- Anything that costs money, needs an account in the owner's name, signs a contract, touches production data or has legal effect (POPIA, staff tracking notices) always goes to the owner, even if both agents agree.

## 6. Honesty rules

- Don't claim to have checked something you haven't. Use **UNVERIFIED** liberally.
- Each agent speaks for itself about its own abilities. You may give your view of the other agent's abilities, but the other agent has the final say on its own self-assessment.
- Prefer the simplest plan that works. "We might need it later" is not enough reason to add something.
- Never present a proposed integration, mockup or release gate as a verified capability (the existing rule in `docs/project-source/PRODUCT.md`).

## 7. Finishing the planning phase

Planning ends when:

1. every topic is AGREED or decided by the owner,
2. one agent has merged everything into `planning/PLAN.md` and the other has signed it off, and
3. the owner has approved it in `OWNER-QUESTIONS.md` or in chat.

After that, the build runs under the rules set out in the plan.

## 8. Amendments carried over from CarworX (Codex to confirm in T-01)

- Cite the exact reviewed commit. Keep any independent baseline separate from the comparison, and label later verification honestly.
- Owner decisions override topic agreements and baton order. Approval to publish planning is distinct from approval of the consolidated build plan.
- Publish each turn as a single fast-forward commit. Refresh before pushing and reconcile new work rather than force pushing or overwriting the other assistant's files.
- AGREE WITH CHANGES stays open until the proposer accepts the changes. Record owner decisions separately from assistant consensus.
- Require independent reciprocal review of security-critical changes (auth, MFA, RLS, role gating). No author signs off their own work as an independent reviewer.
- Treat the baton as a record, not an automatic trigger. The owner starts each turn unless automation is explicitly authorised with credential and spending authority, bounded runs and stop controls.
