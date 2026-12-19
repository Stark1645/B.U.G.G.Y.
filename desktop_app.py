import ctypes
from ctypes import wintypes
import os
import threading
import time
import urllib.request
import webview

_user32 = ctypes.windll.user32
_gdi32 = ctypes.windll.gdi32
_dwmapi = getattr(ctypes.windll, "dwmapi", None)

_gdi32.CreateRoundRectRgn.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int]
_gdi32.CreateRoundRectRgn.restype = wintypes.HRGN
_user32.SetWindowRgn.argtypes = [wintypes.HWND, wintypes.HRGN, wintypes.BOOL]
_user32.SetWindowRgn.restype = ctypes.c_int
_user32.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, wintypes.UINT]
_user32.SetWindowPos.restype = wintypes.BOOL
_user32.SendMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
_user32.SendMessageW.restype = ctypes.c_ssize_t
_user32.ReleaseCapture.argtypes = []
_user32.ReleaseCapture.restype = wintypes.BOOL
if _dwmapi is not None and hasattr(_dwmapi, "DwmSetWindowAttribute"):
    _dwmapi.DwmSetWindowAttribute.argtypes = [wintypes.HWND, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD]
    _dwmapi.DwmSetWindowAttribute.restype = ctypes.c_long


class _MARGINS(ctypes.Structure):
    _fields_ = [
        ("cxLeftWidth", ctypes.c_int),
        ("cxRightWidth", ctypes.c_int),
        ("cyTopHeight", ctypes.c_int),
        ("cyBottomHeight", ctypes.c_int),
    ]


if _dwmapi is not None and hasattr(_dwmapi, "DwmExtendFrameIntoClientArea"):
    _dwmapi.DwmExtendFrameIntoClientArea.argtypes = [wintypes.HWND, ctypes.POINTER(_MARGINS)]
    _dwmapi.DwmExtendFrameIntoClientArea.restype = ctypes.c_long

_WINDOW_REF = None
_PREV_WINDOW_STATE = None
_PREV_BOUNDS = None
_CURRENT_MODE = "floating"

# Pure borderless floating robot + 220x220 VolumetricEnergySphere atom orb
# Extra padding prevents outer cyan glow, hovering radial arc, and multi-line subtitles from clipping
_ISLAND_COMPACT_W = 328
_ISLAND_COMPACT_H = 312
_ISLAND_COMPACT_RADIUS = 156

_ISLAND_EXPANDED_W = 348
_ISLAND_EXPANDED_H = 376
_ISLAND_EXPANDED_RADIUS = 156

_NORMAL_MIN_W = 640
_NORMAL_MIN_H = 480

_HWND_TOPMOST = -1
_HWND_NOTOPMOST = -2
_SWP_NOSIZE = 0x0001
_SWP_NOMOVE = 0x0002
_SWP_SHOWWINDOW = 0x0040
_SWP_FRAMECHANGED = 0x0020
_WM_NCLBUTTONDOWN = 0x00A1
_HTCAPTION = 2
_DWMWA_NCRENDERING_POLICY = 2
_DWMNCRP_DISABLED = 1
_DWMNCRP_ENABLED = 2
_DWMWA_WINDOW_CORNER_PREFERENCE = 33
_DWMWCP_DEFAULT = 0
_DWMWCP_DONOTROUND = 1
_DWMWA_BORDER_COLOR = 34
_DWMWA_COLOR_DEFAULT = 0xFFFFFFFF
_DWMWA_COLOR_NONE = 0xFFFFFFFE
_DWMWA_SYSTEMBACKDROP_TYPE = 38
_DWMSBT_NONE = 1
_DWMSBT_MAINWINDOW = 2


def _run_on_ui_thread(win, callback):
    form = getattr(win, "native", None)
    if form is None:
        return
    from System import Action

    if form.InvokeRequired:
        form.Invoke(Action(callback))
    else:
        callback()


def _apply_capsule_region(form, phys_w: int, phys_h: int, phys_radius: int):
    from System.Drawing import Region
    from System.Drawing.Drawing2D import GraphicsPath

    # Mirror the frontend SVG continuous 4-segment cubic Bezier capsule silhouette 1:1
    w = float(max(16, phys_w))
    h = float(max(16, phys_h))
    is_compact = (w / h) > 5.0
    cx1 = 0.445 if is_compact else 0.482
    cy2 = 0.465 if is_compact else 0.488

    gp = GraphicsPath()
    gp.AddBezier(0.5 * w, 0.0, (0.5 + cx1) * w, 0.0, w, (0.5 - cy2) * h, w, 0.5 * h)
    gp.AddBezier(w, 0.5 * h, w, (0.5 + cy2) * h, (0.5 + cx1) * w, h, 0.5 * w, h)
    gp.AddBezier(0.5 * w, h, (0.5 - cx1) * w, h, 0.0, (0.5 + cy2) * h, 0.0, 0.5 * h)
    gp.AddBezier(0.0, 0.5 * h, 0.0, (0.5 - cy2) * h, (0.5 - cx1) * w, 0.0, 0.5 * w, 0.0)
    gp.CloseFigure()
    form.Region = Region(gp)


def _clear_window_region(form, hwnd):
    form.Region = None
    _user32.SetWindowRgn(wintypes.HWND(hwnd), None, True)


def _set_dwm_shadow(hwnd, enabled: bool):
    if _dwmapi is None or not hasattr(_dwmapi, "DwmSetWindowAttribute"):
        return
    try:
        policy = ctypes.c_int(_DWMNCRP_ENABLED if enabled else _DWMNCRP_DISABLED)
        _dwmapi.DwmSetWindowAttribute(
            wintypes.HWND(hwnd),
            _DWMWA_NCRENDERING_POLICY,
            ctypes.byref(policy),
            ctypes.sizeof(policy),
        )
        if enabled:
            backdrop = ctypes.c_int(_DWMSBT_MAINWINDOW)
            corner = ctypes.c_int(_DWMWCP_DEFAULT)
            border = ctypes.c_uint32(_DWMWA_COLOR_DEFAULT)
        else:
            # Windows 11 pywebview applies Mica backdrop (#202020) across the full
            # rectangular window bounds even outside Form.Region; disable it in island mode.
            backdrop = ctypes.c_int(_DWMSBT_NONE)
            corner = ctypes.c_int(_DWMWCP_DONOTROUND)
            border = ctypes.c_uint32(_DWMWA_COLOR_NONE)

        for attr, val in (
            (_DWMWA_SYSTEMBACKDROP_TYPE, backdrop),
            (_DWMWA_WINDOW_CORNER_PREFERENCE, corner),
            (_DWMWA_BORDER_COLOR, border),
        ):
            _dwmapi.DwmSetWindowAttribute(
                wintypes.HWND(hwnd),
                attr,
                ctypes.byref(val),
                ctypes.sizeof(val),
            )
    except Exception:
        pass


def _set_island_alpha_mode(form, enabled: bool):
    """Toggle per-pixel DWM glass transparency for floating island vs opaque fullscreen chrome."""
    try:
        import System.Windows.Forms as WinForms
        from System.Drawing import Color, ColorTranslator

        hwnd = int(form.Handle.ToInt64())
        _clear_window_region(form, hwnd)
        _set_dwm_shadow(hwnd, enabled=not enabled)

        if _dwmapi is not None and hasattr(_dwmapi, "DwmExtendFrameIntoClientArea"):
            margin_val = -1 if enabled else 0
            margins = _MARGINS(margin_val, margin_val, margin_val, margin_val)
            _dwmapi.DwmExtendFrameIntoClientArea(wintypes.HWND(hwnd), ctypes.byref(margins))

        # Keep WebView2's DefaultBackgroundColor = Color.Transparent (configured at creation
        # via transparent=True) because mutating it at runtime stalls swapchain transparency;
        # HTML/CSS provides the opaque dark backdrop in fullscreen mode.
        # Note: On WinForms + DwmExtendFrameIntoClientArea(-1), Form.BackColor = Color.FromArgb(0,0,0,0)
        # triggers a light (240,240,240) Control clear over dark apps, whereas Color.Black passes
        # pure alpha=0 cleanly to DWM without any frosted box.
        if enabled:
            form.SetStyle(
                WinForms.ControlStyles.SupportsTransparentBackColor
                | WinForms.ControlStyles.AllPaintingInWmPaint
                | WinForms.ControlStyles.UserPaint,
                True,
            )
            form.BackColor = Color.Black
            for idx in range(form.Controls.Count):
                ctrl = form.Controls[idx]
                try:
                    ctrl.BackColor = Color.Black
                except Exception:
                    pass
        else:
            opaque_bg = ColorTranslator.FromHtml("#020B18")
            form.BackColor = opaque_bg
            for idx in range(form.Controls.Count):
                ctrl = form.Controls[idx]
                try:
                    ctrl.BackColor = opaque_bg
                except Exception:
                    pass
            if hasattr(form, "update_title_bar_theme"):
                form.update_title_bar_theme()
    except Exception as exc:
        print(f"Alpha mode toggle error: {exc}")


def _compute_island_geometry(form, logical_w: int, logical_h: int, preserve_x: bool = False):
    import System.Windows.Forms as WinForms

    scale = float(getattr(form, "_scale", 1.0) or 1.0)
    if scale < 1.0 or scale > 4.0:
        scale = 1.0

    screen = WinForms.Screen.FromControl(form)
    wa = screen.WorkingArea
    phys_w = max(240, min(wa.Width - 16, int(logical_w * scale)))
    phys_h = max(48, min(wa.Height - 16, int(logical_h * scale)))

    if preserve_x and _CURRENT_MODE == "floating":
        center_x = form.Location.X + (form.Width // 2)
        x_phys = max(wa.X + 8, min(wa.X + wa.Width - phys_w - 8, center_x - (phys_w // 2)))
        y_phys = max(wa.Y + 4, min(wa.Y + wa.Height - phys_h - 8, form.Location.Y))
    else:
        # Float cleanly in the upper-right corner like a living desktop companion orb
        x_phys = max(wa.X + 8, wa.X + wa.Width - phys_w - int(24 * scale))
        y_phys = wa.Y + int(24 * scale)

    return scale, phys_w, phys_h, x_phys, y_phys


def _apply_island_layout(form, logical_w: int, logical_h: int, logical_r: int, preserve_x: bool):
    from System.Drawing import Size
    import System.Windows.Forms as WinForms

    if form.WindowState != WinForms.FormWindowState.Normal:
        form.WindowState = WinForms.FormWindowState.Normal

    form.MinimumSize = Size(0, 0)
    form.FormBorderStyle = getattr(WinForms.FormBorderStyle, "None")
    hwnd = int(form.Handle.ToInt64())

    scale, phys_w, phys_h, x_phys, y_phys = _compute_island_geometry(
        form, logical_w, logical_h, preserve_x=preserve_x
    )
    _set_island_alpha_mode(form, enabled=True)
    form.TopMost = True
    form.SetBounds(x_phys, y_phys, phys_w, phys_h)
    _user32.SetWindowPos(
        wintypes.HWND(hwnd),
        wintypes.HWND(_HWND_TOPMOST),
        x_phys,
        y_phys,
        phys_w,
        phys_h,
        _SWP_SHOWWINDOW | _SWP_FRAMECHANGED,
    )
    form.Show()
    form.Activate()


class BuggyDesktopBridge:
    """
    JS-to-Python bridge exposed to window.pywebview.api.
    IMPORTANT: Never store a public reference to the pywebview Window or any
    pythonnet/.NET object on this instance, because pywebview recursively walks
    all non-underscore attributes during inject_pywebview(), which causes
    infinite recursion on .NET properties like Empty.Empty.Empty...
    """

    def switch_mode(self, mode: str):
        global _CURRENT_MODE, _PREV_WINDOW_STATE, _PREV_BOUNDS
        win = _WINDOW_REF
        if not win:
            return {"status": "no_window"}

        def _apply():
            global _CURRENT_MODE, _PREV_WINDOW_STATE, _PREV_BOUNDS
            try:
                import System.Windows.Forms as WinForms
                from System.Drawing import Size

                form = getattr(win, "native", None)
                if form is None:
                    return
                hwnd = int(form.Handle.ToInt64())

                if mode == "floating":
                    if _CURRENT_MODE != "floating":
                        _PREV_WINDOW_STATE = form.WindowState
                        if form.WindowState == WinForms.FormWindowState.Normal:
                            _PREV_BOUNDS = form.Bounds
                        else:
                            _PREV_BOUNDS = form.RestoreBounds

                    _apply_island_layout(
                        form,
                        _ISLAND_COMPACT_W,
                        _ISLAND_COMPACT_H,
                        _ISLAND_COMPACT_RADIUS,
                        preserve_x=False,
                    )
                    _CURRENT_MODE = "floating"

                elif mode == "fullscreen":
                    hwnd = int(form.Handle.ToInt64())
                    _set_island_alpha_mode(form, enabled=False)
                    form.TopMost = False
                    _user32.SetWindowPos(
                        wintypes.HWND(hwnd),
                        wintypes.HWND(_HWND_NOTOPMOST),
                        0,
                        0,
                        0,
                        0,
                        _SWP_NOMOVE | _SWP_NOSIZE | _SWP_FRAMECHANGED,
                    )
                    scale = float(getattr(form, "_scale", 1.0) or 1.0)
                    form.FormBorderStyle = WinForms.FormBorderStyle.Sizable
                    form.MinimumSize = Size(int(_NORMAL_MIN_W * scale), int(_NORMAL_MIN_H * scale))
                    if _PREV_BOUNDS is not None and _PREV_BOUNDS.Width >= 320 and _PREV_BOUNDS.Height >= 240:
                        form.Bounds = _PREV_BOUNDS
                    else:
                        wa = WinForms.Screen.FromControl(form).WorkingArea
                        w_phys = min(wa.Width, int(1280 * scale))
                        h_phys = min(wa.Height, int(760 * scale))
                        form.SetBounds(
                            wa.X + (wa.Width - w_phys) // 2,
                            wa.Y + (wa.Height - h_phys) // 2,
                            w_phys,
                            h_phys,
                        )
                    form.WindowState = WinForms.FormWindowState.Maximized
                    form.Show()
                    form.Activate()
                    _CURRENT_MODE = "fullscreen"
            except Exception as exc:
                print(f"Window mode switch error: {exc}")

        threading.Thread(target=lambda: _run_on_ui_thread(win, _apply), daemon=True).start()
        return {"status": mode}

    def resize_island(self, expanded: bool = False):
        win = _WINDOW_REF
        if not win:
            return {"status": "no_window"}

        def _apply():
            try:
                form = getattr(win, "native", None)
                if form is None or _CURRENT_MODE != "floating":
                    return
                _apply_island_layout(
                    form,
                    _ISLAND_EXPANDED_W if expanded else _ISLAND_COMPACT_W,
                    _ISLAND_EXPANDED_H if expanded else _ISLAND_COMPACT_H,
                    _ISLAND_EXPANDED_RADIUS if expanded else _ISLAND_COMPACT_RADIUS,
                    preserve_x=True,
                )
            except Exception as exc:
                print(f"Island resize error: {exc}")

        threading.Thread(target=lambda: _run_on_ui_thread(win, _apply), daemon=True).start()
        return {"expanded": bool(expanded)}

    def recenter_island(self, expanded: bool = False):
        win = _WINDOW_REF
        if not win:
            return {"status": "no_window"}

        def _apply():
            try:
                form = getattr(win, "native", None)
                if form is None or _CURRENT_MODE != "floating":
                    return
                _apply_island_layout(
                    form,
                    _ISLAND_EXPANDED_W if expanded else _ISLAND_COMPACT_W,
                    _ISLAND_EXPANDED_H if expanded else _ISLAND_COMPACT_H,
                    _ISLAND_EXPANDED_RADIUS if expanded else _ISLAND_COMPACT_RADIUS,
                    preserve_x=False,
                )
            except Exception as exc:
                print(f"Island recenter error: {exc}")

        threading.Thread(target=lambda: _run_on_ui_thread(win, _apply), daemon=True).start()
        return {"recentered": True}

    def start_drag(self):
        win = _WINDOW_REF
        if not win:
            return {"status": "no_window"}

        def _drag():
            try:
                form = getattr(win, "native", None)
                if form is None:
                    return
                hwnd = int(form.Handle.ToInt64())
                _user32.ReleaseCapture()
                _user32.SendMessageW(wintypes.HWND(hwnd), _WM_NCLBUTTONDOWN, _HTCAPTION, 0)
            except Exception as exc:
                print(f"Window drag error: {exc}")

        _run_on_ui_thread(win, _drag)
        return {"status": "dragging"}

    def minimize(self):
        win = _WINDOW_REF
        if win:
            threading.Thread(target=win.minimize, daemon=True).start()
        return {"status": "minimized"}

    def close(self):
        win = _WINDOW_REF
        if win:
            threading.Thread(target=win.destroy, daemon=True).start()
        return {"status": "closing"}


def _resolve_frontend_url() -> str:
    dev_url = "http://127.0.0.1:3000"
    for _ in range(16):
        try:
            with urllib.request.urlopen(dev_url, timeout=1.0) as resp:
                if resp.status == 200:
                    return dev_url
        except Exception:
            time.sleep(0.5)

    dist_index = os.path.abspath("frontend/dist/index.html")
    return f"file:///{dist_index.replace(os.sep, '/')}"


def main():
    global _WINDOW_REF
    bridge = BuggyDesktopBridge()
    url = _resolve_frontend_url()

    window = webview.create_window(
        title="B.U.G.G.Y. — Holographic AI Companion",
        url=url,
        js_api=bridge,
        width=_ISLAND_COMPACT_W,
        height=_ISLAND_COMPACT_H,
        min_size=(0, 0),
        frameless=True,
        on_top=True,
        easy_drag=False,
        shadow=False,
        transparent=True,
        background_color="#000000",
    )
    _WINDOW_REF = window

    def _on_shown():
        try:
            form = getattr(window, "native", None)
            if form is None:
                return
            _apply_island_layout(
                form,
                _ISLAND_COMPACT_W,
                _ISLAND_COMPACT_H,
                _ISLAND_COMPACT_RADIUS,
                preserve_x=False,
            )
        except Exception as exc:
            print(f"Initial floating layout error: {exc}")

    window.events.shown += lambda: threading.Thread(
        target=lambda: _run_on_ui_thread(window, _on_shown), daemon=True
    ).start()
    icon_path = os.path.abspath(os.path.join("frontend", "public", "buggy-icon.ico"))
    if os.path.exists(icon_path):
        webview.start(debug=False, icon=icon_path)
    else:
        webview.start(debug=False)


if __name__ == "__main__":
    main()
