# Audio diagnostics for the phone demo: every second, prints the peak level of every active audio endpoint
# and which processes have an audio session on it (with their own peak). Run during a live call.
#   pwsh -File scripts/audio/diagnose.ps1 -Seconds 60 -Out <file>
param([int]$Seconds = 60, [string]$Out = "")
Import-Module AudioDeviceCmdlets -ErrorAction Stop

$code = @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace Diag {

  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
  }
  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceCollection {
    int GetCount(out int count);
    int Item(int index, out IMMDevice device);
  }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    int OpenPropertyStore(int access, out IntPtr store);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
  }
  [ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioMeterInformation {
    int GetPeakValue(out float peak);
  }
  [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionManager2 {
    int GetAudioSessionControl(IntPtr a, int b, out IntPtr c);
    int GetSimpleAudioVolume(IntPtr a, int b, out IntPtr c);
    int GetSessionEnumerator(out IAudioSessionEnumerator e);
  }
  [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionEnumerator {
    int GetCount(out int count);
    int GetSession(int index, out IAudioSessionControl2 s);
  }
  [ComImport, Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl2 {
    int GetState(out int state);
    int GetDisplayName(out IntPtr n);
    int SetDisplayName(IntPtr a, IntPtr b);
    int GetIconPath(out IntPtr p);
    int SetIconPath(IntPtr a, IntPtr b);
    int GetGroupingParam(out Guid g);
    int SetGroupingParam(IntPtr a, IntPtr b);
    int RegisterAudioSessionNotification(IntPtr n);
    int UnregisterAudioSessionNotification(IntPtr n);
    int GetSessionIdentifier(out IntPtr s);
    int GetSessionInstanceIdentifier(out IntPtr s);
    int GetProcessId(out int pid);
  }

  public class Row { public string Id; public float Peak; public List<string> Sessions = new List<string>(); }

  public static class Probe {
    public static List<Row> Snapshot() {
      var rows = new List<Row>();
      var en = (IMMDeviceEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")));
      IMMDeviceCollection col; en.EnumAudioEndpoints(2, 1, out col);
      int n; col.GetCount(out n);
      for (int i = 0; i < n; i++) {
        IMMDevice d; col.Item(i, out d);
        var r = new Row(); d.GetId(out r.Id);
        object o; Guid g = typeof(IAudioMeterInformation).GUID;
        if (d.Activate(ref g, 23, IntPtr.Zero, out o) == 0) ((IAudioMeterInformation)o).GetPeakValue(out r.Peak);
        Guid gs = typeof(IAudioSessionManager2).GUID;
        if (d.Activate(ref gs, 23, IntPtr.Zero, out o) == 0) {
          IAudioSessionEnumerator se; ((IAudioSessionManager2)o).GetSessionEnumerator(out se);
          int sc; se.GetCount(out sc);
          for (int k = 0; k < sc; k++) {
            IAudioSessionControl2 s; se.GetSession(k, out s);
            int st; s.GetState(out st);
            int pid; s.GetProcessId(out pid);
            float sp = 0; var m = s as IAudioMeterInformation; if (m != null) m.GetPeakValue(out sp);
            if (st == 1) r.Sessions.Add(pid + ":" + sp.ToString("0.00"));
          }
        }
        rows.Add(r);
      }
      return rows;
    }
  }
}
"@
Add-Type -TypeDefinition $code -Language CSharp

$names = @{}
Get-AudioDevice -List | ForEach-Object { $names[$_.ID] = "$($_.Type.Substring(0,3)) $($_.Name)" }
$procName = @{}
function PName($procId) {
  if (-not $procName.ContainsKey($procId)) { $p = Get-Process -Id $procId -ErrorAction SilentlyContinue; $procName[$procId] = if ($p) { $p.ProcessName } else { "pid$procId" } }
  return $procName[$procId]
}

$end = (Get-Date).AddSeconds($Seconds)
while ((Get-Date) -lt $end) {
  $t = Get-Date -Format "HH:mm:ss"
  foreach ($r in [Diag.Probe]::Snapshot()) {
    $name = $names[$r.Id]; if (-not $name) { $name = $r.Id }
    if ($r.Peak -lt 0.005 -and $r.Sessions.Count -eq 0) { continue }
    $sess = ($r.Sessions | ForEach-Object { $a = $_.Split(":"); "$(PName ([int]$a[0]))=$($a[1])" }) -join ", "
    $line = "{0}  {1,-62} peak={2:0.00}  apps: {3}" -f $t, $name.Substring(0, [Math]::Min(62, $name.Length)), $r.Peak, $sess
    if ($Out) { Add-Content -Path $Out -Value $line } else { $line }
  }
  if ($Out) { Add-Content -Path $Out -Value "" }
  Start-Sleep -Milliseconds 1000
}
