import sys
import json
import struct
import subprocess
import os
import re
from datetime import datetime


def read_message():
    raw_length = sys.stdin.buffer.read(4)

    if len(raw_length) == 0:
        sys.exit(0)

    message_length = struct.unpack("@I", raw_length)[0]
    message = sys.stdin.buffer.read(message_length).decode("utf-8")

    return json.loads(message)


def send_message(message):
    encoded_message = json.dumps(message).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("@I", len(encoded_message)))
    sys.stdout.buffer.write(encoded_message)
    sys.stdout.buffer.flush()


def clean_filename(filename):
    filename = filename or "video"
    filename = re.sub(r'[\\/:*?"<>|]', "", filename)
    filename = re.sub(r"\s+", " ", filename)
    filename = filename.strip()

    return filename or "video"


def main():
    try:
        message = read_message()

        url = message.get("url")
        filename = clean_filename(message.get("filename", "video"))
        headers = message.get("headers", {}) or {}
        page_url = message.get("pageUrl", "")

        if not url:
            send_message({"ok": False, "message": "No URL received."})
            return

        downloads_folder = os.path.join(os.path.expanduser("~"), "Downloads")
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_template = os.path.join(
            downloads_folder, f"{filename}_{timestamp}.%(ext)s"
        )

        command = [
            "yt-dlp",
            "--merge-output-format",
            "mp4",
            "--recode-video",
            "mp4",
            "--no-part",
            "--force-overwrites",
            "-o",
            output_template,
        ]

        user_agent = headers.get("user-agent")
        referer = headers.get("referer") or page_url
        origin = headers.get("origin")
        authorization = headers.get("authorization")
        cookie = headers.get("cookie")

        if user_agent:
            command.extend(["--user-agent", user_agent])

        if referer:
            command.extend(["--referer", referer])

        if origin:
            command.extend(["--add-header", f"Origin: {origin}"])

        if authorization:
            command.extend(["--add-header", f"Authorization: {authorization}"])

        if cookie:
            command.extend(["--add-header", f"Cookie: {cookie}"])

        command.append(url)

        subprocess.Popen(command, creationflags=subprocess.CREATE_NEW_CONSOLE)

        send_message(
            {
                "ok": True,
                "message": "MP4 download started with auth headers.",
                "output": output_template,
            }
        )

    except Exception as error:
        send_message({"ok": False, "message": str(error)})


if __name__ == "__main__":
    main()
