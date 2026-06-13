const scanBtn = document.getElementById("scanBtn");
const statusText = document.getElementById("status");
const videoList = document.getElementById("videoList");

let currentTabUrl = "";

scanBtn.addEventListener("click", async () => {
  statusText.textContent = "Scanning current tab...";
  videoList.innerHTML = "";

  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  currentTabUrl = tab.url || "";

  let domVideos = [];

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: "SCAN_VIDEOS"
    });

    domVideos = response?.videos || [];
  } catch (error) {
    console.log("DOM scan failed:", error);
  }

  const streamResponse = await chrome.runtime.sendMessage({
    action: "GET_DETECTED_STREAMS",
    tabId: tab.id
  });

  const networkStreams = streamResponse?.streams || [];

  const allSources = [];

  domVideos.forEach(video => {
    video.sources.forEach(source => {
      allSources.push({
        title: video.title || tab.title || "video",
        url: source.url,
        type: source.type || getTypeFromUrl(source.url),
        quality: source.quality || "Detected Video",
        pageUrl: tab.url
      });
    });
  });

  networkStreams.forEach(stream => {
    allSources.push({
      title: tab.title || "video",
      url: stream.url,
      type: stream.type || getTypeFromUrl(stream.url),
      quality: stream.type || "Detected Video",
      pageUrl: tab.url
    });
  });

  const uniqueSources = removeDuplicateUrls(allSources);

  if (uniqueSources.length === 0) {
    statusText.textContent = "No video found. Play the video first, then scan again.";

    videoList.innerHTML = `
      <div class="empty-state">
        No video source detected yet.<br>
        Try playing the video, refreshing the page, then scanning again.
      </div>
    `;

    return;
  }

  statusText.textContent = `Found ${uniqueSources.length} video source(s). Choose one to download as MP4.`;
  renderSources(uniqueSources);
});

function renderSources(sources) {
  videoList.innerHTML = "";

  sources.forEach((source, index) => {
    const type = getTypeFromUrl(source.url);

    const card = document.createElement("div");
    card.className = "video-card";

    const title = document.createElement("div");
    title.className = "video-title";
    title.textContent = source.title || `Video ${index + 1}`;

    const meta = document.createElement("div");
    meta.className = "video-meta";

    const typeBadge = document.createElement("span");
    typeBadge.className = `badge ${type.includes("m3u8") ? "hls" : "direct"}`;
    typeBadge.textContent = type;

    const mp4Badge = document.createElement("span");
    mp4Badge.className = "badge";
    mp4Badge.textContent = "Output: MP4";

    meta.appendChild(typeBadge);
    meta.appendChild(mp4Badge);

    const url = document.createElement("div");
    url.className = "video-url";
    url.textContent = source.url;

    const actionRow = document.createElement("div");
    actionRow.className = "action-row";

    const button = document.createElement("button");
    button.className = "action-btn";
    button.textContent = "Download MP4";

    button.addEventListener("click", () => {
      const filename = cleanFilename(source.title || `video-${index + 1}`);

      statusText.textContent = "Starting MP4 download...";

      chrome.runtime.sendMessage({
        action: "DOWNLOAD_AS_MP4",
        url: source.url,
        filename: filename,
        pageUrl: source.pageUrl || currentTabUrl || ""
      }, (response) => {
        if (chrome.runtime.lastError) {
          statusText.textContent = "Native helper error. Check setup.";
          console.error(chrome.runtime.lastError.message);
          return;
        }

        if (response?.ok) {
          statusText.textContent = "Download started. Check your Downloads folder.";
        } else {
          statusText.textContent = response?.message || "Download failed.";
        }
      });
    });

    actionRow.appendChild(button);

    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(url);
    card.appendChild(actionRow);

    videoList.appendChild(card);
  });
}

function removeDuplicateUrls(items) {
  const seen = new Set();

  return items.filter(item => {
    if (!item.url) return false;

    if (seen.has(item.url)) return false;

    seen.add(item.url);
    return true;
  });
}

function cleanFilename(name) {
  const cleaned = name
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .substring(0, 90);

  return cleaned || "video";
}

function getTypeFromUrl(url) {
  const lowerUrl = url.toLowerCase();

  if (lowerUrl.includes(".m3u8")) return "HLS / m3u8";
  if (lowerUrl.includes(".mp4")) return "MP4";
  if (lowerUrl.includes(".webm")) return "WEBM";
  if (lowerUrl.includes(".mov")) return "MOV";

  return "Video";
}