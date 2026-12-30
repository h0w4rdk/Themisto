# Preparing a Themisto release

## Local installations

Public builds use the identifier in `Resources/Info.plist`. A change of identifier can give a build separate preferences, permissions and login item registration. To keep a previous local identifier, put that exact identifier on one line in `.themisto-bundle-id` in the project root before running `./build.sh`. Git ignores this file. It affects only local builds. Quit the earlier build before testing an upgrade with shared preferences. Keep the previous installation and private archives separate.

## Prepare a source release

Start from the current public main branch. Keep development history and working notes outside the public tree. Transfer reviewed changes without merging unrelated history. Include only published versions in the changelog, with the approved release first. Review all new commits and the contents of both the tag and source ZIP before publishing. Push only main and the reviewed version tag.

1. Set `CFBundleShortVersionString` to the three-part release version and increment the numeric `CFBundleVersion` in `Resources/Info.plist`. Use `## vX.Y.Z (build N)` as the first changelog heading. Record user-visible changes and known issues in [CHANGELOG.md](../CHANGELOG.md).
2. Review staged files, commit author details, screenshots, service terms and the history intended for publication. Keep local settings and credentials out of every commit.
3. Commit the reviewed changes locally. Run `./Tools/prepare-release.sh` from a clean checkout on macOS. It checks the committed tree for non-regular files, sensitive paths, common key patterns and local simulator content. These checks do not replace reviewing the full history or inspecting images. It then archives the current commit, builds and tests the extracted source and writes a versioned ZIP and SHA-256 checksum under `build/releases/`. The script checks every extracted file against the commit. It does not tag, push or upload anything.
4. Check [manual acceptance items](../VALIDATION.md) and record which macOS versions and architectures you actually tested. Include known limitations in release notes.

## When publication is approved

- Verify the repository owner, author identity and visibility. Use the GitHub-provided no-reply address from the author’s settings if account attribution is desired. Review all reachable commits before the first push.
- Enable [private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository) on the public repository and confirm the reporting link is available.
- Check CI. Finalise the changelog date, rerun preparation on that exact commit and use `vX.Y.Z` only for a stable release. Use the same tag for GitHub Releases and include source build instructions.
- Distribute only the reviewed source for a source-only release. The local ad hoc build is for development. Before offering a ready-to-run download, validate the target architectures and minimum OS, use Developer ID signing with the required entitlements, and follow [Apple’s notarisation guidance](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). Test the downloaded build on a separate Mac.
