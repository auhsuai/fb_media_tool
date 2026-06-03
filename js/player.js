async function initPlayer() {
    const video = document.getElementById('main-video');
    const downloadBtn = document.getElementById('download-btn');
    const videoTitle = document.getElementById('video-title');

    const urlParams = new URLSearchParams(window.location.search);
    const videoUrl = urlParams.get('src');
    const title = urlParams.get('title') || 'Facebook Video';

    if (!videoUrl) return;

    videoTitle.textContent = title;

    // Cài đặt Shaka Player
    shaka.polyfill.installAll();
    if (shaka.Player.isBrowserSupported()) {
        const player = new shaka.Player(video);
        
        // Xử lý lỗi
        player.addEventListener('error', (event) => console.error('Error code', event.detail.code, 'object', event.detail));

        try {
            // Thử load bằng Shaka (Dành cho DASH/HLS)
            if (videoUrl.includes('.mpd') || videoUrl.includes('.m3u8')) {
                await player.load(videoUrl);
                console.log('Video loaded using Shaka Player (DASH/HLS)');
            } else {
                // Link MP4 thường
                video.src = videoUrl;
            }
        } catch (e) {
            console.error('Shaka load failed, falling back to native video tag', e);
            video.src = videoUrl;
        }
    } else {
        video.src = videoUrl;
    }

    downloadBtn.addEventListener('click', () => {
        chrome.downloads.download({
            url: videoUrl,
            filename: `fb_media_pro_${Date.now()}.mp4`,
            saveAs: true
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'f') {
            if (!document.fullscreenElement) video.requestFullscreen();
            else document.exitFullscreen();
        }
    });
}

document.addEventListener('DOMContentLoaded', initPlayer);
