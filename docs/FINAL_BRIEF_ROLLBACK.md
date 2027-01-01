# BriefReady final brief rollback

> Historical recovery instructions for the named checkpoint(s) below. These SHA-256 values are specific to those archives; see [current production verification](PRODUCTION_VERIFICATION.md) for the latest source archive identifier. They are not Git commit hashes.

The checkpoint is a byte-for-byte copy of the uploaded UX Intelligence Refinement source. Its checksum and archive integrity were verified. It was extracted into a separate directory, installed with npm ci and built. The earlier Core V4 checkpoints remain separate.

Use Node.js 24. In the current app, use Projects → Export backup for anything you want to keep before changing versions. Stop the existing server. Extract the checkpoint into a fresh directory and open it in a separate browser profile when evaluating the rollback. Browser storage is shared for the same origin and profile. The checkpoint can read the established project structure. It does not display the newer checklist result metadata or the brief approval indicator.

In PowerShell, run these commands from the download directory.

    $archive = 'BriefReady_Pre_Final_Brief_Checkpoint.zip'
    if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne '7c3680a9ef7d143d2b3fd7a64060750dd0c2bffc0c6bbb8b8cd38d4d49864288') { throw 'Checkpoint checksum mismatch' }
    Expand-Archive -LiteralPath $archive -DestinationPath .\BriefReadyRollback
    Set-Location .\BriefReadyRollback\BriefReady
    npm ci
    npm run build
    npm start

On Linux, first run sha256sum -c BriefReady_Pre_Final_Brief_Checkpoint.sha256. Extract into an empty folder and run the same npm commands from BriefReady. Open http://127.0.0.1:5173/. Keep any private .env outside the archive and configure it locally only if using Gemini.
