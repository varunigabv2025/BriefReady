# BriefReady Core V4 Config Fix • rollback

> Historical recovery instructions for the named checkpoint(s) below. These SHA-256 values are specific to those archives; see [current production verification](PRODUCTION_VERIFICATION.md) for the latest source archive identifier. They are not Git commit hashes.

The untouched source snapshot is AceTech_BriefReady_Core_V4_Pre_UX_Checkpoint.zip. Keep it with checkpoint.sha256 outside the editing folder. SHA-256

    9cff7e46679ff94a9e4a5ee93fc0c39f2ed3fc7553ad15989c77d5ee33b8e535

1. From the running app, use Projects → Export backup for each case. The ZIP contains no browser data or private environment. Stop the server with Ctrl+C. Keep the current directory intact.
2. Use Node.js 24 and npm. In PowerShell open the download folder. Use a new destination. Stop if the checksum fails.

        $zip = 'AceTech_BriefReady_Core_V4_Pre_UX_Checkpoint.zip'
        if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne '9cff7e46679ff94a9e4a5ee93fc0c39f2ed3fc7553ad15989c77d5ee33b8e535') { throw 'Checksum mismatch' }
        Expand-Archive -LiteralPath $zip -DestinationPath .\RestoredV4
        Set-Location .\RestoredV4\BriefReady_Core_V4
        npm ci
        npm run build
        npm start

3. Visit http://127.0.0.1:5173/ without query parameters in the original browser profile. Choose New investigation → Projects. If necessary, import a saved project backup. To avoid touching existing browser data, try a separate profile first. File URLs have separate storage.
4. Gemini is optional. Keep any existing private .env separate and safe. Restore your private settings locally only if needed and restart the server. Never include them in archives.
5. To switch back, stop the restored server and start the refined copy from its own folder with npm run dev.

On Linux use sha256sum -c checkpoint.sha256, then unzip the archive into an empty directory and run the same npm commands inside BriefReady_Core_V4. Extraction, npm ci and the production build were verified in a separate Linux directory. The original configuration template uses gemini-3.5-flash-lite.

## Restore the immediate predecessor of the intelligence refinement

Use AceTech_BriefReady_V4_UX_Pre_Refinement_Checkpoint.zip for the earlier four-step UX Refinement without the new extractor. This is a separate archive from the earlier Core V4 Pre-UX checkpoint described above. Export project backups before changing versions. Open the restored build in a separate browser profile to avoid loading a newer project whose evidence spans use the refined rules.

From the download folder in PowerShell run the following commands after stopping the existing server.

    $archive = 'AceTech_BriefReady_V4_UX_Pre_Refinement_Checkpoint.zip'
    if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne 'db25b030e1a18af2488da2bd928a5e74b278febc5772962bfca680ecbcd08234') { throw 'Checksum mismatch' }
    Expand-Archive -LiteralPath $archive -DestinationPath .\RestoredUXV4
    Set-Location .\RestoredUXV4\BriefReady
    npm ci
    npm run build
    npm start

On Linux run sha256sum -c ux-pre-refinement.sha256 from the download directory, extract into an empty directory and run the same npm commands inside BriefReady. Both versions use Node.js 24. The checkpoint was extracted, installed and built in an independent directory. Keep both archives and their checksums as separate files.
