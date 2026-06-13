chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "SCAN_VIDEOS") {
    const videos = scanVideos();
    sendResponse({ videos });
  }
});

function scanVideos() {
  const results = [];
  const videoElements = document.querySelectorAll("video");

  videoElements.forEach((video, index) => {
    const sources = [];

    if (video.currentSrc) {
      sources.push({
        url: video.currentSrc,
        quality: "Current Source",
        type: getFileType(video.currentSrc)
      });
    }

    if (video.src) {
      sources.push({
        url: video.src,
        quality: "Video Source",
        type: getFileType(video.src)
      });
    }

    const sourceTags = video.querySelectorAll("source");

    sourceTags.forEach((source) => {
      if (source.src) {
        sources.push({
          url: source.src,
          quality: getQualityFromSource(source),
          type: source.type || getFileType(source.src)
        });
      }
    });

    const cleanSources = removeDuplicates(sources)
      .filter(source => isSupportedVideoUrl(source.url));

    if (cleanSources.length > 0) {
      results.push({
        title: getVideoTitle(index),
        url: cleanSources[0].url,
        sources: cleanSources
      });
    }
  });

  return results;
}

function getVideoTitle(index) {
  const ogTitle = document.querySelector("meta[property='og:title']")?.content;
  const twitterTitle = document.querySelector("meta[name='twitter:title']")?.content;
  const pageTitle = document.title;

  return ogTitle || twitterTitle || pageTitle || `video-${index + 1}`;
}

function getQualityFromSource(source) {
  return (
    source.getAttribute("label") ||
    source.getAttribute("data-quality") ||
    source.getAttribute("res") ||
    source.getAttribute("size") ||
    source.type ||
    "Unknown Quality"
  );
}

function getFileType(url) {
  const lowerUrl = url.toLowerCase();

  if (lowerUrl.includes(".mp4")) return "MP4";
  if (lowerUrl.includes(".webm")) return "WEBM";
  if (lowerUrl.includes(".mov")) return "MOV";
  if (lowerUrl.includes(".m3u8")) return "HLS / m3u8";

  return "Video";
}

function isSupportedVideoUrl(url) {
  if (!url) return false;

  const lowerUrl = url.toLowerCase();

  if (lowerUrl.startsWith("blob:")) return false;

  return (
    lowerUrl.includes(".mp4") ||
    lowerUrl.includes(".webm") ||
    lowerUrl.includes(".mov") ||
    lowerUrl.includes(".m3u8")
  );
}

function removeDuplicates(sources) {
  const seen = new Set();

  return sources.filter(source => {
    if (seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  });
}