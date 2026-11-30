# Contribution workflow

## Branch names

- `main` — final release
- `develop` — integration
- `feature/member-1-waitlist`
- `feature/member-2-allocation`
- `feature/member-3-priority`
- `feature/member-4-admin-api`
- `feature/member-5-database-testing`

## First-time setup (team lead)

```bash
git clone <repo-url>
cd CoU-Bus-Seat-Allocation-Group5
git checkout -b develop
git push -u origin develop
```

If `develop` already exists remotely, just fetch and checkout it. Create member branches from `develop`:

```bash
git checkout develop
git pull origin develop
git checkout -b feature/member-1-waitlist
git push -u origin feature/member-1-waitlist
```

Use the matching branch name for each member. Never commit directly to `main` or `develop`.

## Daily work

```bash
git checkout feature/member-1-waitlist
git pull --rebase origin feature/member-1-waitlist
# edit assigned files
git add <your-files>
git commit -m "feat(waitlist): describe change"
git push
```

Open a Pull Request from your feature branch **into `develop`**. Include summary, related FR number, test steps/results, screenshots if UI work, and any migration/integration notes. Request another member's review.

## Integration

Member 5 reviews schema, tests, and conflicts. Keep API contracts and shared DB names documented. Merge PRs one at a time into `develop`; after every merge run:

```bash
npm install
npm run check
npm test
# run DB migration + integration tests in a configured local/test database
```

When the team demo passes, open the final PR `develop` → `main`. Protect `main` from direct pushes.

## Commit convention

`feat(area): ...`, `fix(area): ...`, `test(area): ...`, `docs(area): ...`, `refactor(area): ...`
