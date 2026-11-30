#!/usr/bin/env bash
set -euo pipefail

# Run from repository root after `develop` exists locally and is pushed.
branches=(
  feature/member-1-waitlist
  feature/member-2-allocation
  feature/member-3-priority
  feature/member-4-admin-api
  feature/member-5-database-testing
)

git fetch origin
git checkout develop
git pull --ff-only origin develop
for branch in "${branches[@]}"; do
  if git show-ref --verify --quiet "refs/heads/$branch"; then
    echo "Local branch exists: $branch (skipping creation)"
  else
    git branch "$branch" develop
  fi
  git push -u origin "$branch"
done
git checkout develop
echo "Member branches created/pushed from develop. Each member should work only on their assigned branch and open a PR into develop."
