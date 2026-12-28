# UI direction

Status: **proposed**, nothing here is implemented yet.

## The weave

Each agent is a thread. Threads run left to right, split for parallel work, loop back for rework and join at human approval. The weave is drawn from real workflow events, so a user can read a run's history from its shape. The same motif supplies the logo and the landing page.

## Visual system

| Role | Choice |
|---|---|
| Background | near-black charcoal, three surface levels separated by 1px borders |
| Accent | one blue-to-violet range, only for active threads and primary actions |
| Status | green passed, amber waiting, red failed, always with an icon or label |
| Type | Geist for interface, Geist Mono for code, ids and numbers |
| Motion | 150 to 250 ms, only to show a real state change; reduced-motion supported |

Dark is the default theme, and colors are tokens so a light theme can follow. No glowing gradients, glass panels or chat bubbles.

## Screens

| Screen | Main job | Notable detail |
|---|---|---|
| Landing | explain the product | recorded real run shown as a weave, labelled as a recording |
| Auth | get in quickly | GitHub first, email second |
| Dashboard | what needs me now | approvals and failures above statistics |
| Repositories | connect and check readiness | index progress, last commit, data-policy badge |
| New task | describe the work | shows which model provider will receive code before submitting |
| Live workspace | follow a run | weave on top, activity in the center, inspector on the right |
| Code workspace | read code and diffs | Monaco, file tree, before and after |
| Review | judge findings | findings sit beside the code line they describe |
| Approval center | decide | diff, tests, findings and exact GitHub actions on one screen |
| Reports and analytics | look back | success, duration, tokens, cost, quota used |
| Settings | configure | keys write-only, consent per repository |

## Quality bar

- WCAG AA contrast, full keyboard use, visible focus, semantic labels.
- Every screen has designed loading, empty, error, disconnected and no-permission states.
- Mobile supports monitoring and approval. Code editing is designed for desktop.
- Waiting for a rate limit is shown plainly, with the reason and expected resume time.
- Command palette with `Ctrl K`; `J` and `K` move between changed files.
- Monaco and charts load only on the screens that use them.
