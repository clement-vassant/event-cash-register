#!/bin/bash
# Prepares a Claude Code cloud session so that `mise run check` runs there as on a laptop:
# Maven Central and Docker Hub answer 429 to the container's shared address, and the
# Temurin download host is blocked, so the session uses mirrors and the system Java and Node.
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

if ! command -v mise >/dev/null; then
  npm install --global --silent @jdxcode/mise
fi
mise trust --quiet mise.toml

# Java 21 and Node 22 of the image match mise.toml: mise must not try to download its own.
java_major=$(java -XshowSettings:properties -version 2>&1 | sed -n 's/^ *java.specification.version = //p')
node_major=$(node --version | sed 's/^v\([0-9]*\).*/\1/')
if [ "$java_major" = "21" ] && [ "$node_major" = "22" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo 'export MISE_DISABLE_TOOLS=java,node' >> "$CLAUDE_ENV_FILE"
fi

mkdir -p "$HOME/.gradle/init.d"
cat > "$HOME/.gradle/init.d/maven-central-mirror.gradle" <<'GRADLE'
def mirror = 'https://maven-central.storage-download.googleapis.com/maven2/'
def swap = { repos -> repos.configureEach { r ->
    if (r instanceof org.gradle.api.artifacts.repositories.MavenArtifactRepository) {
        def u = r.url.toString()
        if (u.contains('repo.maven.apache.org') || u.contains('repo1.maven.org')) r.url = mirror } } }
beforeSettings { s -> s.pluginManagement.repositories { maven { url = mirror }; gradlePluginPortal() } }
allprojects { swap(buildscript.repositories); swap(repositories) }
GRADLE

# Testcontainers needs a Docker daemon; the image ships one that is not started.
if command -v dockerd >/dev/null && ! docker info >/dev/null 2>&1; then
  (nohup dockerd --registry-mirror=https://mirror.gcr.io > /tmp/dockerd.log 2>&1 &)
  for _ in $(seq 1 30); do
    docker info >/dev/null 2>&1 && break
    sleep 1
  done
fi
