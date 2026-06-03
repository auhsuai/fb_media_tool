let lastDetectedVideos = {};

// 1. Smart Sniffer: Lọc lấy link "xịn" nhất
chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
        const url = details.url;
        const tabId = details.tabId;

        // Ưu tiên 1: Các file Playlist (Manifest) - Đây là linh hồn của video
        if (url.includes('.mpd') || url.includes('.m3u8')) {
            saveVideo(tabId, url, true); // True = Ưu tiên cao nhất, không cho ghi đè
            return;
        }

        // Ưu tiên 2: Các file MP4 lớn (không phải segment)
        if (url.includes('.mp4') && !url.includes('bytestart=')) {
            saveVideo(tabId, url, false);
        }
    },
    { urls: ["<all_urls>"] }
);

function saveVideo(tabId, url, priority) {
    const key = `tab_${tabId}`;
    chrome.storage.local.get([key], (result) => {
        if (!result[key] || priority) {
            const data = {};
            data[key] = url;
            chrome.storage.local.set(data);
        }
    });
}

// 2. Security Bypass: Cấu hình quy tắc xóa Referer
const RULE_ID = 1;
chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [RULE_ID],
    addRules: [{
        id: RULE_ID,
        priority: 1,
        action: {
            type: "modifyHeaders",
            requestHeaders: [
                { header: "referer", operation: "remove" },
                { header: "origin", operation: "remove" }
            ]
        },
        condition: {
            urlFilter: "fbcdn.net",
            resourceTypes: ["xmlhttprequest", "media"],
            excludedInitiatorDomains: ["facebook.com"]
        }
    }]
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'openPlayer') {
        const playerUrl = chrome.runtime.getURL('pages/player.html') + 
            `?src=${encodeURIComponent(request.url)}&title=${encodeURIComponent(request.title)}`;
        chrome.tabs.create({ url: playerUrl });
    }
    
    if (request.action === 'getLastVideo') {
        const key = `tab_${sender.tab.id}`;
        chrome.storage.local.get([key], (result) => {
            sendResponse({ url: result[key] });
        });
        return true;
    }

    if (request.action === 'downloadVideo') {
        chrome.downloads.download({
            url: request.url,
            filename: `fb_pro_download_${Date.now()}.mp4`,
            saveAs: true
        });
    }
});
