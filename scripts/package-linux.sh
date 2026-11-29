#!/bin/sh
# Builds release/swcgen-<version>-linux-<arch>.tar.gz for amd64 and arm64.
#
# Needs Node 18+ and either Go 1.22+ or podman/docker (to build in a golang
# container). End users need neither; the tarball only needs systemd.
#
#   scripts/package-linux.sh            build both architectures
#   ARCHES=amd64 scripts/package-linux.sh
#   SKIP_WEB=1 scripts/package-linux.sh  reuse the existing dist/
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ARCHES=${ARCHES:-"amd64 arm64"}
GO_IMAGE=${GO_IMAGE:-docker.io/library/golang:1.23}

VERSION=$(node -p "require('$ROOT/package.json').version")
if git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; then
	TAG=$(git -C "$ROOT" describe --tags --exact-match --match 'v*' 2>/dev/null || true)
	if [ -n "$TAG" ] && [ -z "$(git -C "$ROOT" status --porcelain)" ]; then
		# Clean checkout of a release tag: the version is just the tag.
		[ "${TAG#v}" = "$VERSION" ] ||
			{ echo "error: tag $TAG doesn't match package.json version $VERSION" >&2; exit 1; }
	else
		REV=$(git -C "$ROOT" describe --always --dirty 2>/dev/null || echo unknown)
		VERSION="$VERSION+$REV"
	fi
fi
FILE_VERSION=$(echo "$VERSION" | sed 's/+.*//')

echo "==> swcgen $VERSION"

if [ "${SKIP_WEB:-0}" != 1 ]; then
	echo "==> Building the web app"
	(cd "$ROOT" && npm ci && npm test && npm run build)
fi
[ -f "$ROOT/dist/index.html" ] || { echo "error: dist/ is missing; run npm run build" >&2; exit 1; }

echo "==> Embedding dist/ into server/web/"
find "$ROOT/server/web" -mindepth 1 ! -name .gitkeep -exec rm -rf {} +
cp -R "$ROOT/dist/." "$ROOT/server/web/"

# Runs a command in server/, with the local Go if there is one, else in a container.
gorun() {
	if command -v go >/dev/null 2>&1; then
		(cd "$ROOT/server" && env CGO_ENABLED=0 "$@")
	else
		engine=$(command -v podman || command -v docker || true)
		[ -n "$engine" ] || { echo "error: need Go, podman or docker" >&2; exit 1; }
		"$engine" run --rm -v "$ROOT:/src:Z" -w /src/server \
			-e CGO_ENABLED=0 -e GOFLAGS=-buildvcs=false \
			-e GOCACHE=/src/.cache/go-build -e GOMODCACHE=/src/.cache/go-mod \
			"$GO_IMAGE" env "$@"
	fi
}

echo "==> Testing the server"
gorun go test ./...

mkdir -p "$ROOT/release"
rm -f "$ROOT/release/SHA256SUMS"
for arch in $ARCHES; do
	name=swcgen-$FILE_VERSION-linux-$arch
	stage=$ROOT/release/$name
	echo "==> Building $name"
	rm -rf "$stage"
	mkdir -p "$stage"
	gorun GOOS=linux GOARCH="$arch" go build -trimpath \
		-ldflags "-s -w -X main.version=$VERSION" -o "../release/$name/swcgen" .
	cp "$ROOT/packaging/linux/"* "$stage/"
	chmod 0755 "$stage/install.sh" "$stage/uninstall.sh" "$stage/swcgen"
	echo "$arch" >"$stage/ARCH"
	tar -C "$ROOT/release" --owner=0 --group=0 -czf "$ROOT/release/$name.tar.gz" "$name"
	rm -rf "$stage"
done

(cd "$ROOT/release" && sha256sum swcgen-"$FILE_VERSION"-linux-*.tar.gz >SHA256SUMS)
echo "==> Done:"
sed 's/^/    /' "$ROOT/release/SHA256SUMS"
