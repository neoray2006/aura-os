using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace AuraDesktop
{
    // ==================== Windows CoreAudio COM (Peak + Master Volume + Per-App Mixer) ====================
    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumeratorComObject { }

    [ComImport]
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [ComImport]
    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [ComImport]
    [Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioMeterInformation
    {
        [PreserveSig] int GetPeakValue(out float pfPeak);
    }

    [ComImport]
    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioEndpointVolume
    {
        [PreserveSig] int RegisterControlChangeNotify(IntPtr pNotify);
        [PreserveSig] int UnregisterControlChangeNotify(IntPtr pNotify);
        [PreserveSig] int GetChannelCount(out uint pnChannelCount);
        [PreserveSig] int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        [PreserveSig] int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        [PreserveSig] int GetMasterVolumeLevel(out float pfLevelDB);
        [PreserveSig] int GetMasterVolumeLevelScalar(out float pfLevel);
        [PreserveSig] int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        [PreserveSig] int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        [PreserveSig] int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        [PreserveSig] int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
        [PreserveSig] int GetVolumeStepInfo(out uint pnStep, out uint pnStepCount);
        [PreserveSig] int VolumeStepUp(ref Guid pguidEventContext);
        [PreserveSig] int VolumeStepDown(ref Guid pguidEventContext);
        [PreserveSig] int QueryHardwareSupport(out uint pdwHardwareSupportMask);
        [PreserveSig] int GetVolumeRange(out float pflVolumeMindB, out float pflVolumeMaxdB, out float pflVolumeIncrementdB);
    }

    [ComImport]
    [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr SessionControl);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr AudioVolume);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);
        [PreserveSig] int RegisterSessionNotification(IntPtr SessionNotification);
        [PreserveSig] int UnregisterSessionNotification(IntPtr SessionNotification);
        [PreserveSig] int RegisterDuckNotification([MarshalAs(UnmanagedType.LPWStr)] string sessionID, IntPtr duckNotification);
        [PreserveSig] int UnregisterDuckNotification(IntPtr duckNotification);
    }

    [ComImport]
    [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int SessionCount);
        [PreserveSig] int GetSession(int SessionCount, [MarshalAs(UnmanagedType.Interface)] out IAudioSessionControl Session);
    }

    [ComImport]
    [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionControl
    {
        [PreserveSig] int GetState(out int pRetVal);
        [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetGroupingParam(out Guid pRetVal);
        [PreserveSig] int SetGroupingParam(ref Guid Override, ref Guid EventContext);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr NewNotifications);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr NewNotifications);
    }

    [ComImport]
    [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionControl2
    {
        [PreserveSig] int GetState(out int pRetVal);
        [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetGroupingParam(out Guid pRetVal);
        [PreserveSig] int SetGroupingParam(ref Guid Override, ref Guid EventContext);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr NewNotifications);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr NewNotifications);
        [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int GetProcessId(out uint pRetVal);
        [PreserveSig] int IsSystemSoundsSession();
        [PreserveSig] int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool optOut);
    }

    [ComImport]
    [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ISimpleAudioVolume
    {
        [PreserveSig] int SetMasterVolume(float fLevel, ref Guid EventContext);
        [PreserveSig] int GetMasterVolume(out float pfLevel);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid EventContext);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    public class AuraNative
    {
        // ==================== Win32 P/Invoke ====================
        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
        private static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
        private static extern IntPtr FindWindowEx(IntPtr parentHandle, IntPtr childAfter, string lclassName, string windowTitle);

        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc enumProc, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool SetWindowText(IntPtr hWnd, string lpString);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern int GetWindowTextLength(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        private static extern int SetWindowCompositionAttribute(IntPtr hwnd, ref WindowCompositionAttributeData data);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        [DllImport("user32.dll")]
        private static extern bool LockWorkStation();

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);

        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
        private static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool GetSystemTimes(out FILETIME lpIdleTime, out FILETIME lpKernelTime, out FILETIME lpUserTime);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GlobalMemoryStatusEx([In, Out] MEMORYSTATUSEX lpBuffer);

        [DllImport("shell32.dll")]
        private static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);

        [DllImport("shell32.dll")]
        private static extern int SHEmptyRecycleBin(IntPtr hwnd, string pszRootPath, uint dwFlags);

        [DllImport("shell32.dll")]
        private static extern uint SHAppBarMessage(uint dwMessage, ref APPBARDATA pData);

        [DllImport("dwmapi.dll")]
        private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

        [DllImport("user32.dll")]
        private static extern int GetWindowRgnBox(IntPtr hWnd, out RECT lprc);

        // ==================== Constants ====================
        private const int SW_HIDE = 0;
        private const int SW_SHOW = 5;
        private const int SW_MINIMIZE = 6;
        private const int SW_RESTORE = 9;
        private const int GWL_STYLE = -16;
        private const int GWL_EXSTYLE = -20;
        private const int WS_POPUP = unchecked((int)0x80000000);
        private const int WS_CAPTION = 0x00C00000;
        private const int WS_BORDER = 0x00800000;
        private const int WS_DLGFRAME = 0x00400000;
        private const int WS_THICKFRAME = 0x00040000;
        private const int WS_SYSMENU = 0x00080000;
        private const int WS_MINIMIZEBOX = 0x00020000;
        private const int WS_MAXIMIZEBOX = 0x00010000;
        private const int WS_STRIP_MASK = WS_CAPTION | WS_BORDER | WS_DLGFRAME | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX;
        private const int WS_EX_LAYERED = 0x00080000;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_EX_APPWINDOW = 0x00040000;
        private const int WS_EX_NOACTIVATE = 0x08000000;
        private const uint GW_OWNER = 4;
        private const int DWMWA_CLOAKED = 14;
        private const uint LWA_ALPHA = 0x00000002;

        private static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOZORDER = 0x0004;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_FRAMECHANGED = 0x0020;

        private const int SPI_SETDESKWALLPAPER = 20;
        private const int SPIF_UPDATEINIFILE = 0x01;
        private const int SPIF_SENDWININICHANGE = 0x02;

        private const uint WM_SETTINGCHANGE = 0x001A;
        private const uint SMTO_ABORTIFHUNG = 0x0002;

        private const uint ABM_SETSTATE = 0x0000000A;
        private const int ABS_AUTOHIDE = 0x0000001;
        private const int ABS_ALWAYSONTOP = 0x0000002;

        [StructLayout(LayoutKind.Sequential)]
        private struct APPBARDATA
        {
            public int cbSize;
            public IntPtr hWnd;
            public uint uCallbackMessage;
            public uint uEdge;
            public RECT rc;
            public int lParam;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        private struct FILETIME { public uint dwLowDateTime; public uint dwHighDateTime; }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        private class MEMORYSTATUSEX
        {
            public uint dwLength;
            public uint dwMemoryLoad;
            public ulong ullTotalPhys;
            public ulong ullAvailPhys;
            public ulong ullTotalPageFile;
            public ulong ullAvailPageFile;
            public ulong ullTotalVirtual;
            public ulong ullAvailVirtual;
            public ulong ullAvailExtendedVirtual;
            public MEMORYSTATUSEX() { this.dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX)); }
        }

        private enum AccentState
        {
            ACCENT_DISABLED = 0,
            ACCENT_ENABLE_GRADIENT = 1,
            ACCENT_ENABLE_TRANSPARENTGRADIENT = 2,
            ACCENT_ENABLE_BLURBEHIND = 3,
            ACCENT_ENABLE_ACRYLICBLURBEHIND = 4
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct AccentPolicy
        {
            public AccentState AccentState;
            public int AccentFlags;
            public uint GradientColor;
            public int AnimationId;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WindowCompositionAttributeData
        {
            public int Attribute;
            public IntPtr Data;
            public int SizeOfData;
        }

        // ==================== State ====================
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 60 * 1024 * 1024 };
        private static readonly object WriteLock = new object();

        private static ulong _prevIdle = 0;
        private static ulong _prevKernel = 0;
        private static ulong _prevUser = 0;
        private static double _lastCpu = 8.0;

        private static IAudioMeterInformation _audioMeter = null;
        private static bool _audioInitTried = false;

        private static volatile string _taskbarMode = "default";
        private static volatile uint _taskbarColor = 0x01000000;
        private static volatile byte _taskbarAlpha = 255;
        private static volatile bool _running = true;
        private static List<IntPtr> _desktopPinnedWindows = new List<IntPtr>();
        private static Dictionary<IntPtr, bool> _overlayGuardedWindows = new Dictionary<IntPtr, bool>();
        private static int _selfPid = Process.GetCurrentProcess().Id;
        private static IntPtr _lastExternalFgHwnd = IntPtr.Zero;

        [STAThread]
        public static void Main(string[] args)
        {
            Console.InputEncoding = Encoding.UTF8;
            Console.OutputEncoding = Encoding.UTF8;

            AppDomain.CurrentDomain.ProcessExit += OnProcessExit;
            SampleCpu();
            InitAudioMeter();

            Thread worker = new Thread(BackgroundMaintainerLoop);
            worker.IsBackground = true;
            worker.Start();

            SendEvent("ready", new Dictionary<string, object> {
                { "osVersion", Environment.OSVersion.Version.ToString() },
                { "desktopIconsVisible", GetDesktopIconsVisible() }
            });

            string line;
            while ((line = Console.ReadLine()) != null)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                try
                {
                    Dictionary<string, object> req = Json.Deserialize<Dictionary<string, object>>(line);
                    HandleRequest(req);
                }
                catch (Exception ex)
                {
                    SendError("parse_error", ex.Message);
                }
            }

            _running = false;
            RestoreTaskbarSafe();
        }

        private static void InitAudioMeter()
        {
            if (_audioInitTried) return;
            _audioInitTried = true;
            try
            {
                IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
                IMMDevice device;
                // eRender = 0, eMultimedia = 1
                if (enumerator.GetDefaultAudioEndpoint(0, 1, out device) == 0 && device != null)
                {
                    Guid iid = typeof(IAudioMeterInformation).GUID;
                    object obj;
                    if (device.Activate(ref iid, 23, IntPtr.Zero, out obj) == 0 && obj != null)
                    {
                        _audioMeter = obj as IAudioMeterInformation;
                    }
                }
            }
            catch { _audioMeter = null; }
        }

        private static double GetAudioPeak()
        {
            if (_audioMeter == null) return 0.0;
            try
            {
                float peak;
                if (_audioMeter.GetPeakValue(out peak) == 0)
                {
                    if (float.IsNaN(peak) || peak < 0f) return 0.0;
                    if (peak > 1f) peak = 1f;
                    return Math.Round(peak, 3);
                }
            }
            catch { }
            return 0.0;
        }

        private static void OnProcessExit(object sender, EventArgs e)
        {
            _running = false;
            RestoreTaskbarSafe();
        }

        private static void BackgroundMaintainerLoop()
        {
            int tick = 0;
            while (_running)
            {
                try
                {
                    if (_taskbarMode != "default") ApplyTaskbarTick();

                    if (tick % 4 == 0 && _overlayGuardedWindows.Count > 0)
                    {
                        lock (_overlayGuardedWindows)
                        {
                            foreach (KeyValuePair<IntPtr, bool> kv in _overlayGuardedWindows)
                            {
                                IntPtr oh = kv.Key;
                                if (oh == IntPtr.Zero) continue;
                                int st = GetWindowLong(oh, GWL_STYLE);
                                if ((st & WS_POPUP) == 0 || (st & WS_STRIP_MASK) != 0)
                                {
                                    EnforcePopupFrameless(oh, kv.Value);
                                }
                            }
                        }
                    }

                    if (tick % 6 == 0 && _desktopPinnedWindows.Count > 0)
                    {
                        lock (_desktopPinnedWindows)
                        {
                            for (int i = _desktopPinnedWindows.Count - 1; i >= 0; i--)
                            {
                                IntPtr hwnd = _desktopPinnedWindows[i];
                                if (hwnd != IntPtr.Zero)
                                {
                                    SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                                }
                            }
                        }
                    }

                    // Stream fast live audio pulse at ~8Hz so UI breathes organically with music/sound
                    double peak = GetAudioPeak();
                    if (peak > 0.008 || tick % 4 == 0)
                    {
                        SendEvent("audio_pulse", new Dictionary<string, object> { { "peak", peak } });
                    }
                }
                catch { }

                tick++;
                Thread.Sleep(125);
            }
        }

        private static void HandleRequest(Dictionary<string, object> req)
        {
            string id = req.ContainsKey("id") && req["id"] != null ? req["id"].ToString() : "";
            string cmd = req.ContainsKey("cmd") && req["cmd"] != null ? req["cmd"].ToString() : "";

            try
            {
                object result = null;
                switch (cmd)
                {
                    case "get_telemetry":
                        result = GetTelemetry(GetInt(req, "parentPid", 0));
                        break;
                    case "focus_window":
                        result = FocusOrToggleWindow(req);
                        break;
                    case "set_taskbar":
                        result = SetTaskbarStyle(req);
                        break;
                    case "set_taskbar_alignment":
                        result = SetTaskbarAlignment(req);
                        break;
                    case "set_taskbar_autohide":
                        result = SetTaskbarAutoHide(req);
                        break;
                    case "get_desktop_icons":
                        result = new Dictionary<string, object> { { "visible", GetDesktopIconsVisible() } };
                        break;
                    case "set_desktop_icons":
                        bool vis = GetBool(req, "visible", true);
                        SetDesktopIconsVisible(vis);
                        result = new Dictionary<string, object> { { "visible", GetDesktopIconsVisible() } };
                        break;
                    case "scan_apps":
                        result = ScanAppsAndDesktop();
                        break;
                    case "apply_icon_pack":
                        result = ApplyIconPack(req);
                        break;
                    case "restore_icons":
                        result = RestoreOriginalIcons(req);
                        break;
                    case "system_action":
                        result = PerformSystemAction(req);
                        break;
                    case "pin_desktop_window":
                        result = PinWindowToDesktop(req);
                        break;
                    case "style_overlay_window":
                        result = StyleOverlayWindow(req);
                        break;
                    case "get_audio_mixer":
                        result = GetAudioMixer(GetInt(req, "parentPid", 0));
                        break;
                    case "set_master_volume":
                        result = SetMasterVolumeCmd(req);
                        break;
                    case "set_app_audio":
                        result = SetAppAudioCmd(req);
                        break;
                    case "capture_screen":
                        result = CaptureScreenDiagnostic(req);
                        break;
                    default:
                        SendResponse(id, false, null, "Unknown command: " + cmd);
                        return;
                }
                SendResponse(id, true, result, null);
            }
            catch (Exception ex)
            {
                SendResponse(id, false, null, ex.Message);
            }
        }

        // ==================== Telemetry + Active App + Media + Open Windows ====================
        private static ulong FileTimeToUlong(FILETIME ft)
        {
            return ((ulong)ft.dwHighDateTime << 32) | ft.dwLowDateTime;
        }

        private static double SampleCpu()
        {
            FILETIME idleFt, kernelFt, userFt;
            if (!GetSystemTimes(out idleFt, out kernelFt, out userFt)) return _lastCpu;

            ulong idle = FileTimeToUlong(idleFt);
            ulong kernel = FileTimeToUlong(kernelFt);
            ulong user = FileTimeToUlong(userFt);

            ulong idleDiff = idle - _prevIdle;
            ulong kernelDiff = kernel - _prevKernel;
            ulong userDiff = user - _prevUser;

            _prevIdle = idle;
            _prevKernel = kernel;
            _prevUser = user;

            ulong total = kernelDiff + userDiff;
            if (total > 0)
            {
                double busy = (double)(total - idleDiff) / (double)total * 100.0;
                if (busy < 0) busy = 0;
                if (busy > 100) busy = 100;
                _lastCpu = Math.Round(busy, 1);
            }
            return _lastCpu;
        }

        private static Dictionary<string, object> GetTelemetry(int electronPid)
        {
            double cpu = SampleCpu();
            double audioPeak = GetAudioPeak();

            MEMORYSTATUSEX mem = new MEMORYSTATUSEX();
            GlobalMemoryStatusEx(mem);
            double totalRamGb = Math.Round(mem.ullTotalPhys / (1024.0 * 1024.0 * 1024.0), 1);
            double usedRamGb = Math.Round((mem.ullTotalPhys - mem.ullAvailPhys) / (1024.0 * 1024.0 * 1024.0), 1);
            int ramPercent = (int)mem.dwMemoryLoad;

            double diskTotalGb = 0, diskUsedGb = 0;
            int diskPercent = 0;
            try
            {
                DriveInfo drive = new DriveInfo(Path.GetPathRoot(Environment.SystemDirectory));
                if (drive.IsReady)
                {
                    diskTotalGb = Math.Round(drive.TotalSize / (1024.0 * 1024.0 * 1024.0), 0);
                    diskUsedGb = Math.Round((drive.TotalSize - drive.TotalFreeSpace) / (1024.0 * 1024.0 * 1024.0), 0);
                    if (drive.TotalSize > 0)
                        diskPercent = (int)Math.Round((double)(drive.TotalSize - drive.TotalFreeSpace) / drive.TotalSize * 100.0);
                }
            }
            catch { }

            PowerStatus power = SystemInformation.PowerStatus;
            int batteryPercent = (int)Math.Round(power.BatteryLifePercent * 100.0);
            if (batteryPercent > 100 || batteryPercent < 0) batteryPercent = 100;
            bool hasBattery = (power.BatteryChargeStatus & BatteryChargeStatus.NoSystemBattery) == 0;
            bool isCharging = power.PowerLineStatus == PowerLineStatus.Online;

            bool fgMaximized = false;
            string activeAppName = "Aura OS";
            string activeWindowTitle = "";
            IntPtr fg = GetForegroundWindow();

            if (fg != IntPtr.Zero)
            {
                try
                {
                    StringBuilder cls = new StringBuilder(128);
                    GetClassName(fg, cls, cls.Capacity);
                    string cName = cls.ToString();
                    if (cName != "Progman" && cName != "WorkerW" && cName != "Shell_TrayWnd")
                    {
                        fgMaximized = IsZoomed(fg);
                        int len = GetWindowTextLength(fg);
                        if (len > 0)
                        {
                            StringBuilder sb = new StringBuilder(len + 2);
                            GetWindowText(fg, sb, sb.Capacity);
                            activeWindowTitle = sb.ToString().Trim();
                        }
                        uint pid;
                        GetWindowThreadProcessId(fg, out pid);
                        if (pid != 0 && pid != _selfPid && pid != (uint)electronPid)
                        {
                            _lastExternalFgHwnd = fg;
                            try
                            {
                                Process p = Process.GetProcessById((int)pid);
                                activeAppName = PrettifyProcessName(p.ProcessName, activeWindowTitle);
                            }
                            catch { }
                        }
                        else if (pid == (uint)electronPid)
                        {
                            activeAppName = "Aura OS";
                        }
                    }
                }
                catch { }
            }

            // Detect Now Playing media window title (Spotify, VLC, Apple Music, YouTube in browser)
            string mediaTitle = "";
            string mediaApp = "";
            List<Dictionary<string, object>> openWindows = GetOpenTaskWindows(electronPid, fg, out mediaTitle, out mediaApp);

            int masterVol = 50;
            bool masterMuted = false;
            ReadMasterVolumeState(out masterVol, out masterMuted);

            long uptimeSec = (long)(Environment.TickCount & Int32.MaxValue) / 1000;

            return new Dictionary<string, object>
            {
                { "cpu", cpu },
                { "audioPeak", audioPeak },
                { "masterVolume", masterVol },
                { "masterMuted", masterMuted },
                { "ramPercent", ramPercent },
                { "ramUsedGb", usedRamGb },
                { "ramTotalGb", totalRamGb },
                { "diskPercent", diskPercent },
                { "diskUsedGb", diskUsedGb },
                { "diskTotalGb", diskTotalGb },
                { "hasBattery", hasBattery },
                { "batteryPercent", batteryPercent },
                { "isCharging", isCharging },
                { "uptimeSec", uptimeSec },
                { "foregroundMaximized", fgMaximized },
                { "activeAppName", activeAppName },
                { "activeWindowTitle", activeWindowTitle },
                { "mediaTitle", mediaTitle },
                { "mediaApp", mediaApp },
                { "openWindows", openWindows },
                { "desktopIconsVisible", GetDesktopIconsVisible() }
            };
        }

        private static string PrettifyProcessName(string procName, string windowTitle = "")
        {
            if (string.IsNullOrEmpty(procName)) return "Aura OS";
            string lower = procName.ToLowerInvariant();
            if (lower == "applicationframehost")
            {
                return !string.IsNullOrWhiteSpace(windowTitle) ? windowTitle.Trim() : "Windows App";
            }
            if (lower == "shellexperiencehost" || lower == "searchhost" || lower == "startmenuexperiencehost" || lower == "textinputhost" || lower == "lockapp")
            {
                return "Aura OS";
            }
            if (lower == "screenclippinghost" || lower == "snippingtool") return "גזירת מסך";
            if (lower == "explorer") return "סייר הקבצים";
            if (lower == "chrome") return "Chrome";
            if (lower == "brave") return "Brave";
            if (lower == "msedge") return "Edge";
            if (lower == "code") return "VS Code";
            if (lower == "spotify") return "Spotify";
            if (lower == "discord") return "Discord";
            if (lower == "windowsterminal") return "Terminal";
            return char.ToUpper(procName[0]) + procName.Substring(1);
        }

        private static List<Dictionary<string, object>> GetOpenTaskWindows(int electronPid, IntPtr fgHwnd, out string detectedMediaTitle, out string detectedMediaApp)
        {
            List<Dictionary<string, object>> list = new List<Dictionary<string, object>>();
            string mTitle = "";
            string mApp = "";

            EnumWindows(delegate (IntPtr hWnd, IntPtr lParam)
            {
                if (!IsWindowVisible(hWnd)) return true;

                int len = GetWindowTextLength(hWnd);
                if (len <= 0) return true;

                int cloaked = 0;
                DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, sizeof(int));
                if (cloaked != 0) return true;

                int exStyle = GetWindowLong(hWnd, GWL_EXSTYLE);
                bool isTool = (exStyle & WS_EX_TOOLWINDOW) != 0;
                bool isAppWin = (exStyle & WS_EX_APPWINDOW) != 0;
                IntPtr owner = GetWindow(hWnd, GW_OWNER);
                if ((isTool || owner != IntPtr.Zero) && !isAppWin) return true;

                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                if (pid == 0 || pid == (uint)_selfPid || pid == (uint)electronPid) return true;

                StringBuilder sb = new StringBuilder(len + 2);
                GetWindowText(hWnd, sb, sb.Capacity);
                string title = sb.ToString().Trim();
                if (string.IsNullOrEmpty(title) || title == "Program Manager" || title == "Windows Input Experience") return true;

                string procName = "";
                string exePath = "";
                try
                {
                    Process proc = Process.GetProcessById((int)pid);
                    procName = proc.ProcessName;
                    try { exePath = proc.MainModule.FileName; } catch { }
                }
                catch { return true; }

                string pLower = procName.ToLowerInvariant();
                if (pLower == "spotify" && title.IndexOf("Spotify", StringComparison.OrdinalIgnoreCase) < 0 && title.Contains("-"))
                {
                    mTitle = title;
                    mApp = "Spotify";
                }
                else if (string.IsNullOrEmpty(mTitle) && (title.Contains("YouTube") || pLower == "vlc"))
                {
                    mTitle = title.Replace(" - YouTube", "").Replace(" - Google Chrome", "").Replace(" - Microsoft​ Edge", "").Trim();
                    mApp = pLower == "vlc" ? "VLC" : "YouTube";
                }

                if (list.Count < 14)
                {
                    list.Add(new Dictionary<string, object>
                    {
                        { "hwnd", hWnd.ToInt64().ToString() },
                        { "title", title },
                        { "processName", procName },
                        { "appName", PrettifyProcessName(procName, title) },
                        { "exePath", exePath },
                        { "isMinimized", IsIconic(hWnd) },
                        { "isFocused", hWnd == fgHwnd }
                    });
                }
                return true;
            }, IntPtr.Zero);

            detectedMediaTitle = mTitle;
            detectedMediaApp = mApp;
            return list;
        }

        private static Dictionary<string, object> FocusOrToggleWindow(Dictionary<string, object> req)
        {
            long hwndVal = 0;
            if (req.ContainsKey("hwnd") && req["hwnd"] != null)
                long.TryParse(req["hwnd"].ToString(), out hwndVal);

            if (hwndVal != 0)
            {
                IntPtr hWnd = new IntPtr(hwndVal);
                IntPtr curFg = GetForegroundWindow();
                if (IsIconic(hWnd))
                {
                    ShowWindow(hWnd, SW_RESTORE);
                    SetForegroundWindow(hWnd);
                    _lastExternalFgHwnd = hWnd;
                }
                else if (curFg == hWnd || _lastExternalFgHwnd == hWnd)
                {
                    ShowWindow(hWnd, SW_MINIMIZE);
                    if (_lastExternalFgHwnd == hWnd) _lastExternalFgHwnd = IntPtr.Zero;
                }
                else
                {
                    SetForegroundWindow(hWnd);
                    _lastExternalFgHwnd = hWnd;
                }
            }
            return new Dictionary<string, object> { { "ok", true } };
        }

        // ==================== Taskbar Styler ====================
        private static Dictionary<string, object> SetTaskbarStyle(Dictionary<string, object> req)
        {
            string mode = GetString(req, "mode", "default");
            int alpha = GetInt(req, "opacity", 255);
            if (alpha < 20) alpha = 20;
            if (alpha > 255) alpha = 255;

            string hexColor = GetString(req, "tintHex", "#080b14");
            _taskbarColor = HexToAbgr(hexColor, (byte)Math.Min(220, alpha));
            _taskbarAlpha = (byte)alpha;

            if (mode == "default")
            {
                _taskbarMode = "default";
                RestoreTaskbarSafe();
            }
            else
            {
                if (mode != "dock_only") ShowTaskbarWindows(true);
                _taskbarMode = mode;
                ApplyTaskbarTick();
            }

            return new Dictionary<string, object> { { "mode", _taskbarMode }, { "opacity", alpha } };
        }

        private static uint HexToAbgr(string hex, byte alphaByte)
        {
            try
            {
                string clean = hex.Replace("#", "").Trim();
                if (clean.Length == 6)
                {
                    byte r = Convert.ToByte(clean.Substring(0, 2), 16);
                    byte g = Convert.ToByte(clean.Substring(2, 2), 16);
                    byte b = Convert.ToByte(clean.Substring(4, 2), 16);
                    return ((uint)alphaByte << 24) | ((uint)b << 16) | ((uint)g << 8) | r;
                }
            }
            catch { }
            return ((uint)alphaByte << 24) | 0x00140b08;
        }

        private static List<IntPtr> GetTaskbarHandles()
        {
            List<IntPtr> list = new List<IntPtr>();
            IntPtr mainTray = FindWindow("Shell_TrayWnd", null);
            if (mainTray != IntPtr.Zero) list.Add(mainTray);

            IntPtr sec = IntPtr.Zero;
            while (true)
            {
                sec = FindWindowEx(IntPtr.Zero, sec, "Shell_SecondaryTrayWnd", null);
                if (sec == IntPtr.Zero) break;
                list.Add(sec);
            }
            return list;
        }

        private static void ShowTaskbarWindows(bool show)
        {
            foreach (IntPtr hwnd in GetTaskbarHandles())
                ShowWindow(hwnd, show ? SW_SHOW : SW_HIDE);
        }

        private static void ApplyTaskbarTick()
        {
            string mode = _taskbarMode;
            foreach (IntPtr hwnd in GetTaskbarHandles())
            {
                if (mode == "dock_only")
                {
                    if (IsWindowVisible(hwnd)) ShowWindow(hwnd, SW_HIDE);
                    continue;
                }

                if (!IsWindowVisible(hwnd)) ShowWindow(hwnd, SW_SHOW);

                AccentPolicy accent = new AccentPolicy();
                if (mode == "clear")
                {
                    accent.AccentState = AccentState.ACCENT_ENABLE_TRANSPARENTGRADIENT;
                    accent.AccentFlags = 2;
                    accent.GradientColor = 0x01000000;
                }
                else if (mode == "glass")
                {
                    accent.AccentState = AccentState.ACCENT_ENABLE_ACRYLICBLURBEHIND;
                    accent.AccentFlags = 2;
                    accent.GradientColor = _taskbarColor;
                }
                else if (mode == "tinted")
                {
                    accent.AccentState = AccentState.ACCENT_ENABLE_TRANSPARENTGRADIENT;
                    accent.AccentFlags = 2;
                    accent.GradientColor = _taskbarColor;
                }

                int size = Marshal.SizeOf(accent);
                IntPtr ptr = Marshal.AllocHGlobal(size);
                try
                {
                    Marshal.StructureToPtr(accent, ptr, false);
                    WindowCompositionAttributeData data = new WindowCompositionAttributeData();
                    data.Attribute = 19;
                    data.SizeOfData = size;
                    data.Data = ptr;
                    SetWindowCompositionAttribute(hwnd, ref data);
                }
                finally { Marshal.FreeHGlobal(ptr); }

                byte targetAlpha = mode == "clear" ? (byte)Math.Min((int)_taskbarAlpha, 180) : _taskbarAlpha;
                int exStyle = GetWindowLong(hwnd, GWL_EXSTYLE);
                if ((exStyle & WS_EX_LAYERED) == 0)
                    SetWindowLong(hwnd, GWL_EXSTYLE, exStyle | WS_EX_LAYERED);
                SetLayeredWindowAttributes(hwnd, 0, targetAlpha, LWA_ALPHA);
            }
        }

        private static void RestoreTaskbarSafe()
        {
            try
            {
                foreach (IntPtr hwnd in GetTaskbarHandles())
                {
                    ShowWindow(hwnd, SW_SHOW);
                    SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);
                    AccentPolicy accent = new AccentPolicy { AccentState = AccentState.ACCENT_DISABLED };
                    int size = Marshal.SizeOf(accent);
                    IntPtr ptr = Marshal.AllocHGlobal(size);
                    try
                    {
                        Marshal.StructureToPtr(accent, ptr, false);
                        WindowCompositionAttributeData data = new WindowCompositionAttributeData { Attribute = 19, SizeOfData = size, Data = ptr };
                        SetWindowCompositionAttribute(hwnd, ref data);
                    }
                    finally { Marshal.FreeHGlobal(ptr); }
                }
            }
            catch { }
        }

        private static Dictionary<string, object> SetTaskbarAlignment(Dictionary<string, object> req)
        {
            string align = GetString(req, "align", "center");
            int val = align == "left" ? 0 : 1;
            using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", true))
            {
                if (key != null) key.SetValue("TaskbarAl", val, RegistryValueKind.DWord);
            }
            BroadcastSettingChange("TraySettings");
            return new Dictionary<string, object> { { "align", align } };
        }

        private static Dictionary<string, object> SetTaskbarAutoHide(Dictionary<string, object> req)
        {
            bool autoHide = GetBool(req, "autoHide", false);
            IntPtr tray = FindWindow("Shell_TrayWnd", null);
            APPBARDATA abd = new APPBARDATA();
            abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
            abd.hWnd = tray;
            abd.lParam = autoHide ? ABS_AUTOHIDE : ABS_ALWAYSONTOP;
            SHAppBarMessage(ABM_SETSTATE, ref abd);
            return new Dictionary<string, object> { { "autoHide", autoHide } };
        }

        // ==================== Desktop Icons Controller ====================
        private static IntPtr GetDesktopListViewHandle()
        {
            IntPtr defView = IntPtr.Zero;
            IntPtr progman = FindWindow("Progman", null);
            if (progman != IntPtr.Zero)
                defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);

            if (defView == IntPtr.Zero)
            {
                EnumWindows(delegate (IntPtr topHwnd, IntPtr lParam)
                {
                    IntPtr dv = FindWindowEx(topHwnd, IntPtr.Zero, "SHELLDLL_DefView", null);
                    if (dv != IntPtr.Zero) { defView = dv; return false; }
                    return true;
                }, IntPtr.Zero);
            }

            if (defView != IntPtr.Zero)
            {
                IntPtr listView = FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
                return listView != IntPtr.Zero ? listView : defView;
            }
            return IntPtr.Zero;
        }

        private static bool GetDesktopIconsVisible()
        {
            IntPtr lv = GetDesktopListViewHandle();
            return lv == IntPtr.Zero || IsWindowVisible(lv);
        }

        private static void SetDesktopIconsVisible(bool visible)
        {
            IntPtr lv = GetDesktopListViewHandle();
            if (lv != IntPtr.Zero) ShowWindow(lv, visible ? SW_SHOW : SW_HIDE);
        }

        private static void EnforcePopupFrameless(IntPtr hwnd, bool noActivate)
        {
            if (hwnd == IntPtr.Zero) return;
            try { SetWindowText(hwnd, ""); } catch { }
            bool changed = false;
            int style = GetWindowLong(hwnd, GWL_STYLE);
            int newStyle = (style | WS_POPUP) & ~WS_STRIP_MASK;
            if (newStyle != style)
            {
                SetWindowLong(hwnd, GWL_STYLE, newStyle);
                changed = true;
            }
            int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
            int newEx = (ex | WS_EX_TOOLWINDOW) & ~WS_EX_APPWINDOW;
            if (noActivate) newEx |= WS_EX_NOACTIVATE;
            else newEx &= ~WS_EX_NOACTIVATE;
            if (newEx != ex)
            {
                SetWindowLong(hwnd, GWL_EXSTYLE, newEx);
                changed = true;
            }
            if (changed)
            {
                SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
        }

        private static Dictionary<string, object> PinWindowToDesktop(Dictionary<string, object> req)
        {
            long hwndLong = 0;
            if (req.ContainsKey("hwnd") && req["hwnd"] != null)
                long.TryParse(req["hwnd"].ToString(), out hwndLong);
            bool pin = GetBool(req, "pin", true);
            if (hwndLong != 0)
            {
                IntPtr hwnd = new IntPtr(hwndLong);
                EnforcePopupFrameless(hwnd, false);
                lock (_overlayGuardedWindows)
                {
                    _overlayGuardedWindows[hwnd] = false;
                }
                lock (_desktopPinnedWindows)
                {
                    if (pin)
                    {
                        if (!_desktopPinnedWindows.Contains(hwnd)) _desktopPinnedWindows.Add(hwnd);
                        SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                    }
                    else _desktopPinnedWindows.Remove(hwnd);
                }
            }
            return new Dictionary<string, object> { { "pinned", pin } };
        }

        private static Dictionary<string, object> StyleOverlayWindow(Dictionary<string, object> req)
        {
            long hwndLong = 0;
            if (req.ContainsKey("hwnd") && req["hwnd"] != null)
                long.TryParse(req["hwnd"].ToString(), out hwndLong);
            bool noActivate = GetBool(req, "noActivate", true);
            bool queryOnly = GetBool(req, "queryOnly", false);

            if (hwndLong == 0)
                return new Dictionary<string, object> { { "ok", false } };

            IntPtr hwnd = new IntPtr(hwndLong);
            if (!queryOnly)
            {
                EnforcePopupFrameless(hwnd, noActivate);
                lock (_overlayGuardedWindows)
                {
                    _overlayGuardedWindows[hwnd] = noActivate;
                }
            }

            if (GetBool(req, "stressNcActivate", false))
            {
                // Simulate Win32 focus/unfocus WM_NCACTIVATE (0x0086) to prove DefWindowProc draws zero titlebar!
                SendMessage(hwnd, 0x0086, new IntPtr(1), IntPtr.Zero);
                SendMessage(hwnd, 0x0086, IntPtr.Zero, IntPtr.Zero);
            }

            RECT rgnBox = new RECT();
            int rgnType = 0;
            try { rgnType = GetWindowRgnBox(hwnd, out rgnBox); } catch { }

            int verifyStyle = GetWindowLong(hwnd, GWL_STYLE);
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "hasCaption", (verifyStyle & WS_CAPTION) != 0 },
                { "isPopup", (verifyStyle & WS_POPUP) != 0 },
                { "styleHex", verifyStyle.ToString("X8") },
                { "exStyleHex", GetWindowLong(hwnd, GWL_EXSTYLE).ToString("X8") },
                { "rgnType", rgnType },
                { "rgnTop", rgnBox.Top },
                { "rgnLeft", rgnBox.Left },
                { "rgnRight", rgnBox.Right },
                { "rgnBottom", rgnBox.Bottom },
                { "rgnWidth", rgnBox.Right - rgnBox.Left },
                { "rgnHeight", rgnBox.Bottom - rgnBox.Top }
            };
        }

        private static Dictionary<string, object> CaptureScreenDiagnostic(Dictionary<string, object> req)
        {
            string outPath = GetString(req, "path", "");
            if (string.IsNullOrEmpty(outPath))
                return new Dictionary<string, object> { { "ok", false } };
            try
            {
                Rectangle bounds = Screen.PrimaryScreen.Bounds;
                using (Bitmap bmp = new Bitmap(bounds.Width, bounds.Height))
                {
                    using (Graphics g = Graphics.FromImage(bmp))
                    {
                        g.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size);
                    }
                    Directory.CreateDirectory(Path.GetDirectoryName(outPath));
                    bmp.Save(outPath, ImageFormat.Png);
                }
                return new Dictionary<string, object> { { "ok", true }, { "path", outPath } };
            }
            catch (Exception ex)
            {
                return new Dictionary<string, object> { { "ok", false }, { "error", ex.Message } };
            }
        }

        // ==================== CoreAudio Master Volume & Per-App Mixer ====================
        private static IMMDevice GetActiveAudioDevice()
        {
            try
            {
                IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
                IMMDevice device;
                // eRender = 0, eConsole = 0
                if (enumerator.GetDefaultAudioEndpoint(0, 0, out device) == 0 && device != null)
                    return device;
                if (enumerator.GetDefaultAudioEndpoint(0, 1, out device) == 0 && device != null)
                    return device;
            }
            catch { }
            return null;
        }

        private static IAudioEndpointVolume ActivateEndpointVolume(IMMDevice device)
        {
            if (device == null) return null;
            try
            {
                Guid iid = typeof(IAudioEndpointVolume).GUID;
                object obj;
                if (device.Activate(ref iid, 23, IntPtr.Zero, out obj) == 0 && obj != null)
                    return obj as IAudioEndpointVolume;
            }
            catch { }
            return null;
        }

        private static void ReadMasterVolumeState(out int volPercent, out bool muted)
        {
            volPercent = 50;
            muted = false;
            IMMDevice dev = GetActiveAudioDevice();
            if (dev == null) return;
            IAudioEndpointVolume ep = null;
            try
            {
                ep = ActivateEndpointVolume(dev);
                if (ep != null)
                {
                    float scalar;
                    if (ep.GetMasterVolumeLevelScalar(out scalar) == 0 && !float.IsNaN(scalar))
                    {
                        volPercent = (int)Math.Round(Math.Max(0f, Math.Min(1f, scalar)) * 100.0f);
                    }
                    bool m;
                    if (ep.GetMute(out m) == 0) muted = m;
                }
            }
            catch { }
            finally
            {
                if (ep != null) { try { Marshal.ReleaseComObject(ep); } catch { } }
                try { Marshal.ReleaseComObject(dev); } catch { }
            }
        }

        private static Dictionary<string, object> SetMasterVolumeCmd(Dictionary<string, object> req)
        {
            IMMDevice dev = GetActiveAudioDevice();
            if (dev == null) return new Dictionary<string, object> { { "ok", false } };
            IAudioEndpointVolume ep = null;
            try
            {
                ep = ActivateEndpointVolume(dev);
                if (ep == null) return new Dictionary<string, object> { { "ok", false } };

                Guid ctx = Guid.Empty;
                float curScalar = 0.5f;
                ep.GetMasterVolumeLevelScalar(out curScalar);
                bool curMute = false;
                ep.GetMute(out curMute);

                if (req.ContainsKey("toggleMute") && GetBool(req, "toggleMute", false))
                {
                    curMute = !curMute;
                    ep.SetMute(curMute, ref ctx);
                }
                else if (req.ContainsKey("mute") && req["mute"] != null)
                {
                    curMute = GetBool(req, "mute", false);
                    ep.SetMute(curMute, ref ctx);
                }

                if (req.ContainsKey("volume") && req["volume"] != null)
                {
                    int target = GetInt(req, "volume", 50);
                    float nextScalar = Math.Max(0f, Math.Min(1f, target / 100.0f));
                    ep.SetMasterVolumeLevelScalar(nextScalar, ref ctx);
                    curScalar = nextScalar;
                    if (nextScalar > 0.005f && curMute && !req.ContainsKey("mute"))
                    {
                        curMute = false;
                        ep.SetMute(false, ref ctx);
                    }
                }
                else if (req.ContainsKey("delta") && req["delta"] != null)
                {
                    int delta = GetInt(req, "delta", 0);
                    float nextScalar = Math.Max(0f, Math.Min(1f, curScalar + (delta / 100.0f)));
                    ep.SetMasterVolumeLevelScalar(nextScalar, ref ctx);
                    curScalar = nextScalar;
                    if (delta > 0 && curMute)
                    {
                        curMute = false;
                        ep.SetMute(false, ref ctx);
                    }
                }

                int outVol = (int)Math.Round(Math.Max(0f, Math.Min(1f, curScalar)) * 100.0f);
                return new Dictionary<string, object>
                {
                    { "ok", true },
                    { "masterVolume", outVol },
                    { "masterMuted", curMute }
                };
            }
            catch (Exception ex)
            {
                return new Dictionary<string, object> { { "ok", false }, { "error", ex.Message } };
            }
            finally
            {
                if (ep != null) { try { Marshal.ReleaseComObject(ep); } catch { } }
                try { Marshal.ReleaseComObject(dev); } catch { }
            }
        }

        private static T RunOnMta<T>(Func<T> fn)
        {
            if (Thread.CurrentThread.GetApartmentState() == ApartmentState.MTA)
                return fn();
            T res = default(T);
            Exception err = null;
            Thread t = new Thread(delegate ()
            {
                try { res = fn(); }
                catch (Exception ex) { err = ex; }
            });
            t.SetApartmentState(ApartmentState.MTA);
            t.IsBackground = true;
            t.Start();
            t.Join(4000);
            if (err != null) throw err;
            return res;
        }

        private static Dictionary<string, object> GetAudioMixer(int electronPid)
        {
            return RunOnMta<Dictionary<string, object>>(delegate ()
            {
                return GetAudioMixerCore(electronPid);
            });
        }

        private static Dictionary<string, object> GetAudioMixerCore(int electronPid)
        {
            int masterVol = 50;
            bool masterMuted = false;
            List<Dictionary<string, object>> sessionsOut = new List<Dictionary<string, object>>();

            IMMDevice dev = GetActiveAudioDevice();
            if (dev == null)
            {
                return new Dictionary<string, object>
                {
                    { "masterVolume", masterVol },
                    { "masterMuted", masterMuted },
                    { "sessions", sessionsOut }
                };
            }

            IAudioEndpointVolume ep = null;
            IAudioSessionManager2 mgr = null;
            IAudioSessionEnumerator enumerator = null;

            try
            {
                ep = ActivateEndpointVolume(dev);
                if (ep != null)
                {
                    float sc;
                    if (ep.GetMasterVolumeLevelScalar(out sc) == 0 && !float.IsNaN(sc))
                        masterVol = (int)Math.Round(Math.Max(0f, Math.Min(1f, sc)) * 100.0f);
                    bool mm;
                    if (ep.GetMute(out mm) == 0) masterMuted = mm;
                }

                Guid mgrIid = typeof(IAudioSessionManager2).GUID;
                object mgrObj;
                int hrAct = dev.Activate(ref mgrIid, 23, IntPtr.Zero, out mgrObj);
                if (hrAct == 0 && mgrObj != null)
                {
                    mgr = mgrObj as IAudioSessionManager2;
                }

                int hrEnum = -1;
                if (mgr != null)
                {
                    hrEnum = mgr.GetSessionEnumerator(out enumerator);
                }

                if (hrEnum == 0 && enumerator != null)
                {
                    int count = 0;
                    enumerator.GetCount(out count);

                    Dictionary<string, Dictionary<string, object>> grouped = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);

                    for (int i = 0; i < count; i++)
                    {
                        IAudioSessionControl ctrl = null;
                        try
                        {
                            if (enumerator.GetSession(i, out ctrl) != 0 || ctrl == null) continue;

                            int state = 0;
                            ctrl.GetState(out state);
                            // AudioSessionStateExpired == 2
                            if (state == 2) continue;

                            IAudioSessionControl2 ctrl2 = ctrl as IAudioSessionControl2;
                            ISimpleAudioVolume simpleVol = ctrl as ISimpleAudioVolume;
                            if (ctrl2 == null || simpleVol == null) continue;

                            uint pid = 0;
                            ctrl2.GetProcessId(out pid);
                            bool isSys = (ctrl2.IsSystemSoundsSession() == 0) || pid == 0;

                            if (pid == (uint)_selfPid) continue;
                            if (electronPid > 0 && pid == (uint)electronPid && state != 1) continue;

                            string appKey = "__system__";
                            string displayName = "צלילי מערכת";
                            string exePath = "";

                            if (!isSys)
                            {
                                string sessionDisp = "";
                                try { ctrl.GetDisplayName(out sessionDisp); } catch { }
                                string sessId = "";
                                try { ctrl2.GetSessionIdentifier(out sessId); } catch { }

                                try
                                {
                                    Process proc = Process.GetProcessById((int)pid);
                                    string pName = proc.ProcessName;
                                    if (!string.IsNullOrEmpty(pName))
                                    {
                                        appKey = pName.ToLowerInvariant();
                                        try { exePath = proc.MainModule.FileName; } catch { }
                                        // Hide Aura OS internal Electron audio subprocess unless ambient synth is actively loud
                                        if (appKey == "electron" && (string.IsNullOrEmpty(exePath) || exePath.IndexOf("aura-desktop", StringComparison.OrdinalIgnoreCase) >= 0))
                                            continue;
                                        displayName = (electronPid > 0 && pid == (uint)electronPid) ? "Aura Ambient" : PrettifyProcessName(pName);
                                    }
                                    else continue;
                                }
                                catch
                                {
                                    // Fallback when Process.GetProcessById is restricted or elevated: parse exe name from CoreAudio SessionIdentifier!
                                    string parsedExe = ExtractExeFromSessionId(sessId);
                                    if (!string.IsNullOrEmpty(parsedExe))
                                    {
                                        appKey = Path.GetFileNameWithoutExtension(parsedExe).ToLowerInvariant();
                                        displayName = !string.IsNullOrEmpty(sessionDisp) && !sessionDisp.StartsWith("@")
                                            ? sessionDisp
                                            : PrettifyProcessName(appKey);
                                    }
                                    else
                                    {
                                        continue;
                                    }
                                }
                            }

                            float volScalar = 1.0f;
                            simpleVol.GetMasterVolume(out volScalar);
                            int volPct = (int)Math.Round(Math.Max(0f, Math.Min(1f, volScalar)) * 100.0f);

                            bool isMuted = false;
                            simpleVol.GetMute(out isMuted);

                            double peak = 0.0;
                            IAudioMeterInformation meter = ctrl as IAudioMeterInformation;
                            if (meter != null)
                            {
                                float pk;
                                if (meter.GetPeakValue(out pk) == 0 && !float.IsNaN(pk) && pk > 0f)
                                    peak = Math.Round(Math.Min(1.0f, pk), 3);
                            }

                            bool isActive = (state == 1) || (peak > 0.004);

                            if (!grouped.ContainsKey(appKey))
                            {
                                grouped[appKey] = new Dictionary<string, object>
                                {
                                    { "appKey", appKey },
                                    { "pid", (int)pid },
                                    { "name", displayName },
                                    { "exePath", exePath },
                                    { "volume", volPct },
                                    { "muted", isMuted },
                                    { "peak", peak },
                                    { "active", isActive },
                                    { "isSystem", isSys }
                                };
                            }
                            else
                            {
                                Dictionary<string, object> exEntry = grouped[appKey];
                                if (isActive) exEntry["active"] = true;
                                double prevPeak = Convert.ToDouble(exEntry["peak"]);
                                if (peak > prevPeak) exEntry["peak"] = peak;
                                if (!isMuted) exEntry["muted"] = false;
                                if (string.IsNullOrEmpty(exEntry["exePath"] as string) && !string.IsNullOrEmpty(exePath))
                                    exEntry["exePath"] = exePath;
                            }
                        }
                        catch { }
                        finally
                        {
                            if (ctrl != null) { try { Marshal.ReleaseComObject(ctrl); } catch { } }
                        }
                    }

                    foreach (Dictionary<string, object> item in grouped.Values)
                        sessionsOut.Add(item);

                    sessionsOut.Sort(delegate (Dictionary<string, object> a, Dictionary<string, object> b)
                    {
                        bool aSys = Convert.ToBoolean(a["isSystem"]);
                        bool bSys = Convert.ToBoolean(b["isSystem"]);
                        if (aSys != bSys) return aSys ? 1 : -1;
                        bool aAct = Convert.ToBoolean(a["active"]);
                        bool bAct = Convert.ToBoolean(b["active"]);
                        if (aAct != bAct) return aAct ? -1 : 1;
                        return string.Compare(a["name"] as string, b["name"] as string, StringComparison.OrdinalIgnoreCase);
                    });
                }
            }
            catch { }
            finally
            {
                if (enumerator != null) { try { Marshal.ReleaseComObject(enumerator); } catch { } }
                if (mgr != null) { try { Marshal.ReleaseComObject(mgr); } catch { } }
                if (ep != null) { try { Marshal.ReleaseComObject(ep); } catch { } }
                try { Marshal.ReleaseComObject(dev); } catch { }
            }

            return new Dictionary<string, object>
            {
                { "masterVolume", masterVol },
                { "masterMuted", masterMuted },
                { "sessions", sessionsOut }
            };
        }

        private static string ExtractExeFromSessionId(string sessId)
        {
            if (string.IsNullOrEmpty(sessId)) return "";
            try
            {
                int exeIdx = sessId.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
                if (exeIdx > 0)
                {
                    string sub = sessId.Substring(0, exeIdx + 4);
                    int slash = Math.Max(sub.LastIndexOf('\\'), sub.LastIndexOf('/'));
                    int bar = sub.LastIndexOf('|');
                    int start = Math.Max(slash, bar);
                    if (start >= 0 && start + 1 < sub.Length)
                        return sub.Substring(start + 1);
                    return sub;
                }
            }
            catch { }
            return "";
        }

        private static Dictionary<string, object> SetAppAudioCmd(Dictionary<string, object> req)
        {
            return RunOnMta<Dictionary<string, object>>(delegate ()
            {
                return SetAppAudioCore(req);
            });
        }

        private static Dictionary<string, object> SetAppAudioCore(Dictionary<string, object> req)
        {
            string targetKey = GetString(req, "appKey", "").Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(targetKey))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Missing appKey" } };

            bool hasMute = req.ContainsKey("muted") && req["muted"] != null;
            bool targetMute = GetBool(req, "muted", false);
            bool hasVol = req.ContainsKey("volume") && req["volume"] != null;
            int targetVol = GetInt(req, "volume", 100);
            float scalarVol = Math.Max(0f, Math.Min(1f, targetVol / 100.0f));

            int updated = 0;
            IMMDevice dev = GetActiveAudioDevice();
            if (dev == null) return new Dictionary<string, object> { { "ok", false } };

            IAudioSessionManager2 mgr = null;
            IAudioSessionEnumerator enumerator = null;
            try
            {
                Guid mgrIid = typeof(IAudioSessionManager2).GUID;
                object mgrObj;
                if (dev.Activate(ref mgrIid, 23, IntPtr.Zero, out mgrObj) == 0 && mgrObj != null)
                    mgr = mgrObj as IAudioSessionManager2;

                if (mgr != null && mgr.GetSessionEnumerator(out enumerator) == 0 && enumerator != null)
                {
                    int count = 0;
                    enumerator.GetCount(out count);
                    Guid ctx = Guid.Empty;

                    for (int i = 0; i < count; i++)
                    {
                        IAudioSessionControl ctrl = null;
                        try
                        {
                            if (enumerator.GetSession(i, out ctrl) != 0 || ctrl == null) continue;
                            int state = 0;
                            ctrl.GetState(out state);
                            if (state == 2) continue;

                            IAudioSessionControl2 ctrl2 = ctrl as IAudioSessionControl2;
                            ISimpleAudioVolume simpleVol = ctrl as ISimpleAudioVolume;
                            if (ctrl2 == null || simpleVol == null) continue;

                            uint pid = 0;
                            ctrl2.GetProcessId(out pid);
                            bool isSys = (ctrl2.IsSystemSoundsSession() == 0) || pid == 0;

                            string sessionKey = "";
                            if (isSys)
                            {
                                sessionKey = "__system__";
                            }
                            else
                            {
                                try
                                {
                                    Process proc = Process.GetProcessById((int)pid);
                                    sessionKey = (proc.ProcessName ?? "").ToLowerInvariant();
                                }
                                catch
                                {
                                    string sessId = "";
                                    try { ctrl2.GetSessionIdentifier(out sessId); } catch { }
                                    string parsedExe = ExtractExeFromSessionId(sessId);
                                    if (!string.IsNullOrEmpty(parsedExe))
                                        sessionKey = Path.GetFileNameWithoutExtension(parsedExe).ToLowerInvariant();
                                    else
                                        continue;
                                }
                            }

                            if (string.Equals(sessionKey, targetKey, StringComparison.OrdinalIgnoreCase))
                            {
                                if (hasVol)
                                {
                                    simpleVol.SetMasterVolume(scalarVol, ref ctx);
                                    if (scalarVol > 0.005f && !hasMute)
                                        simpleVol.SetMute(false, ref ctx);
                                }
                                if (hasMute)
                                {
                                    simpleVol.SetMute(targetMute, ref ctx);
                                }
                                updated++;
                            }
                        }
                        catch { }
                        finally
                        {
                            if (ctrl != null) { try { Marshal.ReleaseComObject(ctrl); } catch { } }
                        }
                    }
                }
            }
            catch { }
            finally
            {
                if (enumerator != null) { try { Marshal.ReleaseComObject(enumerator); } catch { } }
                if (mgr != null) { try { Marshal.ReleaseComObject(mgr); } catch { } }
                try { Marshal.ReleaseComObject(dev); } catch { }
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "appKey", targetKey },
                { "updatedSessions", updated }
            };
        }

        // ==================== Scan Apps & Extract Real Icons (incl. Steam .url!) ====================
        private static string NormalizeIconPath(string rawPath)
        {
            if (string.IsNullOrWhiteSpace(rawPath)) return "";
            try
            {
                string s = Environment.ExpandEnvironmentVariables(rawPath.Trim().Trim('"'));
                int commaIdx = s.LastIndexOf(',');
                if (commaIdx >= 0)
                {
                    string tail = s.Substring(commaIdx + 1).Trim();
                    int dummy;
                    if (tail.Length > 0 && int.TryParse(tail, out dummy))
                    {
                        s = s.Substring(0, commaIdx).Trim().Trim('"');
                    }
                }
                return s;
            }
            catch
            {
                return "";
            }
        }

        private static string TryExtractIconBase64(string candidatePath)
        {
            string cleanPath = NormalizeIconPath(candidatePath);
            if (string.IsNullOrEmpty(cleanPath)) return null;
            try
            {
                string ext = Path.GetExtension(cleanPath).ToLowerInvariant();
                // Never extract from .lnk or .url directly (produces Windows shortcut arrow overlay or generic sheet)
                if (ext != ".exe" && ext != ".ico") return null;
                if (!File.Exists(cleanPath)) return null;

                if (ext == ".ico")
                {
                    try
                    {
                        using (Icon hiIco = new Icon(cleanPath, 128, 128))
                        using (Bitmap bmp = hiIco.ToBitmap())
                        using (MemoryStream ms = new MemoryStream())
                        {
                            bmp.Save(ms, ImageFormat.Png);
                            return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
                        }
                    }
                    catch { }
                }

                using (Icon ico = Icon.ExtractAssociatedIcon(cleanPath))
                {
                    if (ico == null) return null;
                    using (Bitmap bmp = ico.ToBitmap())
                    using (MemoryStream ms = new MemoryStream())
                    {
                        bmp.Save(ms, ImageFormat.Png);
                        return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
                    }
                }
            }
            catch { return null; }
        }

        private static string ParseUrlShortcutIcon(string urlFilePath)
        {
            try
            {
                foreach (string line in File.ReadAllLines(urlFilePath))
                {
                    if (line.StartsWith("IconFile=", StringComparison.OrdinalIgnoreCase))
                    {
                        return line.Substring("IconFile=".Length).Trim();
                    }
                }
            }
            catch { }
            return "";
        }

        private static Dictionary<string, object> ScanAppsAndDesktop()
        {
            List<Dictionary<string, object>> apps = new List<Dictionary<string, object>>();
            List<Dictionary<string, object>> desktopItems = new List<Dictionary<string, object>>();
            HashSet<string> seenNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic wsh = shellType != null ? Activator.CreateInstance(shellType) : null;

            string userDesktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            string publicDesktop = Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
            string userPrograms = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            string commonPrograms = Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms);

            foreach (string deskDir in new string[] { userDesktop, publicDesktop })
            {
                if (string.IsNullOrEmpty(deskDir) || !Directory.Exists(deskDir)) continue;
                bool isUserWritable = string.Equals(deskDir, userDesktop, StringComparison.OrdinalIgnoreCase);

                try
                {
                    foreach (string dir in Directory.GetDirectories(deskDir))
                    {
                        string name = Path.GetFileName(dir);
                        if (name.StartsWith(".")) continue;
                        desktopItems.Add(new Dictionary<string, object>
                        {
                            { "name", name },
                            { "path", dir },
                            { "targetPath", dir },
                            { "kind", "folder" },
                            { "category", "folders" },
                            { "writable", isUserWritable }
                        });
                    }

                    foreach (string file in Directory.GetFiles(deskDir))
                    {
                        string ext = Path.GetExtension(file).ToLowerInvariant();
                        string fileName = Path.GetFileName(file);
                        if (fileName.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;

                        string name = Path.GetFileNameWithoutExtension(file);
                        string target = file;
                        string iconLoc = "";
                        string kind = "file";

                        if (ext == ".lnk" && wsh != null)
                        {
                            kind = "shortcut";
                            try
                            {
                                dynamic sc = wsh.CreateShortcut(file);
                                string tp = sc.TargetPath as string;
                                string il = sc.IconLocation as string;
                                if (!string.IsNullOrEmpty(tp)) target = tp;
                                if (!string.IsNullOrEmpty(il)) iconLoc = il;
                            }
                            catch { }
                        }
                        else if (ext == ".url")
                        {
                            kind = "url";
                            iconLoc = ParseUrlShortcutIcon(file);
                        }

                        string cleanIconLoc = NormalizeIconPath(iconLoc);
                        string cleanTarget = NormalizeIconPath(target);
                        string bestIconSource = (!string.IsNullOrEmpty(cleanIconLoc) && File.Exists(cleanIconLoc))
                            ? cleanIconLoc
                            : ((!string.IsNullOrEmpty(cleanTarget) && File.Exists(cleanTarget)) ? cleanTarget : file);

                        string nativeIconUrl = TryExtractIconBase64(bestIconSource);
                        if (nativeIconUrl == null && !string.Equals(bestIconSource, cleanTarget, StringComparison.OrdinalIgnoreCase))
                        {
                            nativeIconUrl = TryExtractIconBase64(cleanTarget);
                        }

                        string category = GuessCategory(name, target, kind);
                        desktopItems.Add(new Dictionary<string, object>
                        {
                            { "name", name },
                            { "path", file },
                            { "targetPath", !string.IsNullOrEmpty(cleanTarget) ? cleanTarget : target },
                            { "iconLocation", cleanIconLoc },
                            { "iconSourcePath", bestIconSource },
                            { "iconDataUrl", nativeIconUrl },
                            { "kind", kind },
                            { "category", category },
                            { "writable", isUserWritable }
                        });

                        if ((kind == "shortcut" || kind == "url" || ext == ".exe") && !seenNames.Contains(name))
                        {
                            seenNames.Add(name);
                            apps.Add(new Dictionary<string, object>
                            {
                                { "name", name },
                                { "launchPath", file },
                                { "targetPath", !string.IsNullOrEmpty(cleanTarget) ? cleanTarget : target },
                                { "iconSourcePath", bestIconSource },
                                { "iconDataUrl", nativeIconUrl },
                                { "category", category },
                                { "fromDesktop", true }
                            });
                        }
                    }
                }
                catch { }
            }

            foreach (string progRoot in new string[] { userPrograms, commonPrograms })
            {
                if (string.IsNullOrEmpty(progRoot) || !Directory.Exists(progRoot)) continue;
                try
                {
                    string[] lnks = Directory.GetFiles(progRoot, "*.lnk", SearchOption.AllDirectories);
                    foreach (string lnk in lnks)
                    {
                        string name = Path.GetFileNameWithoutExtension(lnk);
                        if (IsNoiseShortcut(name) || seenNames.Contains(name)) continue;

                        string target = lnk;
                        string iconLoc = "";
                        if (wsh != null)
                        {
                            try
                            {
                                dynamic sc = wsh.CreateShortcut(lnk);
                                string tp = sc.TargetPath as string;
                                string il = sc.IconLocation as string;
                                if (!string.IsNullOrEmpty(tp)) target = tp;
                                if (!string.IsNullOrEmpty(il)) iconLoc = il;
                            }
                            catch { }
                        }

                        if (target.EndsWith("uninstall.exe", StringComparison.OrdinalIgnoreCase) ||
                            target.IndexOf("unins000", StringComparison.OrdinalIgnoreCase) >= 0)
                            continue;

                        seenNames.Add(name);
                        string cleanIconLoc = NormalizeIconPath(iconLoc);
                        string cleanTarget = NormalizeIconPath(target);
                        string bestIconSource = (!string.IsNullOrEmpty(cleanIconLoc) && File.Exists(cleanIconLoc))
                            ? cleanIconLoc
                            : ((!string.IsNullOrEmpty(cleanTarget) && File.Exists(cleanTarget)) ? cleanTarget : lnk);
                        string iconUrl = apps.Count < 85 ? TryExtractIconBase64(bestIconSource) : null;
                        apps.Add(new Dictionary<string, object>
                        {
                            { "name", name },
                            { "launchPath", lnk },
                            { "targetPath", !string.IsNullOrEmpty(cleanTarget) ? cleanTarget : target },
                            { "iconSourcePath", bestIconSource },
                            { "iconDataUrl", iconUrl },
                            { "category", GuessCategory(name, target, "shortcut") },
                            { "fromDesktop", false }
                        });

                        if (apps.Count >= 180) break;
                    }
                }
                catch { }
            }

            return new Dictionary<string, object> { { "apps", apps }, { "desktopItems", desktopItems } };
        }

        private static bool IsNoiseShortcut(string name)
        {
            string lower = name.ToLowerInvariant();
            return lower.Contains("uninstall") || lower.Contains("readme") || lower.Contains("help") ||
                   lower.Contains("website") || lower.Contains("manual") || lower.Contains("release notes");
        }

        private static string GuessCategory(string name, string target, string kind)
        {
            if (kind == "folder") return "folders";
            if (kind == "url") return "gaming";
            string s = (name + " " + target).ToLowerInvariant();
            if (s.Contains("steam") || s.Contains("game") || s.Contains("epic") || s.Contains("riot") ||
                s.Contains("saber") || s.Contains("sorcery") || s.Contains("roulette") || s.Contains("play") || s.Contains("discord"))
                return "gaming";
            if (s.Contains("code") || s.Contains("studio") || s.Contains("git") || s.Contains("term") ||
                s.Contains("blender") || s.Contains("fusion") || s.Contains("antigravity") || s.Contains("3d"))
                return "creative";
            if (kind == "file") return "files";
            return "apps";
        }

        // ==================== Custom Icon Pack Applier & Backup/Restore ====================
        private static byte[] WrapPngInIco(byte[] pngBytes)
        {
            using (MemoryStream ms = new MemoryStream())
            using (BinaryWriter bw = new BinaryWriter(ms))
            {
                bw.Write((ushort)0);
                bw.Write((ushort)1);
                bw.Write((ushort)1);
                bw.Write((byte)0);
                bw.Write((byte)0);
                bw.Write((byte)0);
                bw.Write((byte)0);
                bw.Write((ushort)1);
                bw.Write((ushort)32);
                bw.Write((uint)pngBytes.Length);
                bw.Write((uint)22);
                bw.Write(pngBytes);
                bw.Flush();
                return ms.ToArray();
            }
        }

        private static Dictionary<string, object> ApplyIconPack(Dictionary<string, object> req)
        {
            string storageDir = GetString(req, "storageDir", "");
            if (string.IsNullOrEmpty(storageDir)) throw new Exception("Missing storageDir");

            Directory.CreateDirectory(storageDir);
            string backupFile = Path.Combine(storageDir, "icon-backup.json");
            Dictionary<string, Dictionary<string, string>> backup = LoadBackup(backupFile);

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic wsh = shellType != null ? Activator.CreateInstance(shellType) : null;

            int updatedCount = 0;
            System.Collections.ArrayList itemsList = (req.ContainsKey("items") ? req["items"] : null) as System.Collections.ArrayList;

            if (itemsList != null)
            {
                foreach (object entryObj in itemsList)
                {
                    Dictionary<string, object> entry = entryObj as Dictionary<string, object>;
                    if (entry == null) continue;

                    string itemPath = GetString(entry, "path", "");
                    string pngBase64 = GetString(entry, "pngBase64", "");
                    string iconId = GetString(entry, "iconId", Guid.NewGuid().ToString("N"));
                    if (string.IsNullOrEmpty(itemPath) || string.IsNullOrEmpty(pngBase64)) continue;

                    int commaIdx = pngBase64.IndexOf(',');
                    if (commaIdx >= 0) pngBase64 = pngBase64.Substring(commaIdx + 1);

                    byte[] icoBytes = WrapPngInIco(Convert.FromBase64String(pngBase64));
                    string icoPath = Path.Combine(storageDir, iconId + ".ico");
                    File.WriteAllBytes(icoPath, icoBytes);

                    if (Directory.Exists(itemPath))
                    {
                        string iniPath = Path.Combine(itemPath, "desktop.ini");
                        if (!backup.ContainsKey(itemPath))
                        {
                            string origIni = File.Exists(iniPath) ? File.ReadAllText(iniPath) : "__NONE__";
                            backup[itemPath] = new Dictionary<string, string> { { "type", "folder" }, { "originalIni", origIni } };
                        }
                        if (File.Exists(iniPath)) File.SetAttributes(iniPath, FileAttributes.Normal);
                        File.WriteAllText(iniPath, "[.ShellClassInfo]\r\nIconResource=" + icoPath + ",0\r\n", Encoding.Unicode);
                        File.SetAttributes(iniPath, FileAttributes.Hidden | FileAttributes.System);
                        File.SetAttributes(itemPath, File.GetAttributes(itemPath) | FileAttributes.ReadOnly);
                        updatedCount++;
                    }
                    else if (File.Exists(itemPath) && itemPath.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase) && wsh != null)
                    {
                        try
                        {
                            dynamic sc = wsh.CreateShortcut(itemPath);
                            if (!backup.ContainsKey(itemPath))
                            {
                                backup[itemPath] = new Dictionary<string, string> { { "type", "lnk" }, { "originalIcon", (sc.IconLocation as string) ?? "" } };
                            }
                            sc.IconLocation = icoPath + ",0";
                            sc.Save();
                            updatedCount++;
                        }
                        catch { }
                    }
                }
            }

            SaveBackup(backupFile, backup);
            SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
            return new Dictionary<string, object> { { "updatedCount", updatedCount } };
        }

        private static Dictionary<string, object> RestoreOriginalIcons(Dictionary<string, object> req)
        {
            string storageDir = GetString(req, "storageDir", "");
            string backupFile = Path.Combine(storageDir, "icon-backup.json");
            Dictionary<string, Dictionary<string, string>> backup = LoadBackup(backupFile);

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic wsh = shellType != null ? Activator.CreateInstance(shellType) : null;

            int restored = 0;
            foreach (KeyValuePair<string, Dictionary<string, string>> kv in backup)
            {
                string itemPath = kv.Key;
                Dictionary<string, string> info = kv.Value;
                string type = info.ContainsKey("type") ? info["type"] : "";
                try
                {
                    if (type == "lnk" && File.Exists(itemPath) && wsh != null)
                    {
                        dynamic sc = wsh.CreateShortcut(itemPath);
                        string orig = info.ContainsKey("originalIcon") ? info["originalIcon"] : ",0";
                        sc.IconLocation = string.IsNullOrEmpty(orig) ? ",0" : orig;
                        sc.Save();
                        restored++;
                    }
                    else if (type == "folder" && Directory.Exists(itemPath))
                    {
                        string iniPath = Path.Combine(itemPath, "desktop.ini");
                        string origIni = info.ContainsKey("originalIni") ? info["originalIni"] : "__NONE__";
                        if (File.Exists(iniPath))
                        {
                            File.SetAttributes(iniPath, FileAttributes.Normal);
                            File.Delete(iniPath);
                        }
                        if (origIni != "__NONE__")
                        {
                            File.WriteAllText(iniPath, origIni, Encoding.Unicode);
                            File.SetAttributes(iniPath, FileAttributes.Hidden | FileAttributes.System);
                        }
                        else
                        {
                            File.SetAttributes(itemPath, File.GetAttributes(itemPath) & ~FileAttributes.ReadOnly);
                        }
                        restored++;
                    }
                }
                catch { }
            }

            if (File.Exists(backupFile)) { try { File.Delete(backupFile); } catch { } }
            SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
            return new Dictionary<string, object> { { "restoredCount", restored } };
        }

        private static Dictionary<string, Dictionary<string, string>> LoadBackup(string path)
        {
            if (File.Exists(path))
            {
                try
                {
                    var d = Json.Deserialize<Dictionary<string, Dictionary<string, string>>>(File.ReadAllText(path, Encoding.UTF8));
                    if (d != null) return d;
                }
                catch { }
            }
            return new Dictionary<string, Dictionary<string, string>>();
        }

        private static void SaveBackup(string path, Dictionary<string, Dictionary<string, string>> data)
        {
            File.WriteAllText(path, Json.Serialize(data), Encoding.UTF8);
        }

        // ==================== System Actions ====================
        private static Dictionary<string, object> PerformSystemAction(Dictionary<string, object> req)
        {
            string action = GetString(req, "action", "");
            switch (action)
            {
                case "media_play_pause": TapMediaKey(0xB3); break;
                case "media_next": TapMediaKey(0xB0); break;
                case "media_prev": TapMediaKey(0xB1); break;
                case "vol_up":
                    return SetMasterVolumeCmd(new Dictionary<string, object> { { "delta", 6 } });
                case "vol_down":
                    return SetMasterVolumeCmd(new Dictionary<string, object> { { "delta", -6 } });
                case "vol_mute":
                    return SetMasterVolumeCmd(new Dictionary<string, object> { { "toggleMute", true } });
                case "lock_pc": LockWorkStation(); break;
                case "screen_snip":
                    try
                    {
                        Process.Start(new ProcessStartInfo("explorer.exe", "ms-screenclip:") { UseShellExecute = true });
                    }
                    catch
                    {
                        try { Process.Start(new ProcessStartInfo("SnippingTool.exe") { UseShellExecute = true }); } catch { }
                    }
                    break;
                case "open_uri":
                    string targetUri = GetString(req, "uri", "");
                    if (!string.IsNullOrWhiteSpace(targetUri))
                    {
                        try
                        {
                            Process.Start(new ProcessStartInfo("explorer.exe", targetUri) { UseShellExecute = true });
                        }
                        catch { }
                    }
                    break;
                case "empty_recycle_bin": SHEmptyRecycleBin(IntPtr.Zero, null, 0x00000003); break;
                case "set_wallpaper":
                    string wpPath = GetString(req, "path", "");
                    if (!string.IsNullOrEmpty(wpPath) && File.Exists(wpPath))
                        SystemParametersInfo(SPI_SETDESKWALLPAPER, 0, wpPath, SPIF_UPDATEINIFILE | SPIF_SENDWININICHANGE);
                    break;
                case "set_windows_dark_mode":
                    int lightVal = GetBool(req, "dark", true) ? 0 : 1;
                    using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", true))
                    {
                        if (key != null)
                        {
                            key.SetValue("AppsUseLightTheme", lightVal, RegistryValueKind.DWord);
                            key.SetValue("SystemUsesLightTheme", lightVal, RegistryValueKind.DWord);
                        }
                    }
                    BroadcastSettingChange("ImmersiveColorSet");
                    break;
                case "toggle_desktop_icons":
                    bool nextVis = !GetDesktopIconsVisible();
                    SetDesktopIconsVisible(nextVis);
                    return new Dictionary<string, object> { { "action", action }, { "desktopIconsVisible", nextVis } };
            }
            return new Dictionary<string, object> { { "action", action }, { "ok", true } };
        }

        private static void TapMediaKey(byte vk)
        {
            keybd_event(vk, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, 0x0002, UIntPtr.Zero);
        }

        private static void BroadcastSettingChange(string area)
        {
            UIntPtr result;
            SendMessageTimeout(new IntPtr(0xffff), WM_SETTINGCHANGE, UIntPtr.Zero, area, SMTO_ABORTIFHUNG, 500, out result);
        }

        private static string GetString(Dictionary<string, object> d, string k, string fb)
        {
            return (d != null && d.ContainsKey(k) && d[k] != null) ? d[k].ToString() : fb;
        }
        private static bool GetBool(Dictionary<string, object> d, string k, bool fb)
        {
            bool b;
            return (d != null && d.ContainsKey(k) && d[k] != null && bool.TryParse(d[k].ToString(), out b)) ? b : fb;
        }
        private static int GetInt(Dictionary<string, object> d, string k, int fb)
        {
            int v;
            return (d != null && d.ContainsKey(k) && d[k] != null && int.TryParse(d[k].ToString(), out v)) ? v : fb;
        }

        private static void SendResponse(string id, bool ok, object data, string error)
        {
            WriteJsonLine(new Dictionary<string, object> { { "type", "res" }, { "id", id }, { "ok", ok }, { "data", data }, { "error", error } });
        }
        private static void SendEvent(string evt, object data)
        {
            WriteJsonLine(new Dictionary<string, object> { { "type", "event" }, { "event", evt }, { "data", data } });
        }
        private static void SendError(string code, string message)
        {
            WriteJsonLine(new Dictionary<string, object> { { "type", "error" }, { "code", code }, { "message", message } });
        }
        private static void WriteJsonLine(object obj)
        {
            string s = Json.Serialize(obj);
            lock (WriteLock) { Console.WriteLine(s); Console.Out.Flush(); }
        }
    }
}
