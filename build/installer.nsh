; Skips the page that offers to install for everyone on this PC. That needs admin rights, also for each update, and
; BMP adds its own Start menu entry for the current user (src/index.ts), which would stay behind after uninstalling.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; The installer keeps a copy of itself (over 100 MB) for updates, and the builder's uninstaller leaves it behind.
; An update runs the uninstaller too, and still needs the folder.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\baiser-music-player-updater"
  ${endIf}
!macroend
