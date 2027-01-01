# Restore BriefReady before GitHub preparation

> Historical recovery instructions for the named checkpoint(s) below. These SHA-256 values are specific to those archives; see [current production verification](PRODUCTION_VERIFICATION.md) for the latest source archive identifier. They are not Git commit hashes.

BriefReady_Pre_GitHub_Sync_Checkpoint.zip is an exact copy of the verified Final Brief Refinement source release. It includes the approved application, assets, tests, lockfile and release documentation. The archive excludes machine-specific files such as installed dependencies, generated builds and the local environment. Its checksum is recorded in BriefReady_Pre_GitHub_Sync_Checkpoint.sha256.

Stop the current local server. Export any browser projects you want to keep through Projects → Export backup. Use a separate browser profile to compare applications at the same loopback address. The files in this checkpoint do not contain IndexedDB data.

In PowerShell, start in the folder with the checkpoint.

    $zip = 'BriefReady_Pre_GitHub_Sync_Checkpoint.zip'
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne 'c9d917164b9ecbb47c3947842918aa1dae447ebb6ae2c7380917acd7a6d59830') { throw 'Checkpoint checksum mismatch' }
    Expand-Archive -LiteralPath $zip -DestinationPath .\BriefReadyBeforeGitHub
    Set-Location .\BriefReadyBeforeGitHub\BriefReady
    npm ci
    npm run build
    npm start

On Linux, run sha256sum -c BriefReady_Pre_GitHub_Sync_Checkpoint.sha256 before extracting into a fresh directory. Run the npm commands from the extracted BriefReady folder. Open http://127.0.0.1:5173/. Configure a private local .env separately only if you need Gemini.

To restore the prepared Git baseline after handoff, use git clone --branch main BriefReady_Core_Main.bundle BriefReady. The bundle carries the verified local import commit. A clone sets its origin to the bundle path. Use the real repository URL only after the maintainer has identified the GitHub destination and reviewed any existing remote history.
