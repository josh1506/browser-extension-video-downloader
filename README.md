# Video Scanner Downloader

A Browser extension that scans the current browser tab for video sources and downloads selected videos as MP4 using a local `yt-dlp` helper.

The extension can detect common video URLs such as:

- `.m3u8` / HLS streams
- `.mp4`
- `.webm`
- `.mov`

For protected videos that require login/session access, the extension sends browser session details such as cookies, referer, origin, user-agent, and authorization headers to the local helper so `yt-dlp` can download the file using your current authenticated browser session.

> Use this only for videos you own or have permission to download. This tool does not bypass DRM.

---

## Features

- Scan the current Edge tab for video sources
- Detect direct videos and HLS `.m3u8` streams
- Download selected videos as MP4
- Supports authenticated video links using browser cookies and headers
- Saves downloaded files to the Windows Downloads folder
- Modern popup UI
- Works with Microsoft Edge using Native Messaging

---

## Folder Structure

```txt
C:\VideoScannerExtension
│
├─ manifest.json
├─ popup.html
├─ popup.js
├─ content.js
├─ background.js
└─ icon.png

C:\VideoDownloaderHelper
│
├─ helper.py
├─ helper.bat
└─ com.videoscanner.downloader.json
```

---

## Requirements

Install these first:

- Microsoft Edge
- Python
- yt-dlp
- FFmpeg

### Install yt-dlp and FFmpeg

Open CMD and run:

```cmd
winget install yt-dlp.yt-dlp
winget install Gyan.FFmpeg
```

Check installation:

```cmd
yt-dlp --version
ffmpeg -version
py --version
```

---

## Extension Installation

1. Open Microsoft Edge.
2. Go to:

```txt
edge://extensions/
```

3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select:

```txt
C:\VideoScannerExtension
```

6. Copy your extension ID from the extension card.

Example:

```txt
mjgiafnfmldpeonbnnenmnctbgnlbcja
```

---

## Native Helper Setup

Open:

```txt
C:\VideoDownloaderHelper\com.videoscanner.downloader.json
```

Make sure the `allowed_origins` value uses your real extension ID:

```json
{
  "name": "com.videoscanner.downloader",
  "description": "Video Scanner Native Downloader",
  "path": "C:\\Windows\\System32\\cmd.exe",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://YOUR_EXTENSION_ID_HERE/"
  ],
  "args": [
    "/c",
    "C:\\VideoDownloaderHelper\\helper.bat"
  ]
}
```

Example:

```json
{
  "name": "com.videoscanner.downloader",
  "description": "Video Scanner Native Downloader",
  "path": "C:\\Windows\\System32\\cmd.exe",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://mjgiafnfmldpeonbnnenmnctbgnlbcja/"
  ],
  "args": [
    "/c",
    "C:\\VideoDownloaderHelper\\helper.bat"
  ]
}
```

---

## Register Native Messaging Host

Open CMD and run:

```cmd
reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.videoscanner.downloader" /ve /t REG_SZ /d "C:\VideoDownloaderHelper\com.videoscanner.downloader.json" /f
```

Verify registration:

```cmd
reg query "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.videoscanner.downloader"
```

Expected result:

```txt
(Default)    REG_SZ    C:\VideoDownloaderHelper\com.videoscanner.downloader.json
```

If needed, also register it under the Chrome native messaging path:

```cmd
reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.videoscanner.downloader" /ve /t REG_SZ /d "C:\VideoDownloaderHelper\com.videoscanner.downloader.json" /f
```

---

## Restart Edge

After registering the native host, fully restart Edge.

Open CMD and run:

```cmd
taskkill /F /IM msedge.exe
```

Then open Edge again.

Go back to:

```txt
edge://extensions/
```

Click **Reload** on the extension.

---

## How to Use

1. Log in to the website that contains the video.
2. Open the video page.
3. Play the video first.
4. Click the **Video Scanner Downloader** extension.
5. Click **Scan Videos**.
6. Choose the detected video source.
7. Click **Download MP4**.
8. A CMD window will open and `yt-dlp` will download the video.
9. The file will be saved in:

```txt
C:\Users\YOUR_NAME\Downloads
```

---

## How It Works

The extension scans the current page and network requests for video sources.

When you click **Download MP4**, it sends the selected video URL to the local native helper.

The helper runs `yt-dlp` with:

- Video URL
- Browser cookies
- Referer
- Origin
- User-Agent
- Authorization header, when available

Then `yt-dlp` downloads and converts/remuxes the video to MP4.

---

## Common Errors

### `Specified native messaging host not found.`

This means Edge cannot find the native helper registration.

Fix:

1. Check this file exists:

```txt
C:\VideoDownloaderHelper\com.videoscanner.downloader.json
```

2. Re-register the helper:

```cmd
reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.videoscanner.downloader" /ve /t REG_SZ /d "C:\VideoDownloaderHelper\com.videoscanner.downloader.json" /f
```

3. Restart Edge:

```cmd
taskkill /F /IM msedge.exe
```

4. Open Edge and reload the extension.

---

### `Native helper error. Check setup.`

Check these:

- `helper.py` exists
- `helper.bat` exists
- Python is installed
- `yt-dlp` is installed
- `ffmpeg` is installed
- Native host JSON uses the correct extension ID
- Registry path points to the correct JSON file

---

### Video detected but download fails

Possible reasons:

- The video URL expired
- The video needs fresh cookies
- The stream uses DRM
- The stream requires special headers not captured
- The website blocks external downloaders
- The m3u8 link is only valid for a short time

Try:

1. Refresh the page.
2. Play the video again.
3. Click **Scan Videos**.
4. Click **Download MP4** quickly.

---

## Limitations

This tool does not bypass:

- DRM
- Encrypted protected streams
- Device/browser fingerprint checks
- Videos you do not have permission to access
- Private videos from accounts you are not logged into

It works best when the browser can already play the video and the video stream is accessible through standard authenticated HTTP requests.

---

## Notes

If a site uses short-lived token links, download immediately after scanning.

If the download fails, copy the last 10–20 lines from the `yt-dlp` CMD window and debug from there.
