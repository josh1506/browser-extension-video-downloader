const detectedStreams = {};
const capturedHeaders = {};

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    delete detectedStreams[tabId];

    for (const key of Object.keys(capturedHeaders)) {
      delete capturedHeaders[key];
    }
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  delete detectedStreams[tabId];
});

chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    const url = details.url;

    if (!url) return;

    const lowerUrl = url.toLowerCase();

    const isVideoRequest =
      lowerUrl.includes(".m3u8") ||
      lowerUrl.includes(".mp4") ||
      lowerUrl.includes(".webm") ||
      lowerUrl.includes(".mov") ||
      lowerUrl.includes(".ts") ||
      lowerUrl.includes(".m4s");

    if (!isVideoRequest) return;

    const tabId = details.tabId;

    if (tabId < 0) return;

    const headers = {};

    for (const header of details.requestHeaders || []) {
      const name = header.name.toLowerCase();

      if (
        name === "user-agent" ||
        name === "referer" ||
        name === "origin" ||
        name === "authorization" ||
        name === "cookie"
      ) {
        headers[name] = header.value;
      }
    }

    capturedHeaders[url] = headers;
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders", "extraHeaders"]
);

chrome.webRequest.onCompleted.addListener(
  (details) => {
    const url = details.url;

    if (!url) return;

    const lowerUrl = url.toLowerCase();

    const isVideo =
      lowerUrl.includes(".mp4") ||
      lowerUrl.includes(".webm") ||
      lowerUrl.includes(".mov") ||
      lowerUrl.includes(".m3u8");

    if (!isVideo) return;

    const tabId = details.tabId;

    if (tabId < 0) return;

    if (!detectedStreams[tabId]) {
      detectedStreams[tabId] = [];
    }

    if (!detectedStreams[tabId].some(item => item.url === url)) {
      detectedStreams[tabId].push({
        url,
        type: getType(url),
        time: Date.now()
      });
    }
  },
  { urls: ["<all_urls>"] }
);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "CLEAR_DETECTED_STREAMS") {
    const tabId = request.tabId;

    if (tabId !== undefined && detectedStreams[tabId]) {
      delete detectedStreams[tabId];
    }

    // Also clear old captured headers so old m3u8 headers are not reused.
    for (const key of Object.keys(capturedHeaders)) {
      delete capturedHeaders[key];
    }

    sendResponse({
      ok: true,
      message: "Old detected streams cleared."
    });

    return true;
  }

  if (request.action === "GET_DETECTED_STREAMS") {
    const tabId = request.tabId;
    const streams = detectedStreams[tabId] || [];

    // Only return fresh streams from the last 5 minutes.
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;

    const freshStreams = streams.filter(stream => {
      return stream.time >= fiveMinutesAgo;
    });

    sendResponse({
      streams: freshStreams
    });

    return true;
  }

  if (request.action === "DOWNLOAD_AS_MP4") {
    handleDownloadAsMp4(request)
      .then(sendResponse)
      .catch(error => {
        sendResponse({
          ok: false,
          message: error.message
        });
      });

    return true;
  }
});

async function handleDownloadAsMp4(request) {
  const videoUrl = request.url;
  const pageUrl = request.pageUrl;
  const filename = request.filename || "video";

  const headers = capturedHeaders[videoUrl] || {};

  if (!headers.referer && pageUrl) {
    headers.referer = pageUrl;
  }

  if (!headers.origin && pageUrl) {
    try {
      headers.origin = new URL(pageUrl).origin;
    } catch (error) {
      console.log("Origin parse failed:", error);
    }
  }

  const cookieHeader = await getCookieHeader(videoUrl);

  if (cookieHeader && !headers.cookie) {
    headers.cookie = cookieHeader;
  }

  return await chrome.runtime.sendNativeMessage(
    "com.videoscanner.downloader",
    {
      url: videoUrl,
      filename,
      pageUrl,
      headers
    }
  );
}

async function getCookieHeader(url) {
  try {
    const cookies = await chrome.cookies.getAll({ url });

    if (!cookies || cookies.length === 0) {
      return "";
    }

    return cookies
      .map(cookie => `${cookie.name}=${cookie.value}`)
      .join("; ");
  } catch (error) {
    console.log("Cookie read failed:", error);
    return "";
  }
}

function getType(url) {
  const lowerUrl = url.toLowerCase();

  if (lowerUrl.includes(".m3u8")) return "HLS / m3u8";
  if (lowerUrl.includes(".mp4")) return "MP4";
  if (lowerUrl.includes(".webm")) return "WEBM";
  if (lowerUrl.includes(".mov")) return "MOV";

  return "Video";
}