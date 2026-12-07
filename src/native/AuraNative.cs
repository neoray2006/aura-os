using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Net.NetworkInformation;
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

        [DllImport("ntdll.dll", SetLastError = true)]
        private static extern int NtQueryTimerResolution(out uint MinimumResolution, out uint MaximumResolution, out uint CurrentResolution);

        [DllImport("ntdll.dll", SetLastError = true)]
        private static extern int NtSetTimerResolution(uint DesiredResolution, bool SetResolution, out uint CurrentResolution);

        [DllImport("psapi.dll", SetLastError = true)]
        private static extern bool EmptyWorkingSet(IntPtr hProcess);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool SetProcessInformation(IntPtr hProcess, int ProcessInformationClass, ref PROCESS_POWER_THROTTLING_STATE ProcessInformation, int ProcessInformationSize);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, int[] pvParam, uint fWinIni);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern bool EnumDisplaySettingsW(string lpszDeviceName, int iModeNum, ref DEVMODEW lpDevMode);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int ChangeDisplaySettingsW(ref DEVMODEW lpDevMode, uint dwFlags);

        [DllImport("powrprof.dll")]
        private static extern uint PowerGetActiveScheme(IntPtr UserRootPowerKey, out IntPtr ActivePolicyGuid);

        [DllImport("powrprof.dll")]
        private static extern uint PowerSetActiveScheme(IntPtr UserRootPowerKey, ref Guid SchemeGuid);

        [DllImport("powrprof.dll")]
        private static extern uint PowerEnumerate(IntPtr RootPowerKey, IntPtr SchemeGuid, IntPtr SubGroupOfPowerSettingsGuid, uint AccessFlags, uint Index, IntPtr Buffer, ref uint BufferSize);

        [DllImport("powrprof.dll", CharSet = CharSet.Unicode)]
        private static extern uint PowerReadFriendlyName(IntPtr RootPowerKey, ref Guid SchemeGuid, IntPtr SubGroupOfPowerSettingsGuid, IntPtr PowerSettingGuid, IntPtr Buffer, ref uint BufferSize);

        [DllImport("kernel32.dll")]
        private static extern IntPtr LocalFree(IntPtr hMem);

        [StructLayout(LayoutKind.Sequential)]
        private struct PROCESS_POWER_THROTTLING_STATE
        {
            public uint Version;
            public uint ControlMask;
            public uint StateMask;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct DEVMODEW
        {
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
            public string dmDeviceName;
            public ushort dmSpecVersion;
            public ushort dmDriverVersion;
            public ushort dmSize;
            public ushort dmDriverExtra;
            public uint dmFields;
            public int dmPositionX;
            public int dmPositionY;
            public uint dmDisplayOrientation;
            public uint dmDisplayFixedOutput;
            public short dmColor;
            public short dmDuplex;
            public short dmYResolution;
            public short dmTTOption;
            public short dmCollate;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
            public string dmFormName;
            public ushort dmLogPixels;
            public uint dmBitsPerPel;
            public uint dmPelsWidth;
            public uint dmPelsHeight;
            public uint dmDisplayFlags;
            public uint dmDisplayFrequency;
            public uint dmICMMethod;
            public uint dmICMIntent;
            public uint dmMediaType;
            public uint dmDitherType;
            public uint dmReserved1;
            public uint dmReserved2;
            public uint dmPanningWidth;
            public uint dmPanningHeight;
        }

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
        private static volatile bool _ultraTimerLocked = false;
        private static uint _lockedTimerRes100ns = 5000;
        private static Dictionary<int, ProcessPriorityClass> _throttledOriginals = new Dictionary<int, ProcessPriorityClass>();
        private static volatile bool _bgEcoActive = false;
        private static DateTime _lastRamPurgeUtc = DateTime.MinValue;
        private static long _lastFreedRamMb = 0;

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
            if (_ultraTimerLocked)
            {
                try
                {
                    uint cur;
                    NtSetTimerResolution(_lockedTimerRes100ns, false, out cur);
                    _ultraTimerLocked = false;
                }
                catch { }
            }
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
                    case "scan_performance":
                        result = ScanSystemPerformance(req);
                        break;
                    case "optimize_action":
                        result = PerformOptimizeAction(req);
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

        // ==================== Aura Core // Deep System Performance Scanner & Optimizer ====================
        private static readonly HashSet<string> CriticalSystemProcesses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "system", "idle", "registry", "memory compression", "smss", "csrss", "wininit", "services",
            "lsass", "lsm", "winlogon", "dwm", "fontdrvhost", "svchost", "sihost", "taskhostw",
            "explorer", "audiodg", "ctfmon", "conhost", "dllhost", "spoolsv", "searchindexer",
            "searchhost", "shellexperiencehost", "startmenuexperiencehost", "textinputhost",
            "applicationframehost", "runtimebroker", "securityhealthservice", "securityhealthsystray",
            "msmpeng", "nissrv", "wmiprvse", "dashost", "wlanext", "vmmem", "vmmemwsl", "wslservice",
            "widgetservice", "widgets", "systemsettings", "lockapp", "smartscreen"
        };

        private static readonly HashSet<string> ProtectedFromCloseProcesses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "electron", "auranative", "antigravity", "code", "powershell", "pwsh", "cmd",
            "windowsterminal", "node", "git", "devenv", "rider64", "obs64"
        };

        private static Dictionary<string, object> ReadHardwareAndDisplayProfile()
        {
            string cpuName = "x64 Processor";
            int cpuMhz = 0;
            try
            {
                using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0"))
                {
                    if (k != null)
                    {
                        object pn = k.GetValue("ProcessorNameString");
                        if (pn != null) cpuName = pn.ToString().Trim();
                        object mhz = k.GetValue("~MHz");
                        if (mhz != null) int.TryParse(mhz.ToString(), out cpuMhz);
                    }
                }
            }
            catch { }

            string gpuName = "DirectX 12 GPU";
            string gpuDriver = "";
            double gpuVramGb = 0;
            try
            {
                using (RegistryKey cls = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"))
                {
                    if (cls != null)
                    {
                        double bestScore = -1;
                        foreach (string sub in cls.GetSubKeyNames())
                        {
                            if (!sub.StartsWith("0")) continue;
                            try
                            {
                                using (RegistryKey gk = cls.OpenSubKey(sub))
                                {
                                    if (gk == null) continue;
                                    string desc = (gk.GetValue("DriverDesc") ?? "").ToString().Trim();
                                    if (string.IsNullOrEmpty(desc)) continue;
                                    string drv = (gk.GetValue("DriverVersion") ?? "").ToString().Trim();
                                    ulong vramBytes = 0;
                                    object qw = gk.GetValue("HardwareInformation.qwMemorySize");
                                    if (qw is long) vramBytes = (ulong)(long)qw;
                                    else if (qw is byte[] && ((byte[])qw).Length >= 8) vramBytes = BitConverter.ToUInt64((byte[])qw, 0);
                                    else
                                    {
                                        object dw = gk.GetValue("HardwareInformation.MemorySize");
                                        if (dw is int && (int)dw > 0) vramBytes = (ulong)(int)dw;
                                        else if (dw is byte[] && ((byte[])dw).Length >= 4) vramBytes = BitConverter.ToUInt32((byte[])dw, 0);
                                    }
                                    double vramGb = Math.Round(vramBytes / (1024.0 * 1024.0 * 1024.0), 1);
                                    bool isVirtual = desc.IndexOf("Virtual", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                                     desc.IndexOf("Meta", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                                     desc.IndexOf("Basic", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                                     desc.IndexOf("Remote", StringComparison.OrdinalIgnoreCase) >= 0;
                                    double score = (isVirtual ? 0 : 1000) + vramGb * 10;
                                    if (desc.IndexOf("NVIDIA", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        desc.IndexOf("Radeon", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        desc.IndexOf("Arc", StringComparison.OrdinalIgnoreCase) >= 0)
                                    {
                                        score += 500;
                                    }
                                    if (score > bestScore)
                                    {
                                        bestScore = score;
                                        gpuName = desc;
                                        gpuDriver = drv;
                                        gpuVramGb = vramGb;
                                    }
                                }
                            }
                            catch { }
                        }
                    }
                }
            }
            catch { }

            string osBuild = Environment.OSVersion.Version.Build.ToString();
            string osDisplayVer = "24H2";
            try
            {
                using (RegistryKey ok = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion"))
                {
                    if (ok != null)
                    {
                        string dv = (ok.GetValue("DisplayVersion") ?? "").ToString();
                        string cb = (ok.GetValue("CurrentBuildNumber") ?? "").ToString();
                        if (!string.IsNullOrEmpty(dv)) osDisplayVer = dv;
                        if (!string.IsNullOrEmpty(cb)) osBuild = cb;
                    }
                }
            }
            catch { }

            int curW = Screen.PrimaryScreen.Bounds.Width;
            int curH = Screen.PrimaryScreen.Bounds.Height;
            int curHz = 60;
            int maxHz = 60;
            try
            {
                DEVMODEW dm = new DEVMODEW();
                dm.dmSize = (ushort)Marshal.SizeOf(typeof(DEVMODEW));
                if (EnumDisplaySettingsW(null, -1, ref dm) && dm.dmPelsWidth > 0)
                {
                    curW = (int)dm.dmPelsWidth;
                    curH = (int)dm.dmPelsHeight;
                    curHz = (int)dm.dmDisplayFrequency;
                    maxHz = curHz;
                    int idx = 0;
                    DEVMODEW mode = new DEVMODEW();
                    mode.dmSize = (ushort)Marshal.SizeOf(typeof(DEVMODEW));
                    while (idx < 2500 && EnumDisplaySettingsW(null, idx, ref mode))
                    {
                        if ((int)mode.dmPelsWidth == curW && (int)mode.dmPelsHeight == curH && mode.dmBitsPerPel >= 32)
                        {
                            if ((int)mode.dmDisplayFrequency > maxHz) maxHz = (int)mode.dmDisplayFrequency;
                        }
                        idx++;
                    }
                }
            }
            catch { }

            MEMORYSTATUSEX mem = new MEMORYSTATUSEX();
            GlobalMemoryStatusEx(mem);
            double totalRamGb = Math.Round(mem.ullTotalPhys / (1024.0 * 1024.0 * 1024.0), 1);
            double availRamGb = Math.Round(mem.ullAvailPhys / (1024.0 * 1024.0 * 1024.0), 1);
            double usedRamGb = Math.Round(totalRamGb - availRamGb, 1);
            int ramPercent = (int)mem.dwMemoryLoad;

            double diskTotalGb = 0, diskFreeGb = 0;
            int diskPercent = 0;
            string driveRoot = "C:\\";
            try
            {
                driveRoot = Path.GetPathRoot(Environment.SystemDirectory);
                DriveInfo di = new DriveInfo(driveRoot);
                if (di.IsReady)
                {
                    diskTotalGb = Math.Round(di.TotalSize / (1024.0 * 1024.0 * 1024.0), 1);
                    diskFreeGb = Math.Round(di.AvailableFreeSpace / (1024.0 * 1024.0 * 1024.0), 1);
                    if (diskTotalGb > 0) diskPercent = (int)Math.Round(((diskTotalGb - diskFreeGb) / diskTotalGb) * 100.0);
                }
            }
            catch { }

            return new Dictionary<string, object>
            {
                { "cpuName", cpuName },
                { "cpuThreads", Environment.ProcessorCount },
                { "cpuBaseMhz", cpuMhz },
                { "gpuName", gpuName },
                { "gpuVramGb", gpuVramGb },
                { "gpuDriver", gpuDriver },
                { "osLabel", "Windows 11 " + osDisplayVer + " (Build " + osBuild + ")" },
                { "displayRes", curW + "×" + curH },
                { "currentHz", curHz },
                { "maxSupportedHz", maxHz },
                { "ramTotalGb", totalRamGb },
                { "ramUsedGb", usedRamGb },
                { "ramAvailGb", availRamGb },
                { "ramPercent", ramPercent },
                { "diskTotalGb", diskTotalGb },
                { "diskFreeGb", diskFreeGb },
                { "diskPercent", diskPercent },
                { "driveRoot", driveRoot }
            };
        }

        private static Dictionary<string, object> ReadKernelTimerProfile()
        {
            uint minRes = 156250, maxRes = 5000, curRes = 10000;
            try
            {
                NtQueryTimerResolution(out minRes, out maxRes, out curRes);
            }
            catch { }
            double curMs = Math.Round(curRes / 10000.0, 3);
            double bestMs = Math.Round(maxRes / 10000.0, 3);
            double defMs = Math.Round(minRes / 10000.0, 3);
            if (bestMs <= 0 || bestMs > 2.0) bestMs = 0.5;
            return new Dictionary<string, object>
            {
                { "currentMs", curMs },
                { "bestSupportedMs", bestMs },
                { "defaultMs", defMs },
                { "isUltraOptimal", curMs <= bestMs + 0.05 },
                { "lockedByAura", _ultraTimerLocked }
            };
        }

        private static string ClassifyPowerTier(string guidStr, string friendlyName)
        {
            string g = (guidStr ?? "").ToLowerInvariant();
            string n = (friendlyName ?? "").ToLowerInvariant();
            if (g.StartsWith("e9a42b02") || n.Contains("ultimate") || n.Contains("קצה") || n.Contains("exitlag") || n.Contains("turbo"))
                return "ultimate";
            if (g.StartsWith("8c5e7fda") || n.Contains("high") || n.Contains("גבוה"))
                return "high";
            if (g.StartsWith("a1841308") || n.Contains("saver") || n.Contains("חיסכון"))
                return "saver";
            return "balanced";
        }

        private static string ReadPowerFriendlyName(Guid schemeGuid)
        {
            uint size = 0;
            PowerReadFriendlyName(IntPtr.Zero, ref schemeGuid, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, ref size);
            if (size == 0 || size > 4096) return schemeGuid.ToString();
            IntPtr buf = Marshal.AllocHGlobal((int)size);
            try
            {
                if (PowerReadFriendlyName(IntPtr.Zero, ref schemeGuid, IntPtr.Zero, IntPtr.Zero, buf, ref size) == 0)
                {
                    return (Marshal.PtrToStringUni(buf) ?? "").Trim();
                }
            }
            finally
            {
                Marshal.FreeHGlobal(buf);
            }
            return schemeGuid.ToString();
        }

        private static Dictionary<string, object> ReadPowerProfile()
        {
            Guid activeGuid = Guid.Empty;
            IntPtr activePtr = IntPtr.Zero;
            try
            {
                if (PowerGetActiveScheme(IntPtr.Zero, out activePtr) == 0 && activePtr != IntPtr.Zero)
                {
                    activeGuid = (Guid)Marshal.PtrToStructure(activePtr, typeof(Guid));
                }
            }
            catch { }
            finally
            {
                if (activePtr != IntPtr.Zero) LocalFree(activePtr);
            }

            List<Dictionary<string, object>> schemes = new List<Dictionary<string, object>>();
            string activeName = "Balanced";
            string activeTier = "balanced";
            string ultimateGuid = "";
            string highGuid = "";

            uint idx = 0;
            while (idx < 32)
            {
                uint bufSize = (uint)Marshal.SizeOf(typeof(Guid));
                IntPtr guidBuf = Marshal.AllocHGlobal((int)bufSize);
                try
                {
                    uint res = PowerEnumerate(IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 16, idx, guidBuf, ref bufSize);
                    if (res != 0) break;
                    Guid g = (Guid)Marshal.PtrToStructure(guidBuf, typeof(Guid));
                    string gStr = g.ToString();
                    string name = ReadPowerFriendlyName(g);
                    string tier = ClassifyPowerTier(gStr, name);
                    bool isAct = g == activeGuid;
                    if (tier == "ultimate" && string.IsNullOrEmpty(ultimateGuid)) ultimateGuid = gStr;
                    if (tier == "high" && string.IsNullOrEmpty(highGuid)) highGuid = gStr;
                    if (isAct)
                    {
                        activeName = name;
                        activeTier = tier;
                    }
                    schemes.Add(new Dictionary<string, object>
                    {
                        { "guid", gStr },
                        { "name", name },
                        { "tier", tier },
                        { "isActive", isAct }
                    });
                }
                catch { break; }
                finally
                {
                    Marshal.FreeHGlobal(guidBuf);
                }
                idx++;
            }

            return new Dictionary<string, object>
            {
                { "activeGuid", activeGuid == Guid.Empty ? "" : activeGuid.ToString() },
                { "activeName", activeName },
                { "activeTier", activeTier },
                { "ultimateGuid", ultimateGuid },
                { "highGuid", highGuid },
                { "isOptimal", activeTier == "ultimate" },
                { "schemes", schemes }
            };
        }

        private static void MeasureDirectorySafe(string rootPath, DateTime? olderThanUtc, int maxDepth, out long totalBytes, out int fileCount)
        {
            totalBytes = 0;
            fileCount = 0;
            if (string.IsNullOrEmpty(rootPath) || !Directory.Exists(rootPath)) return;
            Stack<KeyValuePair<string, int>> stack = new Stack<KeyValuePair<string, int>>();
            stack.Push(new KeyValuePair<string, int>(rootPath, 0));

            while (stack.Count > 0 && fileCount < 25000)
            {
                KeyValuePair<string, int> cur = stack.Pop();
                try
                {
                    string[] files = Directory.GetFiles(cur.Key);
                    for (int i = 0; i < files.Length; i++)
                    {
                        try
                        {
                            FileInfo fi = new FileInfo(files[i]);
                            if (olderThanUtc.HasValue && fi.LastWriteTimeUtc > olderThanUtc.Value) continue;
                            totalBytes += fi.Length;
                            fileCount++;
                        }
                        catch { }
                    }
                    if (cur.Value < maxDepth)
                    {
                        string[] dirs = Directory.GetDirectories(cur.Key);
                        for (int i = 0; i < dirs.Length; i++)
                            stack.Push(new KeyValuePair<string, int>(dirs[i], cur.Value + 1));
                    }
                }
                catch { }
            }
        }

        private static Dictionary<string, object> ScanStorageJunk()
        {
            DateTime cutoff = DateTime.UtcNow.AddMinutes(-15);
            string tempDir = Path.GetTempPath();
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string crashDir = Path.Combine(localApp, "CrashDumps");
            string werDir = Path.Combine(localApp, @"Microsoft\Windows\WER");
            string d3dDir = Path.Combine(localApp, "D3DSCache");

            long tempBytes, crashBytes, werBytes, shaderBytes;
            int tempCnt, crashCnt, werCnt, shaderCnt;
            MeasureDirectorySafe(tempDir, cutoff, 4, out tempBytes, out tempCnt);
            MeasureDirectorySafe(crashDir, null, 2, out crashBytes, out crashCnt);
            MeasureDirectorySafe(werDir, null, 3, out werBytes, out werCnt);
            MeasureDirectorySafe(d3dDir, null, 2, out shaderBytes, out shaderCnt);

            double tempMb = Math.Round(tempBytes / (1024.0 * 1024.0), 1);
            double dumpsMb = Math.Round((crashBytes + werBytes) / (1024.0 * 1024.0), 1);
            double shaderMb = Math.Round(shaderBytes / (1024.0 * 1024.0), 1);
            double totalReclaimMb = Math.Round(tempMb + dumpsMb, 1);

            return new Dictionary<string, object>
            {
                { "tempMb", tempMb },
                { "tempFiles", tempCnt },
                { "crashDumpsMb", dumpsMb },
                { "crashDumpsFiles", crashCnt + werCnt },
                { "shaderCacheMb", shaderMb },
                { "totalReclaimableMb", totalReclaimMb },
                { "totalFiles", tempCnt + crashCnt + werCnt }
            };
        }

        private static Dictionary<string, object> ScanBackgroundProcesses(int electronPid)
        {
            HashSet<uint> visibleWindowPids = new HashSet<uint>();
            IntPtr fgHwnd = GetForegroundWindow();
            uint fgPid = 0;
            if (fgHwnd != IntPtr.Zero) GetWindowThreadProcessId(fgHwnd, out fgPid);

            EnumWindows(delegate (IntPtr hWnd, IntPtr lParam)
            {
                if (!IsWindowVisible(hWnd)) return true;
                if (GetWindowTextLength(hWnd) <= 0) return true;
                int cloaked = 0;
                DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, sizeof(int));
                if (cloaked != 0) return true;
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                if (pid != 0) visibleWindowPids.Add(pid);
                return true;
            }, IntPtr.Zero);

            Dictionary<string, Dictionary<string, object>> groups = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
            long silentBgBytes = 0;

            Process[] allProcs = Process.GetProcesses();
            for (int i = 0; i < allProcs.Length; i++)
            {
                Process p = allProcs[i];
                try
                {
                    int pid = p.Id;
                    if (pid <= 4 || pid == _selfPid || pid == electronPid) continue;
                    string pName = p.ProcessName;
                    if (string.IsNullOrEmpty(pName) || CriticalSystemProcesses.Contains(pName)) continue;

                    long ws = p.WorkingSet64;
                    bool hasWin = visibleWindowPids.Contains((uint)pid);
                    bool isFg = (uint)pid == fgPid;
                    bool isEco = false;
                    try
                    {
                        ProcessPriorityClass pc = p.PriorityClass;
                        isEco = (pc == ProcessPriorityClass.Idle || pc == ProcessPriorityClass.BelowNormal);
                    }
                    catch { }

                    Dictionary<string, object> g;
                    if (!groups.TryGetValue(pName, out g))
                    {
                        string exe = "";
                        try { exe = p.MainModule.FileName; } catch { }
                        g = new Dictionary<string, object>
                        {
                            { "processName", pName },
                            { "displayName", PrettifyProcessName(pName, "") },
                            { "bytes", ws },
                            { "count", 1 },
                            { "hasWindow", hasWin },
                            { "isForeground", isFg },
                            { "isEcoMode", isEco },
                            { "canClose", !ProtectedFromCloseProcesses.Contains(pName) },
                            { "exePath", exe }
                        };
                        groups[pName] = g;
                    }
                    else
                    {
                        g["bytes"] = (long)g["bytes"] + ws;
                        g["count"] = (int)g["count"] + 1;
                        if (hasWin) g["hasWindow"] = true;
                        if (isFg) g["isForeground"] = true;
                        if (isEco) g["isEcoMode"] = true;
                        if (string.IsNullOrEmpty((string)g["exePath"]))
                        {
                            try { g["exePath"] = p.MainModule.FileName; } catch { }
                        }
                    }
                }
                catch { }
                finally
                {
                    try { p.Dispose(); } catch { }
                }
            }

            List<Dictionary<string, object>> sorted = new List<Dictionary<string, object>>(groups.Values);
            sorted.Sort((a, b) => ((long)b["bytes"]).CompareTo((long)a["bytes"]));

            List<Dictionary<string, object>> topList = new List<Dictionary<string, object>>();
            int heavySilentCount = 0;
            for (int i = 0; i < sorted.Count; i++)
            {
                Dictionary<string, object> item = sorted[i];
                long b = (long)item["bytes"];
                double mb = Math.Round(b / (1024.0 * 1024.0), 1);
                bool hasW = (bool)item["hasWindow"];
                bool isEco = (bool)item["isEcoMode"];
                if (!hasW)
                {
                    silentBgBytes += b;
                    if (mb >= 45 && !isEco) heavySilentCount++;
                }
                if (topList.Count < 18 && mb >= 15)
                {
                    item.Remove("bytes");
                    item["ramMb"] = mb;
                    topList.Add(item);
                }
            }

            return new Dictionary<string, object>
            {
                { "items", topList },
                { "totalGroups", sorted.Count },
                { "silentBackgroundRamMb", Math.Round(silentBgBytes / (1024.0 * 1024.0), 0) },
                { "unthrottledHeavyBgCount", heavySilentCount },
                { "ecoActive", _bgEcoActive }
            };
        }

        private static void ClassifyStartupApp(string name, string cmd, out string impact, out string category)
        {
            string s = ((name ?? "") + " " + (cmd ?? "")).ToLowerInvariant();
            if (s.Contains("steam") || s.Contains("epicgames") || s.Contains("riot") || s.Contains("battle.net") || s.Contains("galaxy") || s.Contains("gog") || s.Contains("ubisoft") || s.Contains("ea desktop"))
            {
                impact = "high";
                category = "לאנצ'ר משחקים";
                return;
            }
            if (s.Contains("docker") || s.Contains("salad") || s.Contains("overwolf") || s.Contains("teams") || s.Contains("dex") || s.Contains("cyberghost") || s.Contains("vpn") || s.Contains("adobe"))
            {
                impact = "high";
                category = "שירות רקע כבד";
                return;
            }
            if (s.Contains("onedrive") || s.Contains("pcloud") || s.Contains("dropbox") || s.Contains("googledrive"))
            {
                impact = "medium";
                category = "סנכרון ענן";
                return;
            }
            if (s.Contains("discord") || s.Contains("signal") || s.Contains("telegram") || s.Contains("whatsapp") || s.Contains("spotify") || s.Contains("msedge") || s.Contains("chrome") || s.Contains("brave"))
            {
                impact = "medium";
                category = "תקשורת ודפדפן";
                return;
            }
            if (s.Contains("lghub") || s.Contains("razer") || s.Contains("corsair") || s.Contains("amd") || s.Contains("nvidia") || s.Contains("realtek") || s.Contains("securityhealth"))
            {
                impact = "low";
                category = "דרייבר / ציוד היקפי";
                return;
            }
            impact = "medium";
            category = "אפליקציית הזנקה";
        }

        private static string ExtractExeFromCommand(string rawCmd)
        {
            if (string.IsNullOrWhiteSpace(rawCmd)) return "";
            string s = rawCmd.Trim();
            if (s.StartsWith("\""))
            {
                int endQ = s.IndexOf('"', 1);
                if (endQ > 1) return s.Substring(1, endQ - 1);
            }
            int exeIdx = s.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
            if (exeIdx > 0) return s.Substring(0, exeIdx + 4).Trim();
            return s;
        }

        private static bool IsStartupApproved(RegistryKey approvedKey, string valueName)
        {
            if (approvedKey == null) return true;
            try
            {
                byte[] data = approvedKey.GetValue(valueName) as byte[];
                if (data != null && data.Length >= 1)
                {
                    // Windows Task Manager convention: odd first byte (3, 1, 5) = disabled; even (2, 6, 0) = enabled
                    return (data[0] & 1) == 0;
                }
            }
            catch { }
            return true;
        }

        private static Dictionary<string, object> ScanStartupApps()
        {
            List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
            int enabledCount = 0;
            int enabledHighCount = 0;

            try
            {
                using (RegistryKey runKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
                using (RegistryKey appKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"))
                {
                    if (runKey != null)
                    {
                        foreach (string name in runKey.GetValueNames())
                        {
                            if (string.IsNullOrWhiteSpace(name)) continue;
                            string cmd = (runKey.GetValue(name) ?? "").ToString();
                            bool enabled = IsStartupApproved(appKey, name);
                            string impact, cat;
                            ClassifyStartupApp(name, cmd, out impact, out cat);
                            if (enabled)
                            {
                                enabledCount++;
                                if (impact == "high") enabledHighCount++;
                            }
                            string cleanLabel = name.StartsWith("MicrosoftEdgeAutoLaunch") ? "Microsoft Edge AutoLaunch"
                                              : name == "com.squirrel.Teams.Teams" ? "Microsoft Teams"
                                              : name == "org.whispersystems.signal-desktop" ? "Signal Desktop"
                                              : name;
                            items.Add(new Dictionary<string, object>
                            {
                                { "name", name },
                                { "displayName", cleanLabel },
                                { "command", cmd },
                                { "exePath", ExtractExeFromCommand(cmd) },
                                { "enabled", enabled },
                                { "impact", impact },
                                { "category", cat },
                                { "scope", "HKCU" },
                                { "canToggle", true }
                            });
                        }
                    }
                }
            }
            catch { }

            try
            {
                string startupFolder = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
                if (Directory.Exists(startupFolder))
                {
                    using (RegistryKey appFolderKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder"))
                    {
                        foreach (string f in Directory.GetFiles(startupFolder))
                        {
                            string fn = Path.GetFileName(f);
                            if (fn.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;
                            bool enabled = IsStartupApproved(appFolderKey, fn);
                            string impact, cat;
                            ClassifyStartupApp(fn, f, out impact, out cat);
                            if (enabled)
                            {
                                enabledCount++;
                                if (impact == "high") enabledHighCount++;
                            }
                            items.Add(new Dictionary<string, object>
                            {
                                { "name", fn },
                                { "displayName", Path.GetFileNameWithoutExtension(fn) },
                                { "command", f },
                                { "exePath", f },
                                { "enabled", enabled },
                                { "impact", impact },
                                { "category", cat },
                                { "scope", "StartupFolder" },
                                { "canToggle", true }
                            });
                        }
                    }
                }
            }
            catch { }

            try
            {
                using (RegistryKey hklmRun = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Run"))
                using (RegistryKey hklmApp = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"))
                {
                    if (hklmRun != null)
                    {
                        foreach (string name in hklmRun.GetValueNames())
                        {
                            if (string.IsNullOrWhiteSpace(name)) continue;
                            string cmd = (hklmRun.GetValue(name) ?? "").ToString();
                            bool enabled = IsStartupApproved(hklmApp, name);
                            string impact, cat;
                            ClassifyStartupApp(name, cmd, out impact, out cat);
                            if (enabled) enabledCount++;
                            items.Add(new Dictionary<string, object>
                            {
                                { "name", name },
                                { "displayName", name },
                                { "command", cmd },
                                { "exePath", ExtractExeFromCommand(cmd) },
                                { "enabled", enabled },
                                { "impact", impact },
                                { "category", cat },
                                { "scope", "HKLM" },
                                { "canToggle", false }
                            });
                        }
                    }
                }
            }
            catch { }

            items.Sort((a, b) =>
            {
                bool ea = (bool)a["enabled"], eb = (bool)b["enabled"];
                if (ea != eb) return eb.CompareTo(ea);
                int ia = (string)a["impact"] == "high" ? 3 : (string)a["impact"] == "medium" ? 2 : 1;
                int ib = (string)b["impact"] == "high" ? 3 : (string)b["impact"] == "medium" ? 2 : 1;
                return ib.CompareTo(ia);
            });

            return new Dictionary<string, object>
            {
                { "items", items },
                { "totalCount", items.Count },
                { "enabledCount", enabledCount },
                { "enabledHighImpactCount", enabledHighCount }
            };
        }

        private static Dictionary<string, object> ProbeNetworkLatency()
        {
            long p1 = -1, p2 = -1;
            try
            {
                using (Ping ping = new Ping())
                {
                    PingReply r1 = ping.Send("1.1.1.1", 650);
                    if (r1 != null && r1.Status == IPStatus.Success) p1 = r1.RoundtripTime;
                    PingReply r2 = ping.Send("1.1.1.1", 650);
                    if (r2 != null && r2.Status == IPStatus.Success) p2 = r2.RoundtripTime;
                }
            }
            catch { }

            long best = (p1 >= 0 && p2 >= 0) ? Math.Min(p1, p2) : Math.Max(p1, p2);
            long jitter = (p1 >= 0 && p2 >= 0) ? Math.Abs(p1 - p2) : 0;
            return new Dictionary<string, object>
            {
                { "online", best >= 0 },
                { "pingMs", best >= 0 ? best : 0 },
                { "jitterMs", jitter }
            };
        }

        private static int ReadRegInt(RegistryKey root, string subPath, string name, int fallback)
        {
            try
            {
                using (RegistryKey k = root.OpenSubKey(subPath))
                {
                    if (k != null)
                    {
                        object v = k.GetValue(name);
                        if (v != null)
                        {
                            int parsed;
                            if (v is int) return (int)v;
                            if (int.TryParse(v.ToString(), out parsed)) return parsed;
                        }
                    }
                }
            }
            catch { }
            return fallback;
        }

        private static string ReadRegStr(RegistryKey root, string subPath, string name, string fallback)
        {
            try
            {
                using (RegistryKey k = root.OpenSubKey(subPath))
                {
                    if (k != null)
                    {
                        object v = k.GetValue(name);
                        if (v != null) return v.ToString();
                    }
                }
            }
            catch { }
            return fallback;
        }

        private static Dictionary<string, object> ScanSystemPerformance(Dictionary<string, object> req)
        {
            int electronPid = GetInt(req, "parentPid", 0);
            bool skipPing = GetBool(req, "skipPing", false);

            Dictionary<string, object> hw = ReadHardwareAndDisplayProfile();
            Dictionary<string, object> timer = ReadKernelTimerProfile();
            Dictionary<string, object> power = ReadPowerProfile();
            Dictionary<string, object> junk = ScanStorageJunk();
            Dictionary<string, object> bgProcs = ScanBackgroundProcesses(electronPid);
            Dictionary<string, object> startup = ScanStartupApps();
            Dictionary<string, object> net = skipPing
                ? new Dictionary<string, object> { { "online", true }, { "pingMs", 0 }, { "jitterMs", 0 } }
                : ProbeNetworkLatency();

            // Audit real Windows 11 Registry & Kernel states
            int dvrEnabled = ReadRegInt(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_Enabled", 1);
            int appCapture = ReadRegInt(Registry.CurrentUser, @"SOFTWARE\Microsoft\Windows\CurrentVersion\GameDVR", "AppCaptureEnabled", 1);
            int autoGameMode = ReadRegInt(Registry.CurrentUser, @"Software\Microsoft\GameBar", "AutoGameModeEnabled", 1);
            int bgAppsDisabled = ReadRegInt(Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications", "GlobalUserDisabled", 0);
            string menuDelayStr = ReadRegStr(Registry.CurrentUser, @"Control Panel\Desktop", "MenuShowDelay", "400");
            int menuDelay = 400;
            int.TryParse(menuDelayStr, out menuDelay);

            string mSpeed = ReadRegStr(Registry.CurrentUser, @"Control Panel\Mouse", "MouseSpeed", "1");
            string mT1 = ReadRegStr(Registry.CurrentUser, @"Control Panel\Mouse", "MouseThreshold1", "6");
            string mT2 = ReadRegStr(Registry.CurrentUser, @"Control Panel\Mouse", "MouseThreshold2", "10");
            bool rawMouseOk = (mSpeed == "0" && mT1 == "0" && mT2 == "0");

            bool gamingShellOk = (dvrEnabled == 0 && appCapture == 0 && autoGameMode == 1 && bgAppsDisabled == 1 && menuDelay <= 20);

            int hagsMode = ReadRegInt(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\GraphicsDrivers", "HwSchMode", 0);
            int sysResp = ReadRegInt(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile", "SystemResponsiveness", 20);
            int netThrottle = ReadRegInt(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile", "NetworkThrottlingIndex", 10);
            int prioSep = ReadRegInt(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\PriorityControl", "Win32PrioritySeparation", 2);
            int hvciEnabled = ReadRegInt(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity", "Enabled", 0);
            int vbsReg = ReadRegInt(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\DeviceGuard", "EnableVirtualizationBasedSecurity", 0);
            bool vbsActive = (hvciEnabled == 1 || vbsReg == 1);

            bool kernelAdminOk = (sysResp <= 10 && (netThrottle == -1 || netThrottle >= 60) && (prioSep == 38 || prioSep == 40));

            // Build item-by-item Forensic Findings list
            List<Dictionary<string, object>> findings = new List<Dictionary<string, object>>();
            int score = 100;

            bool timerOk = (bool)timer["isUltraOptimal"];
            if (!timerOk) score -= 8;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "kernel_timer" },
                { "category", "ליבה ותזמון מעבד" },
                { "title", "רזולוציית טיימר ליבת NT (Kernel Timer Precision)" },
                { "currentValue", timer["currentMs"] + " ms" },
                { "optimalValue", timer["bestSupportedMs"] + " ms (Ultra-Low Latency)" },
                { "status", timerOk ? "optimal" : "improvable" },
                { "impact", "יציבות Frame-Time ותגובתיות קלט מיידית" },
                { "detail", "ליבת Windows מתזמנת פסיקות (Interrupts) ו- Sleep של תהליכונים לפי שעון ה-NT Kernel. נעילה ל-" + timer["bestSupportedMs"] + "ms באמצעות NtSetTimerResolution מצמצמת Micro-Stutter במשחקים, VR ואודיו." },
                { "action", timerOk ? "unset_ultra_timer" : "set_ultra_timer" },
                { "actionLabel", timerOk ? "שחרר נעילת 0.5ms" : "נעל טיימר ליבה ל-" + timer["bestSupportedMs"] + "ms" },
                { "requiresAdmin", false }
            });

            bool powerOk = (bool)power["isOptimal"];
            if (!powerOk) score -= 10;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "power_scheme" },
                { "category", "תדר מעבד וחשמל" },
                { "title", "פרופיל תדר מעבד ומניעת Core Parking" },
                { "currentValue", power["activeName"].ToString() },
                { "optimalValue", "Ultimate Performance (ביצועי קצה ללא השהיית תדר)" },
                { "status", powerOk ? "optimal" : "improvable" },
                { "impact", "ביטול נפילות תדר ב-" + hw["cpuName"] },
                { "detail", "פרופיל Ultimate Performance מבטל מצבי השהיית ליבות מיקרוסקופיים (Core Parking & Frequency Scaling Lag) ושומר על Boost יציב במעבד." },
                { "action", powerOk ? "set_power_balanced" : "set_power_ultimate" },
                { "actionLabel", powerOk ? "החזר לפרופיל מאוזן" : "הפעל Ultimate Performance" },
                { "requiresAdmin", false }
            });

            int curHz = (int)hw["currentHz"];
            int maxHz = (int)hw["maxSupportedHz"];
            bool hzOk = (curHz >= maxHz);
            if (!hzOk) score -= 10;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "display_hz" },
                { "category", "תצוגה ו-GPU" },
                { "title", "קצב רענון מסך מול מקסימום נתמך ב-" + hw["gpuName"] },
                { "currentValue", hw["displayRes"] + " @ " + curHz + "Hz" },
                { "optimalValue", hw["displayRes"] + " @ " + maxHz + "Hz" },
                { "status", hzOk ? "optimal" : "improvable" },
                { "impact", hzOk ? "פועל בקצב הרענון המקסימלי של המסך" : "שחרור " + (maxHz - curHz) + "Hz נוספים לתנועה חלקה" },
                { "detail", "בדיקה ישירה מול דרייבר המסך (EnumDisplaySettingsW) ברזולוציה הטבעית של הצג כדי לוודא ש-Windows לא מגביל את קצב הרענון." },
                { "action", hzOk ? "" : "set_max_refresh_rate" },
                { "actionLabel", hzOk ? "מקסימלי (" + curHz + "Hz)" : "העבר ל-" + maxHz + "Hz כעת" },
                { "requiresAdmin", false }
            });

            int ramPct = (int)hw["ramPercent"];
            int unthrottledBg = (int)bgProcs["unthrottledHeavyBgCount"];
            bool recentlyPurged = (DateTime.UtcNow - _lastRamPurgeUtc).TotalMinutes < 15;
            bool ramOptimal = (_bgEcoActive && (recentlyPurged || ramPct < 52)) || (ramPct < 42 && unthrottledBg == 0);
            if (!ramOptimal) score -= 9;
            string ramCurLabel = hw["ramUsedGb"] + " GB בשימוש (" + ramPct + "%) • " + bgProcs["silentBackgroundRamMb"] + " MB ברקע";
            if (recentlyPurged && _lastFreedRamMb > 0) ramCurLabel += " (פונה " + _lastFreedRamMb + " MB)";
            findings.Add(new Dictionary<string, object>
            {
                { "id", "ram_workingset" },
                { "category", "זיכרון פיזי ותהליכי רקע" },
                { "title", "דחיסת Working Set וריסון EcoQoS לתהליכי רקע" },
                { "currentValue", ramCurLabel },
                { "optimalValue", "ניקוי דפי זיכרון רדומים + EcoQoS לתהליכי רקע" },
                { "status", ramOptimal ? "optimal" : "improvable" },
                { "impact", "שחרור מיידי של 1GB–4GB RAM פיזי ללא סגירת תוכנות" },
                { "detail", "מבצע EmptyWorkingSet דרך psapi.dll לשחרור דפי RAM לא פעילים מתהליכים רדומים ומעביר תהליכי רקע שקטים למצב Windows 11 EcoQoS כך שכל מטמון ה-L3 של המעבד פנוי לחלון הפעיל." },
                { "action", "purge_and_eco" },
                { "actionLabel", ramOptimal ? "דחוס שוב כעת" : "בצע דחיסת RAM + ריסון רקע" },
                { "requiresAdmin", false }
            });

            double reclaimMb = (double)junk["totalReclaimableMb"];
            bool junkOk = reclaimMb < 80.0;
            if (!junkOk) score -= 8;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "storage_junk" },
                { "category", "אחסון SSD ומטמונים" },
                { "title", "קבצי Temp ישנים, CrashDumps ודוחות קריסה (WER)" },
                { "currentValue", reclaimMb + " MB ניתנים לפינוי (" + junk["totalFiles"] + " קבצים)" },
                { "optimalValue", "< 80 MB (ניקוי קבצים לא נעולים בני 15+ דקות)" },
                { "status", junkOk ? "optimal" : "improvable" },
                { "impact", "פינוי מיידי של " + reclaimMb + " MB בכונן " + hw["driveRoot"] },
                { "detail", "מוחק בצורה בטוחה לחלוטין רק קבצי Temp שאינם בשימוש ושנוצרו לפני יותר מ-15 דקות, יחד עם קבצי CrashDumps (.dmp) ישנים שתופסים נפח SSD." },
                { "action", "clean_junk" },
                { "actionLabel", junkOk ? "נקה שאריות מטמון" : "נקה " + reclaimMb + " MB בבטחה" },
                { "requiresAdmin", false }
            });

            int hiStartups = (int)startup["enabledHighImpactCount"];
            int totStartups = (int)startup["enabledCount"];
            bool startupOk = hiStartups == 0;
            if (!startupOk) score -= Math.Min(12, hiStartups * 4);
            findings.Add(new Dictionary<string, object>
            {
                { "id", "startup_bloat" },
                { "category", "הזנקת מערכת (Boot)" },
                { "title", "תוכנות ולאנצ׳רים כבדים שעולים אוטומטית עם הדלקת המחשב" },
                { "currentValue", totStartups + " פעילות בעלייה (" + hiStartups + " בעלות עומס גבוה)" },
                { "optimalValue", "רק דרייברים ותוכנות חיוניות בעליית Windows" },
                { "status", startupOk ? "optimal" : "improvable" },
                { "impact", "קיצור זמן עליית Windows ב-40%–65% ופחות שירותי רקע" },
                { "detail", "שימוש בדגל הרשמי StartupApproved של מנהל המשימות: השבתת ההזנקה האוטומטית של לאנצ׳רים כבדים (Steam/Epic/Overwolf/Docker/Teams) מבלי למחוק אותם — ניתן להדליק כל אחד בחזרה בלחיצה." },
                { "action", "disable_heavy_startups" },
                { "actionLabel", startupOk ? "נהל בלשונית הזנקה" : "השבת " + hiStartups + " הזנקות כבדות מיותרות" },
                { "requiresAdmin", false }
            });

            if (!gamingShellOk) score -= 7;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "gaming_shell_latency" },
                { "category", "ממשק, הקלטות רקע ו-Game Mode" },
                { "title", "ביטול הקלטת רקע GameDVR, אפליקציות UWP ברקע והשהיית תפריטים" },
                { "currentValue", "DVR=" + (dvrEnabled == 0 && appCapture == 0 ? "כבוי" : "פעיל") + " • MenuDelay=" + menuDelay + "ms • UWP רקע=" + (bgAppsDisabled == 1 ? "חסום" : "פעיל") },
                { "optimalValue", "DVR כבוי • Auto GameMode פעיל • MenuDelay 8ms • UWP רקע חסום" },
                { "status", gamingShellOk ? "optimal" : "improvable" },
                { "impact", "תגובתיות UI חדה (8ms במקום 400ms) ואפס תקיעות הקלטת רקע" },
                { "detail", "מכבה לכידת וידאו סמויה ברקע של GameDVR, חוסם אפליקציות חנות שרצות ברקע ללא צורך, מפעיל Windows Auto Game Mode ומקצר השהיית תפריטי מערכת מ-400ms ל-8ms." },
                { "action", gamingShellOk ? "restore_gaming_shell_tweaks" : "apply_gaming_shell_tweaks" },
                { "actionLabel", gamingShellOk ? "שחזר ברירת מחדל" : "החל אופטימיזציית תגובתיות ו-Gaming" },
                { "requiresAdmin", false }
            });

            if (!rawMouseOk) score -= 4;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "raw_mouse" },
                { "category", "קלט ודיוק עכבר" },
                { "title", "עקומת עכבר ליניארית 1:1 (ביטול Pointer Acceleration)" },
                { "currentValue", rawMouseOk ? "1:1 Raw Linear (ללא האצה)" : "האצת Windows פעילה (" + mSpeed + "/" + mT1 + "/" + mT2 + ")" },
                { "optimalValue", "MouseSpeed=0, Thresholds=0/0 (דיוק 1:1 מושלם)" },
                { "status", rawMouseOk ? "optimal" : "improvable" },
                { "impact", "תנועת סמן עקבית ומדויקת לעבודה ולמשחקים" },
                { "detail", "מבטל את עקומת ההאצה הלא-ליניארית של Windows גם ברג׳יסטרי וגם בזמן אמת בליבה (SPI_SETMOUSE) ללא צורך בהפעלה מחדש." },
                { "action", rawMouseOk ? "restore_raw_mouse" : "apply_raw_mouse" },
                { "actionLabel", rawMouseOk ? "החזר האצת Windows" : "הפעל דיוק עכבר 1:1" },
                { "requiresAdmin", false }
            });

            if (!kernelAdminOk) score -= 6;
            findings.Add(new Dictionary<string, object>
            {
                { "id", "kernel_mmcss_quantum" },
                { "category", "תזמון Kernel מתקדם ורשת (Pro Admin)" },
                { "title", "ביטול Network Throttling, עדיפות MMCSS GPU ותזמון Quantum לחזית" },
                { "currentValue", "NetThrottle=" + (netThrottle == -1 ? "ללא הגבלה" : netThrottle + " pkt/ms") + " • SysResp=" + sysResp + "% • Quantum=0x" + prioSep.ToString("X") + " • HAGS=" + (hagsMode == 2 ? "פעיל" : "ברירת מחדל") },
                { "optimalValue", "NetThrottle=0xFFFFFFFF • SysResp=10% • Quantum=0x26 • HAGS=2" },
                { "status", kernelAdminOk ? "optimal" : "improvable" },
                { "impact", "הורדת Jitter ברשת ועדיפות CPU/GPU מקסימלית לחלון הפעיל" },
                { "detail", "Windows מגביל ברירת-מחדל תעבורת רשת בזמן מולטימדיה ל-10 חבילות למילישנייה ושומר 20% משאבי מערכת לרקע. פרופיל ה-Kernel המתקדם משחרר מגבלה זו ומקצה Quantum קצר וחד לתהליך בחזית (דורש אישור UAC חד-פעמי וכולל שחזור בלחיצה)." },
                { "action", kernelAdminOk ? "restore_admin_kernel_pack" : "apply_admin_kernel_pack" },
                { "actionLabel", kernelAdminOk ? "שחזר הגדרות Kernel מקוריות (UAC)" : "החל פרופיל Kernel מתקדם (UAC)" },
                { "requiresAdmin", true }
            });

            findings.Add(new Dictionary<string, object>
            {
                { "id", "vbs_advisory" },
                { "category", "אבחון וירטואליזציה ואבטחת חומרה" },
                { "title", "בידוד ליבה וזיכרון (VBS / Memory Integrity HVCI)" },
                { "currentValue", vbsActive ? "פעיל (הגנת וירטואליזציה רצה ברקע)" : "כבוי (0% תקורת וירטואליזציה)" },
                { "optimalValue", "לידיעה בלבד — Aura לא משנה הגדרות אבטחה אוטומטית" },
                { "status", vbsActive ? "advisory" : "optimal" },
                { "impact", vbsActive ? "מוסיף אבטחת ליבה אך עולה ~5%–10% FPS במשחקים כבדים ו-VR" : "ביצועי חומרה ישירים מקסימליים" },
                { "detail", "שכבת Virtualization-Based Security מבודדת את זיכרון הליבה של Windows 11. למניעת כל סיכון אבטחה Aura אינה מכבה זאת בעצמה, אך מאפשרת לך לפתוח את מסך Core Isolation הרשמי של Windows לבחירתך." },
                { "action", "open_core_isolation" },
                { "actionLabel", "פתח הגדרות בידוד ליבה ב-Windows" },
                { "requiresAdmin", false }
            });

            if (score < 32) score = 32;
            if (score > 100) score = 100;

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "scannedAt", DateTime.Now.ToString("HH:mm:ss") },
                { "healthScore", score },
                { "hardware", hw },
                { "kernelTimer", timer },
                { "power", power },
                { "storageJunk", junk },
                { "backgroundProcesses", bgProcs },
                { "startup", startup },
                { "network", net },
                { "findings", findings },
                { "flags", new Dictionary<string, object>
                    {
                        { "gamingShellOk", gamingShellOk },
                        { "rawMouseOk", rawMouseOk },
                        { "kernelAdminOk", kernelAdminOk },
                        { "vbsActive", vbsActive }
                    }
                }
            };
        }

        private static Dictionary<string, object> SetUltraKernelTimer(bool enable)
        {
            uint minRes = 156250, maxRes = 5000, curRes = 10000;
            try { NtQueryTimerResolution(out minRes, out maxRes, out curRes); } catch { }
            uint target = (maxRes >= 5000 && maxRes <= 10000) ? maxRes : 5000;
            try
            {
                if (enable)
                {
                    uint actual;
                    if (NtSetTimerResolution(target, true, out actual) == 0)
                    {
                        _lockedTimerRes100ns = target;
                        _ultraTimerLocked = true;
                        curRes = actual;
                    }
                }
                else if (_ultraTimerLocked)
                {
                    uint actual;
                    NtSetTimerResolution(_lockedTimerRes100ns, false, out actual);
                    _ultraTimerLocked = false;
                    NtQueryTimerResolution(out minRes, out maxRes, out curRes);
                }
            }
            catch { }
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "locked", _ultraTimerLocked },
                { "currentMs", Math.Round(curRes / 10000.0, 3) }
            };
        }

        private static Dictionary<string, object> ActivatePowerTier(string targetTier, string explicitGuid)
        {
            Dictionary<string, object> prof = ReadPowerProfile();
            string chosenGuid = explicitGuid;

            if (string.IsNullOrEmpty(chosenGuid))
            {
                if (targetTier == "ultimate")
                {
                    chosenGuid = (string)prof["ultimateGuid"];
                    if (string.IsNullOrEmpty(chosenGuid))
                    {
                        try
                        {
                            Process p = Process.Start(new ProcessStartInfo("powercfg.exe", "-duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61")
                            {
                                CreateNoWindow = true,
                                UseShellExecute = false
                            });
                            if (p != null) p.WaitForExit(3500);
                        }
                        catch { }
                        prof = ReadPowerProfile();
                        chosenGuid = (string)prof["ultimateGuid"];
                        if (string.IsNullOrEmpty(chosenGuid)) chosenGuid = (string)prof["highGuid"];
                    }
                }
                else if (targetTier == "balanced")
                {
                    chosenGuid = "381b4222-f694-41f0-9685-ff5bb260df2e";
                }
            }

            if (!string.IsNullOrEmpty(chosenGuid))
            {
                try
                {
                    Guid g = new Guid(chosenGuid);
                    PowerSetActiveScheme(IntPtr.Zero, ref g);
                }
                catch { }
            }

            Dictionary<string, object> updated = ReadPowerProfile();
            return new Dictionary<string, object>
            {
                { "ok", true },
                { "activeName", updated["activeName"] },
                { "activeTier", updated["activeTier"] },
                { "activeGuid", updated["activeGuid"] }
            };
        }

        private static Dictionary<string, object> PurgeWorkingSets(int electronPid)
        {
            MEMORYSTATUSEX beforeMem = new MEMORYSTATUSEX();
            GlobalMemoryStatusEx(beforeMem);
            long beforeAvailMb = (long)(beforeMem.ullAvailPhys / (1024 * 1024));

            IntPtr fgHwnd = GetForegroundWindow();
            uint fgPid = 0;
            if (fgHwnd != IntPtr.Zero) GetWindowThreadProcessId(fgHwnd, out fgPid);

            int trimmedCount = 0;
            long workingSetBeforeBytes = 0;
            long workingSetAfterBytes = 0;

            Process[] allProcs = Process.GetProcesses();
            for (int i = 0; i < allProcs.Length; i++)
            {
                Process p = allProcs[i];
                try
                {
                    int pid = p.Id;
                    if (pid <= 4 || pid == _selfPid || pid == electronPid || (uint)pid == fgPid) continue;
                    string pName = p.ProcessName;
                    if (string.IsNullOrEmpty(pName) || CriticalSystemProcesses.Contains(pName)) continue;

                    long wsBefore = p.WorkingSet64;
                    if (wsBefore < 8 * 1024 * 1024) continue;

                    if (EmptyWorkingSet(p.Handle))
                    {
                        trimmedCount++;
                        workingSetBeforeBytes += wsBefore;
                        try
                        {
                            p.Refresh();
                            workingSetAfterBytes += p.WorkingSet64;
                        }
                        catch { }
                    }
                }
                catch { }
                finally
                {
                    try { p.Dispose(); } catch { }
                }
            }

            Thread.Sleep(90);
            MEMORYSTATUSEX afterMem = new MEMORYSTATUSEX();
            GlobalMemoryStatusEx(afterMem);
            long afterAvailMb = (long)(afterMem.ullAvailPhys / (1024 * 1024));
            long sysFreedMb = Math.Max(0, afterAvailMb - beforeAvailMb);
            long wsCompactedMb = Math.Max(0, (workingSetBeforeBytes - workingSetAfterBytes) / (1024 * 1024));
            long effectiveFreedMb = Math.Max(sysFreedMb, wsCompactedMb);
            _lastRamPurgeUtc = DateTime.UtcNow;
            _lastFreedRamMb = effectiveFreedMb;

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "freedMb", effectiveFreedMb },
                { "trimmedProcesses", trimmedCount },
                { "availRamGb", Math.Round(afterMem.ullAvailPhys / (1024.0 * 1024.0 * 1024.0), 1) },
                { "ramPercent", (int)afterMem.dwMemoryLoad }
            };
        }

        private static void SetEcoQoSOnProcess(Process p, bool enable)
        {
            try
            {
                PROCESS_POWER_THROTTLING_STATE state = new PROCESS_POWER_THROTTLING_STATE();
                state.Version = 1;
                state.ControlMask = 1;
                state.StateMask = enable ? 1u : 0u;
                SetProcessInformation(p.Handle, 4, ref state, Marshal.SizeOf(typeof(PROCESS_POWER_THROTTLING_STATE)));
            }
            catch { }
        }

        private static Dictionary<string, object> ApplyBackgroundEcoThrottle(bool enable, string specificProcName, int electronPid)
        {
            HashSet<uint> visibleWindowPids = new HashSet<uint>();
            IntPtr fgHwnd = GetForegroundWindow();
            uint fgPid = 0;
            if (fgHwnd != IntPtr.Zero) GetWindowThreadProcessId(fgHwnd, out fgPid);

            EnumWindows(delegate (IntPtr hWnd, IntPtr lParam)
            {
                if (!IsWindowVisible(hWnd) || GetWindowTextLength(hWnd) <= 0) return true;
                int cloaked = 0;
                DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, sizeof(int));
                if (cloaked != 0) return true;
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                if (pid != 0) visibleWindowPids.Add(pid);
                return true;
            }, IntPtr.Zero);

            int affected = 0;
            Process[] allProcs = Process.GetProcesses();
            for (int i = 0; i < allProcs.Length; i++)
            {
                Process p = allProcs[i];
                try
                {
                    int pid = p.Id;
                    if (pid <= 4 || pid == _selfPid || pid == electronPid || (uint)pid == fgPid) continue;
                    string pName = p.ProcessName;
                    if (string.IsNullOrEmpty(pName) || CriticalSystemProcesses.Contains(pName)) continue;

                    if (!string.IsNullOrEmpty(specificProcName))
                    {
                        if (!pName.Equals(specificProcName, StringComparison.OrdinalIgnoreCase)) continue;
                    }
                    else if (enable)
                    {
                        if (visibleWindowPids.Contains((uint)pid)) continue;
                        if (ProtectedFromCloseProcesses.Contains(pName)) continue;
                    }

                    if (enable)
                    {
                        if (!_throttledOriginals.ContainsKey(pid))
                        {
                            try { _throttledOriginals[pid] = p.PriorityClass; } catch { _throttledOriginals[pid] = ProcessPriorityClass.Normal; }
                        }
                        p.PriorityClass = ProcessPriorityClass.BelowNormal;
                        SetEcoQoSOnProcess(p, true);
                        EmptyWorkingSet(p.Handle);
                        affected++;
                    }
                    else
                    {
                        ProcessPriorityClass orig = _throttledOriginals.ContainsKey(pid) ? _throttledOriginals[pid] : ProcessPriorityClass.Normal;
                        p.PriorityClass = orig;
                        SetEcoQoSOnProcess(p, false);
                        _throttledOriginals.Remove(pid);
                        affected++;
                    }
                }
                catch { }
                finally
                {
                    try { p.Dispose(); } catch { }
                }
            }

            if (string.IsNullOrEmpty(specificProcName)) _bgEcoActive = enable;
            return new Dictionary<string, object> { { "ok", true }, { "affectedCount", affected }, { "ecoActive", _bgEcoActive } };
        }

        private static Dictionary<string, object> CloseBackgroundProcessGroup(string targetProcName, int electronPid)
        {
            if (string.IsNullOrWhiteSpace(targetProcName) ||
                CriticalSystemProcesses.Contains(targetProcName) ||
                ProtectedFromCloseProcesses.Contains(targetProcName))
            {
                return new Dictionary<string, object> { { "ok", false }, { "error", "תהליך זה מוגן על ידי Aura למניעת אי-יציבות." } };
            }

            int closed = 0;
            Process[] procs = Process.GetProcessesByName(targetProcName);
            for (int i = 0; i < procs.Length; i++)
            {
                Process p = procs[i];
                try
                {
                    if (p.Id == _selfPid || p.Id == electronPid) continue;
                    bool exited = false;
                    if (p.MainWindowHandle != IntPtr.Zero)
                    {
                        p.CloseMainWindow();
                        exited = p.WaitForExit(900);
                    }
                    if (!exited)
                    {
                        p.Kill();
                    }
                    closed++;
                }
                catch { }
                finally
                {
                    try { p.Dispose(); } catch { }
                }
            }
            return new Dictionary<string, object> { { "ok", true }, { "closedProcesses", closed } };
        }

        private static bool SetStartupApprovedFlag(string scope, string name, bool enable)
        {
            if (string.IsNullOrWhiteSpace(name)) return false;
            string subKey = scope == "StartupFolder"
                ? @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder"
                : @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
            try
            {
                using (RegistryKey k = Registry.CurrentUser.CreateSubKey(subKey))
                {
                    if (k == null) return false;
                    byte[] payload = new byte[12];
                    if (enable)
                    {
                        payload[0] = 2; // Enabled in Windows Task Manager
                    }
                    else
                    {
                        payload[0] = 3; // Disabled in Windows Task Manager + 8-byte FILETIME
                        long ft = DateTime.UtcNow.ToFileTimeUtc();
                        byte[] ftBytes = BitConverter.GetBytes(ft);
                        Array.Copy(ftBytes, 0, payload, 4, 8);
                    }
                    k.SetValue(name, payload, RegistryValueKind.Binary);
                    return true;
                }
            }
            catch { return false; }
        }

        private static Dictionary<string, object> CleanStorageJunkSafe()
        {
            DateTime cutoff = DateTime.UtcNow.AddMinutes(-15);
            string tempDir = Path.GetTempPath();
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string crashDir = Path.Combine(localApp, "CrashDumps");
            string werDir = Path.Combine(localApp, @"Microsoft\Windows\WER");

            long freedBytes = 0;
            int deletedFiles = 0;

            Action<string, DateTime?, int> cleanRoot = null;
            cleanRoot = delegate (string dir, DateTime? minAge, int depth)
            {
                if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return;
                try
                {
                    string[] files = Directory.GetFiles(dir);
                    for (int i = 0; i < files.Length; i++)
                    {
                        try
                        {
                            FileInfo fi = new FileInfo(files[i]);
                            if (minAge.HasValue && fi.LastWriteTimeUtc > minAge.Value) continue;
                            long len = fi.Length;
                            File.SetAttributes(files[i], FileAttributes.Normal);
                            File.Delete(files[i]);
                            freedBytes += len;
                            deletedFiles++;
                        }
                        catch { }
                    }
                    if (depth > 0)
                    {
                        string[] subDirs = Directory.GetDirectories(dir);
                        for (int i = 0; i < subDirs.Length; i++)
                        {
                            cleanRoot(subDirs[i], minAge, depth - 1);
                            try
                            {
                                if (Directory.GetFiles(subDirs[i]).Length == 0 && Directory.GetDirectories(subDirs[i]).Length == 0)
                                    Directory.Delete(subDirs[i], false);
                            }
                            catch { }
                        }
                    }
                }
                catch { }
            };

            cleanRoot(tempDir, cutoff, 3);
            cleanRoot(crashDir, null, 2);
            cleanRoot(werDir, null, 3);

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "freedMb", Math.Round(freedBytes / (1024.0 * 1024.0), 1) },
                { "deletedFiles", deletedFiles }
            };
        }

        private static Dictionary<string, object> ApplyUserGamingAndShellTweaks(bool enable)
        {
            try
            {
                using (RegistryKey k1 = Registry.CurrentUser.CreateSubKey(@"System\GameConfigStore"))
                {
                    if (k1 != null) k1.SetValue("GameDVR_Enabled", enable ? 0 : 1, RegistryValueKind.DWord);
                }
                using (RegistryKey k2 = Registry.CurrentUser.CreateSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\GameDVR"))
                {
                    if (k2 != null) k2.SetValue("AppCaptureEnabled", enable ? 0 : 1, RegistryValueKind.DWord);
                }
                using (RegistryKey k3 = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\GameBar"))
                {
                    if (k3 != null)
                    {
                        k3.SetValue("AllowAutoGameMode", 1, RegistryValueKind.DWord);
                        k3.SetValue("AutoGameModeEnabled", 1, RegistryValueKind.DWord);
                    }
                }
                using (RegistryKey k4 = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications"))
                {
                    if (k4 != null) k4.SetValue("GlobalUserDisabled", enable ? 1 : 0, RegistryValueKind.DWord);
                }
                using (RegistryKey k5 = Registry.CurrentUser.CreateSubKey(@"Control Panel\Desktop"))
                {
                    if (k5 != null) k5.SetValue("MenuShowDelay", enable ? "8" : "400", RegistryValueKind.String);
                }
                using (RegistryKey k6 = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Search"))
                {
                    if (k6 != null) k6.SetValue("BingSearchEnabled", enable ? 0 : 1, RegistryValueKind.DWord);
                }
            }
            catch { }
            return new Dictionary<string, object> { { "ok", true }, { "applied", enable } };
        }

        private static Dictionary<string, object> ApplyRawMousePrecision(bool enable)
        {
            try
            {
                using (RegistryKey km = Registry.CurrentUser.CreateSubKey(@"Control Panel\Mouse"))
                {
                    if (km != null)
                    {
                        km.SetValue("MouseSpeed", enable ? "0" : "1", RegistryValueKind.String);
                        km.SetValue("MouseThreshold1", enable ? "0" : "6", RegistryValueKind.String);
                        km.SetValue("MouseThreshold2", enable ? "0" : "10", RegistryValueKind.String);
                    }
                }
                int[] mouseParams = enable ? new int[] { 0, 0, 0 } : new int[] { 6, 10, 1 };
                SystemParametersInfo(0x0004, 0, mouseParams, 0x01 | 0x02);
            }
            catch { }
            return new Dictionary<string, object> { { "ok", true }, { "rawMouse", enable } };
        }

        private static Dictionary<string, object> ApplyMaxRefreshRate()
        {
            bool changed = false;
            int targetHz = 0;
            try
            {
                DEVMODEW cur = new DEVMODEW();
                cur.dmSize = (ushort)Marshal.SizeOf(typeof(DEVMODEW));
                if (EnumDisplaySettingsW(null, -1, ref cur) && cur.dmPelsWidth > 0)
                {
                    DEVMODEW best = cur;
                    int idx = 0;
                    DEVMODEW mode = new DEVMODEW();
                    mode.dmSize = (ushort)Marshal.SizeOf(typeof(DEVMODEW));
                    while (idx < 2500 && EnumDisplaySettingsW(null, idx, ref mode))
                    {
                        if (mode.dmPelsWidth == cur.dmPelsWidth && mode.dmPelsHeight == cur.dmPelsHeight &&
                            mode.dmBitsPerPel >= 32 && mode.dmDisplayFrequency > best.dmDisplayFrequency)
                        {
                            best = mode;
                        }
                        idx++;
                    }
                    targetHz = (int)best.dmDisplayFrequency;
                    if (best.dmDisplayFrequency > cur.dmDisplayFrequency)
                    {
                        best.dmFields = 0x00400000; // DM_DISPLAYFREQUENCY
                        int res = ChangeDisplaySettingsW(ref best, 0x00000001); // CDS_UPDATEREGISTRY
                        changed = (res == 0);
                    }
                }
            }
            catch { }
            return new Dictionary<string, object> { { "ok", true }, { "changed", changed }, { "hz", targetHz } };
        }

        private static Dictionary<string, object> RunAdminKernelPack(bool apply)
        {
            string cmds = apply
                ? "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f & " +
                  "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\" /v SystemResponsiveness /t REG_DWORD /d 10 /f & " +
                  "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games\" /v \"GPU Priority\" /t REG_DWORD /d 8 /f & " +
                  "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games\" /v Priority /t REG_DWORD /d 6 /f & " +
                  "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games\" /v \"Scheduling Category\" /t REG_SZ /d High /f & " +
                  "reg add \"HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl\" /v Win32PrioritySeparation /t REG_DWORD /d 38 /f & " +
                  "reg add \"HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\" /v HwSchMode /t REG_DWORD /d 2 /f"
                : "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\" /v NetworkThrottlingIndex /t REG_DWORD /d 10 /f & " +
                  "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\" /v SystemResponsiveness /t REG_DWORD /d 20 /f & " +
                  "reg add \"HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl\" /v Win32PrioritySeparation /t REG_DWORD /d 2 /f";

            try
            {
                Process p = Process.Start(new ProcessStartInfo("cmd.exe", "/c " + cmds)
                {
                    Verb = "runas",
                    UseShellExecute = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                });
                if (p != null) p.WaitForExit(12000);
                return new Dictionary<string, object> { { "ok", true }, { "applied", apply } };
            }
            catch
            {
                return new Dictionary<string, object> { { "ok", false }, { "cancelled", true } };
            }
        }

        private static Dictionary<string, object> PerformOptimizeAction(Dictionary<string, object> req)
        {
            string action = GetString(req, "action", "");
            int electronPid = GetInt(req, "parentPid", 0);

            switch (action)
            {
                case "set_ultra_timer":
                    return SetUltraKernelTimer(true);
                case "unset_ultra_timer":
                    return SetUltraKernelTimer(false);
                case "set_power_ultimate":
                    return ActivatePowerTier("ultimate", "");
                case "set_power_balanced":
                    return ActivatePowerTier("balanced", "");
                case "set_power_scheme":
                    return ActivatePowerTier("", GetString(req, "guid", ""));
                case "set_max_refresh_rate":
                    return ApplyMaxRefreshRate();
                case "purge_ram":
                    return PurgeWorkingSets(electronPid);
                case "purge_and_eco":
                    Dictionary<string, object> ecoRes = ApplyBackgroundEcoThrottle(true, "", electronPid);
                    Dictionary<string, object> ramRes = PurgeWorkingSets(electronPid);
                    ramRes["throttledCount"] = ecoRes["affectedCount"];
                    return ramRes;
                case "throttle_background":
                    return ApplyBackgroundEcoThrottle(GetBool(req, "enable", true), GetString(req, "processName", ""), electronPid);
                case "close_background_app":
                    return CloseBackgroundProcessGroup(GetString(req, "processName", ""), electronPid);
                case "toggle_startup_item":
                    bool okSt = SetStartupApprovedFlag(GetString(req, "scope", "HKCU"), GetString(req, "name", ""), GetBool(req, "enabled", true));
                    return new Dictionary<string, object> { { "ok", okSt } };
                case "disable_heavy_startups":
                    Dictionary<string, object> stScan = ScanStartupApps();
                    List<Dictionary<string, object>> stItems = stScan["items"] as List<Dictionary<string, object>>;
                    int disabledCount = 0;
                    if (stItems != null)
                    {
                        for (int i = 0; i < stItems.Count; i++)
                        {
                            Dictionary<string, object> si = stItems[i];
                            if ((bool)si["canToggle"] && (bool)si["enabled"] && (string)si["impact"] == "high")
                            {
                                if (SetStartupApprovedFlag((string)si["scope"], (string)si["name"], false))
                                    disabledCount++;
                            }
                        }
                    }
                    return new Dictionary<string, object> { { "ok", true }, { "disabledCount", disabledCount } };
                case "clean_junk":
                    return CleanStorageJunkSafe();
                case "apply_gaming_shell_tweaks":
                    return ApplyUserGamingAndShellTweaks(true);
                case "restore_gaming_shell_tweaks":
                    return ApplyUserGamingAndShellTweaks(false);
                case "apply_raw_mouse":
                    return ApplyRawMousePrecision(true);
                case "restore_raw_mouse":
                    return ApplyRawMousePrecision(false);
                case "flush_dns":
                    try
                    {
                        Process pDns = Process.Start(new ProcessStartInfo("ipconfig.exe", "/flushdns")
                        {
                            CreateNoWindow = true,
                            UseShellExecute = false
                        });
                        if (pDns != null) pDns.WaitForExit(3000);
                    }
                    catch { }
                    Dictionary<string, object> pingAfter = ProbeNetworkLatency();
                    pingAfter["ok"] = true;
                    return pingAfter;
                case "apply_admin_kernel_pack":
                    return RunAdminKernelPack(true);
                case "restore_admin_kernel_pack":
                    return RunAdminKernelPack(false);
                case "open_core_isolation":
                    try { Process.Start(new ProcessStartInfo("explorer.exe", "windowsdefender://coreisolation") { UseShellExecute = true }); } catch { }
                    return new Dictionary<string, object> { { "ok", true } };
                case "smart_boost_all":
                    Dictionary<string, object> rTimer = SetUltraKernelTimer(true);
                    Dictionary<string, object> rPower = ActivatePowerTier("ultimate", "");
                    ApplyUserGamingAndShellTweaks(true);
                    ApplyRawMousePrecision(true);
                    ApplyMaxRefreshRate();
                    Dictionary<string, object> rEco = ApplyBackgroundEcoThrottle(true, "", electronPid);
                    Dictionary<string, object> rRam = PurgeWorkingSets(electronPid);
                    Dictionary<string, object> rJunk = CleanStorageJunkSafe();
                    try
                    {
                        Process pDns2 = Process.Start(new ProcessStartInfo("ipconfig.exe", "/flushdns")
                        {
                            CreateNoWindow = true,
                            UseShellExecute = false
                        });
                        if (pDns2 != null) pDns2.WaitForExit(2500);
                    }
                    catch { }
                    return new Dictionary<string, object>
                    {
                        { "ok", true },
                        { "timerMs", rTimer["currentMs"] },
                        { "powerName", rPower["activeName"] },
                        { "freedRamMb", rRam["freedMb"] },
                        { "trimmedProcesses", rRam["trimmedProcesses"] },
                        { "throttledBgApps", rEco["affectedCount"] },
                        { "freedDiskMb", rJunk["freedMb"] },
                        { "deletedFiles", rJunk["deletedFiles"] }
                    };
                default:
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Unknown optimize action: " + action } };
            }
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
