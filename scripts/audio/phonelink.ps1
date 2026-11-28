# Drives the Phone Link call window through Windows UI Automation (local demo only).
#   dial     : press the dial pad "Call" button (after a tel: link filled the number), then do "transfer"
#   transfer : wait (up to -TimeoutSec) for the "Transfer to PC" button and press it, so call audio moves to the laptop
#   hangup   : press "End" in the call window
#   inspect  : list buttons in Phone Link windows (debugging)
param(
  [ValidateSet("dial", "transfer", "hangup", "inspect")][string]$Action = "inspect",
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
  foreach ($p in $procs) {
    $cond = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $p.Id)
    $wins = $root.FindAll($TS::Children, $cond)
    foreach ($w in $wins) {
      $bc = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, $CT::Button)
      $buttons += @($w.FindAll($TS::Descendants, $bc) | ForEach-Object { [pscustomobject]@{ Window = $w.Current.Name; Name = $_.Current.Name; El = $_ } })
    }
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

function Press-When([string]$pattern, [int]$seconds, [switch]$Exact) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    $all = Get-PhoneLinkButtons
    $b = if ($Exact) { $all | Where-Object { $_.Name -eq $pattern } | Select-Object -First 1 } else { $all | Where-Object { $_.Name -like $pattern } | Select-Object -First 1 }
    if ($b -and (Invoke-Button $b.El)) { [Console]::WriteLine("pressed: $($b.Name)"); return $true }
    Start-Sleep -Milliseconds 300
  }
  [Console]::WriteLine("not found: $pattern")
  return $false
}

if ($Action -eq "dial") {
  Start-Sleep -Milliseconds 800   # let Phone Link put the number in the dial pad
  if (-not (Press-When "Call" 10 -Exact)) { exit 2 }
  if (Press-When "Transfer to PC*" $TimeoutSec) { exit 0 } else { exit 3 }
}
if ($Action -eq "transfer") { if (Press-When "Transfer to PC*" $TimeoutSec) { exit 0 } else { exit 3 } }
if ($Action -eq "hangup") { if (Press-When "End*" $TimeoutSec) { exit 0 } else { exit 2 } }
