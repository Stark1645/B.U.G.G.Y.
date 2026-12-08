import ctypes
from ctypes import wintypes
import os
import threading
import time
import urllib.request
import webview

_user32 = ctypes.windll.user32
_gdi32 = ctypes.windll.gdi32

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

_WINDOW_REF = None
_PREV_WINDOW_STATE = None
_PREV_BOUNDS = None
_CURRENT_MODE = "fullscreen"

_ISLAND_COMPACT_W = 456
_ISLAND_COMPACT_H = 64
_ISLAND_COMPACT_RADIUS = 32

_ISLAND_EXPANDED_W = 484
_ISLAND_EXPANDED_H = 124
_ISLAND_EXPANDED_RADIUS = 26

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


def _run_on_ui_thread(win, callback):
    form = getattr(win, "native", None)
    if form is None:
        return
    from System import Func, Type

    if form.InvokeRequired:
        form.Invoke(Func[Type](callback))
    else:
        callback()


def _apply_capsule_region(hwnd, phys_w: int, phys_h: int, phys_radius: int):
    ellipse = max(2, int(phys_radius * 2))
    rgn = _gdi32.CreateRoundRectRgn(0, 0, phys_w + 1, phys_h + 1, ellipse, ellipse)
    if rgn:
        _user32.SetWindowRgn(wintypes.HWND(hwnd), rgn, True)


def _clear_window_region(hwnd):
    _user32.SetWindowRgn(wintypes.HWND(hwnd), None, True)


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
        # Center directly below the top laptop webcam bezel
        x_phys = wa.X + (wa.Width - phys_w) // 2
        y_phys = wa.Y + int(8 * scale)

    return scale, phys_w, phys_h, x_phys, y_phys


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

                    # Must restore before changing borderless/minimum bounds on Windows
                    if form.WindowState != WinForms.FormWindowState.Normal:
                        form.WindowState = WinForms.FormWindowState.Normal

                    form.MinimumSize = Size(0, 0)
                    form.FormBorderStyle = getattr(WinForms.FormBorderStyle, "None")
                    scale, phys_w, phys_h, x_phys, y_phys = _compute_island_geometry(
                        form, _ISLAND_COMPACT_W, _ISLAND_COMPACT_H, preserve_x=False
                    )
                    form.SetBounds(x_phys, y_phys, phys_w, phys_h)
                    _apply_capsule_region(hwnd, phys_w, phys_h, int(_ISLAND_COMPACT_RADIUS * scale))
                    form.TopMost = True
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
                    _CURRENT_MODE = "floating"

                elif mode == "fullscreen":
                    _clear_window_region(hwnd)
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
                hwnd = int(form.Handle.ToInt64())
                w = _ISLAND_EXPANDED_W if expanded else _ISLAND_COMPACT_W
                h = _ISLAND_EXPANDED_H if expanded else _ISLAND_COMPACT_H
                r = _ISLAND_EXPANDED_RADIUS if expanded else _ISLAND_COMPACT_RADIUS
                scale, phys_w, phys_h, x_phys, y_phys = _compute_island_geometry(
                    form, w, h, preserve_x=True
                )
                form.SetBounds(x_phys, y_phys, phys_w, phys_h)
                _apply_capsule_region(hwnd, phys_w, phys_h, int(r * scale))
                _user32.SetWindowPos(
                    wintypes.HWND(hwnd),
                    wintypes.HWND(_HWND_TOPMOST),
                    x_phys,
                    y_phys,
                    phys_w,
                    phys_h,
                    _SWP_SHOWWINDOW,
                )
            except Exception as exc:
                print(f"Island resize error: {exc}")

        threading.Thread(target=lambda: _run_on_ui_thread(win, _apply), daemon=True).start()
        return {"expanded": bool(expanded)}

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
        width=1280,
        height=760,
        min_size=(640, 480),
        frameless=False,
        easy_drag=False,
        background_color="#020B18",
    )
    _WINDOW_REF = window
    icon_path = os.path.abspath(os.path.join("frontend", "public", "buggy-icon.ico"))
    if os.path.exists(icon_path):
        webview.start(debug=False, icon=icon_path)
    else:
        webview.start(debug=False)


if __name__ == "__main__":
    main()
