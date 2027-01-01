# Required review before changes

[Project guide](README.md) · [Repository instructions](../AGENTS.md)

These instructions apply to contributors and coding agents across the project. Complete the review **before editing even one line** of application code, tests, features, configuration, deployment setup or setup instructions.

## 1. Read first

1. Read the root [AGENTS.md](../AGENTS.md), [README.md](../README.md), [project guide](README.md), this file and [roadmap](ROADMAP.md) at the current revision. Check any instructions nearer the files being changed.
2. Read all relevant chapters. Use [features](FEATURES.md) and [architecture](ARCHITECTURE.md) for behavior, [API](API.md) for contracts, [database](DATABASE.md) for storage, [security](SECURITY.md) for access and [deployment](DEPLOYMENT.md) plus [framework notes](../FRAMEWORK.md) for setup.
3. Compare the request against the current source, tests, configuration and documented behavior. Identify users, data, defaults and integrations affected. If a required guide is inaccessible, resolve that before editing.

## 2. Decide before editing

| Finding | Required action |
| --- | --- |
| New, compatible addition or correction consistent with the existing setup | Proceed without an extra approval. Keep current behavior and defaults intact. |
| Contradiction with the guides, existing implementation, permissions, API contract, data handling or deployment setup | Stop the affected work before edits. Explain the conflict and obtain explicit project owner approval first. |
| Documentation and implementation disagree on the affected behavior, or impact is uncertain | Report the discrepancy and ask which behavior should govern before changing it. |

For example, a new read-only help page that preserves permissions can proceed. Allowing Reception to edit doctors, changing which languages play, moving a returning patient to the front or replacing ChatGPT login conflicts with the current setup and requires approval.

## 3. Ask for a specific decision

Give the owner the current rule and file, requested change, affected users and risks, compatible alternative if available, and a way to reverse the change. Ask whether to approve that specific change. A roadmap item, silence or a general request to improve something does not resolve a conflict. If the owner already explicitly approved the exact conflict and scope, reference that decision without asking twice.

Do not rewrite the guide first to hide a conflict. While waiting, continue only independent work that passed review. Recheck any expanded scope. Record the decision and scope in the change description or linked issue without private details.

## 4. Verify and maintain

- Update the affected chapters with the implementation. Update the [tracker](ROADMAP.md) for material changes and the index for new chapters.
- Run relevant tests and the [deployment checks](DEPLOYMENT.md#local-checks) for code changes. For documentation-only changes validate relative links and examples. Include device observations only when actually tested.
- Review the final diff for unrelated files, secrets and patient data. Summarize guides reviewed, compatibility decision, approvals if required, verification and remaining limits. Distinguish a GitHub push from a hosted release.
