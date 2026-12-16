# AUR packaging

The `nolu-ai-bin` and `nolu-ai-nightly-bin` templates repackage x86_64 and ARM64 AppImages. Nolu AI has no published AUR package. Run the release script against a real Nolu tag to refresh both asset names and checksums before building. Publishing is disabled in this fork.

## Publishing

The release workflow calls `.github/workflows/publish-aur.yml` after publishing a GitHub release;
the workflow can also be run manually for a specific tag. It selects the stable or nightly
package, then updates its version and both architectures' asset names and checksums, builds it
for the host architecture, regenerates `.SRCINFO`, and pushes it to the AUR.

To validate a release on Arch Linux:

```bash
sudo pacman -Syu --needed base-devel github-cli jq namcap
GH_TOKEN=$(gh auth token) RELEASE_TAG=v0.1.7 \
  packaging/aur/scripts/release.sh
```
