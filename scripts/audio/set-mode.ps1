# Switch Windows default audio devices for the "call from my phone" demo.
#   call   : Phone Link call audio -> CABLE Input  (AI hears it on "CABLE Output")
#            AI voice (browser)    -> Hi-Fi Cable Input -> Phone Link mic = "Hi-Fi Cable Output"
#   normal : laptop speakers + built-in microphone
# Usage: powershell -ExecutionPolicy Bypass -File scripts/audio/set-mode.ps1 call|normal
param([ValidateSet("call", "normal", "speaker")][string]$Mode = "normal")
Import-Module AudioDeviceCmdlets -ErrorAction Stop

function Use-Device([string]$type, [string]$pattern) {
  $d = Get-AudioDevice -List | Where-Object { $_.Type -eq $type -and $_.Name -like $pattern } | Select-Object -First 1
  if (-not $d) { throw "No $type device matching '$pattern'" }
  Set-AudioDevice -ID $d.ID -DefaultOnly | Out-Null
  Set-AudioDevice -ID $d.ID -CommunicationOnly | Out-Null
  "$type -> $($d.Name)"
}

if ($Mode -eq "call") {
  Use-Device "Playback" "CABLE Input*"
  Use-Device "Recording" "Hi-Fi Cable Output*"
} else {
  Use-Device "Playback" "Speakers (Realtek*"
  Use-Device "Recording" "Microphone Array*"
}
if ($Mode -eq "speaker") {
  # Speakerphone demo: Alex plays from the laptop speakers into the iPhone, so never muted, always loud.
  Set-AudioDevice -PlaybackMute $false | Out-Null
  Set-AudioDevice -PlaybackVolume 100 | Out-Null
  "volume -> 100%, unmuted"
}
