#!/usr/bin/env bash
# Publishes a folder to the given branch, in the given sub-folder, as a single rewritten commit,
# so that the files can be linked from a pull request without downloading anything.
# Usage: publish-to-branch.sh <branch> <source-dir> <folder>   (the folder is replaced by source-dir)
set -euo pipefail

branch=$1
source_dir=$2
folder=$3
work=$(mktemp -d)

git config --global user.name "github-actions[bot]"
git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Several runs can publish at the same time: retry on a rejected push.
for attempt in 1 2 3 4 5; do
  rm -rf "$work" "$work.index" && mkdir -p "$work"
  export GIT_INDEX_FILE="$work.index"
  if git ls-remote --exit-code origin "$branch" > /dev/null; then
    git fetch --quiet --depth 1 origin "$branch"
    git --work-tree="$work" checkout --quiet FETCH_HEAD -- .
    rm -f "$work.index"
    lease="--force-with-lease=$branch:$(git rev-parse FETCH_HEAD)"
  else
    lease="--force"
  fi

  rm -rf "${work:?}/${folder:?}"
  mkdir -p "$work/$folder"
  cp -R "$source_dir"/. "$work/$folder/"

  # A single commit, rewritten on each publication: the videos would make the history heavy.
  # Links use the branch name, not a commit, so they survive the rewrite.
  git --work-tree="$work" add --all .
  commit=$(git commit-tree "$(git write-tree)" -m "Publish the e2e evidence")
  unset GIT_INDEX_FILE

  if git push --quiet "$lease" origin "$commit:refs/heads/$branch"; then
    exit 0
  fi
  echo "$branch moved meanwhile, attempt $attempt failed, retrying"
  sleep $((attempt * 3))
done
exit 1
