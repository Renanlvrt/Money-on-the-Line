# Drives the Phone Link call window through Windows UI Automation (local demo only).
#   dial     : open tel: for the consented demo number, press "Call", then transfer to PC
#   dialphone: same dial, but keep the call audio on the iPhone (speakerphone demo): press "Transfer to phone" if needed
#   transfer : wait (up to -TimeoutSec) for the "Transfer to PC" button and press it, so call audio moves to the laptop
#   hangup   : press "End" in the call window
#   inspect  : list buttons in Phone Link windows (debugging)
param(
  [ValidateSet("dial", "dialphone", "transfer", "hangup", "inspect")][string]$Action = "inspect",
  [string]$Phone = "",
  [int]$TimeoutSec = 40
)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$AE = [System.Windows.Automation.AutomationElement]
$TS = [System.Windows.Automation.TreeScope]
$CT = [System.Windows.Automation.ControlType]

function Get-PhoneLinkButtons {
  $root = $AE::RootElement
  $procs = Get-Process -Name "PhoneExperienceHost", "YourPhone", "PhoneLink" -ErrorAction SilentlyContinue
  $buttons = @()
  $ids = @($procs | ForEach-Object { $_.Id })
  $wins = $root.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)
  foreach ($w in $wins) {
    # UWP call popouts can belong to ApplicationFrameHost rather than PhoneExperienceHost.
    if ($w.Current.ProcessId -notin $ids -and $w.Current.Name -notmatch 'Phone Link|Your Phone' -and $w.Current.ClassName -ne 'ApplicationFrameWindow') { continue }
    $bc = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, $CT::Button)
    $buttons += @($w.FindAll($TS::Descendants, $bc) | ForEach-Object { [pscustomobject]@{ Window = $w.Current.Name; Name = $_.Current.Name; El = $_ } })
  }
  return $buttons
}

function Invoke-Button($el) {
  $pat = $null
  if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pat)) { $pat.Invoke(); return $true }
  return $false
}

if ($Action -eq "inspect") {
  Get-PhoneLinkButtons | ForEach-Object { "{0} | {1}" -f $_.Window, $_.Name }
  exit 0
}

function Press-When([string]$pattern, [int]$seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    $all = Get-PhoneLinkButtons
    # Never press notification "Call Back" buttons (they ring someone else).
    $b = $all | Where-Object { $_.Name -match $pattern -and $_.Name -notmatch '^Call Back' } | Select-Object -First 1
    if ($b -and (Invoke-Button $b.El)) { [Console]::WriteLine("pressed: $($b.Name)"); return $true }
    Start-Sleep -Milliseconds 300
  }
  [Console]::WriteLine("not found: $pattern")
  return $false
}

# Press the dial pad's green button only if it holds exactly the consented number.
function Press-DialledCall([string]$phone, [int]$seconds) {
  $want = ($phone -replace '[^\d]', '') -replace '^0', '44'
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    foreach ($b in (Get-PhoneLinkButtons | Where-Object { $_.Name -match '^Call Dialled number' })) {
      $got = ($b.Name -replace '[^\d]', '') -replace '^0', '44'
      if ($got -eq $want -and (Invoke-Button $b.El)) { [Console]::WriteLine("pressed: $($b.Name)"); return $true }
    }
    Start-Sleep -Milliseconds 250
  }
  [Console]::WriteLine("dial pad call button not found for $phone")
  return $false
}

if ($Action -eq "dial") {
  if ($Phone -notmatch '^\+?\d{8,15}$') { throw "A valid phone number is required" }
  Start-Process -FilePath "tel:$Phone"
  Start-Sleep -Milliseconds 1200
  if (-not (Press-DialledCall $Phone 12)) { exit 2 }
  # Call audio must be on the PC (virtual cables). If no "Transfer to PC" button shows, it is already there.
  if (-not (Press-When 'Transfer.*PC|Switch.*PC|Use PC' 5)) { [Console]::WriteLine("audio already on the PC") }
  exit 0
}
if ($Action -eq "dialphone") {
  if ($Phone -notmatch '^\+?\d{8,15}$') { throw "A valid phone number is required" }
  Start-Process -FilePath "tel:$Phone"
  Start-Sleep -Milliseconds 1200
  if (-not (Press-DialledCall $Phone 12)) { exit 2 }
  # If Phone Link put the call audio on the PC, move it back to the phone (the iPhone is on speaker next to the laptop).
  # Speakerphone route: the call sound must stay on the iPhone, otherwise the laptop mic cancels Alex's voice.
  $deadline = (Get-Date).AddSeconds(6); $seen = @{}; $moved = $false
  while ((Get-Date) -lt $deadline -and -not $moved) {
    foreach ($b in Get-PhoneLinkButtons) {
      $seen[$b.Name] = 1
      if ($b.Name -match '(Transfer|Switch|Move|Use).*(phone|iPhone|mobile|device)|^(Use|Audio on) (phone|iPhone|mobile)' -and $b.Name -notmatch 'PC|computer|^Call') {
        if (Invoke-Button $b.El) { [Console]::WriteLine("pressed: $($b.Name)"); $moved = $true; break }
      }
    }
    Start-Sleep -Milliseconds 300
  }
  if (-not $moved) { [Console]::WriteLine("no transfer-to-phone button found") }
  [Console]::WriteLine("buttons seen: " + (($seen.Keys | Where-Object { $_ -and $_ -notmatch '^[0-9*#]$' }) -join ' | '))
  exit 0
}
if ($Action -eq "transfer") { if (Press-When 'Transfer.*PC|Switch.*PC|Use PC' $TimeoutSec) { exit 0 } else { exit 3 } }
if ($Action -eq "hangup") { if (Press-When '^(End|Hang up|End call)' $TimeoutSec) { exit 0 } else { exit 2 } }
