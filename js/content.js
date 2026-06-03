(function () {
    const TAG = '[FB Media Pro]';
    let originalParent = null;
    let originalNextSibling = null;
    let activeVideo = null;
    let overlay = null;
    let customSeekbar = null;
    let seekProgress = null;
    let hideTimeout = null;
    let isCinema = false;
    let isSwapping = false;
    let currentSpeed = 1;
    let isLooping = true;
    const speeds = [0.1, 0.25, 0.5, 1, 1.25, 1.5, 2, 5];

    const expandIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;
    const shrinkIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;
    const volIconOn = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
    const volIconOff = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="21" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="21" y2="15"></line></svg>`;
    const loopIconOn = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`;
    const loopIconOff = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path><line x1="9" y1="9" x2="15" y2="15" stroke-width="2.5"></line><line x1="15" y1="9" x2="9" y2="15" stroke-width="2.5"></line></svg>`;

    function updateLoopButtons() {
        document.querySelectorAll('.fmp-loop-btn').forEach(btn => {
            btn.innerHTML = isLooping ? loopIconOn : loopIconOff;
        });
    }

    let settings = {
        shortcutKey: 'c',
        pipKey: 'p',
        loopKey: 'l',
        seekStep: 5,
        slideSpeed: 200,
        volStep: 10
    };

    function loadSettings() {
        chrome.storage.local.get(settings, (items) => {
            if (items.slideSpeed < 200) items.slideSpeed = 200;
            settings = items;
        });
    }
    loadSettings();

    chrome.storage.onChanged.addListener((changes) => {
        for (let [key, { newValue }] of Object.entries(changes)) {
            if (key === 'slideSpeed' && newValue < 200) newValue = 200;
            settings[key] = newValue;
        }
    });

    function showIndicator(text) {
        let ind = document.getElementById('fmp-indicator');
        if (!ind) {
            ind = document.createElement('div');
            ind.id = 'fmp-indicator';
            ind.style.cssText = `
                position: fixed; top: 50%; left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(0,0,0,0.7); color: white;
                padding: 15px 25px; border-radius: 30px;
                font-size: 20px; font-weight: bold;
                z-index: 2147483649; transition: opacity 0.3s;
                pointer-events: none;
            `;
        }
        
        const container = (isCinema && overlay) ? overlay : document.body;
        if (ind.parentNode !== container) {
            container.appendChild(ind);
        }

        ind.textContent = text;
        ind.style.opacity = '1';
        clearTimeout(ind._timer);
        ind._timer = setTimeout(() => ind.style.opacity = '0', 1000);
    }

    function swapVideo(newVideo) {
        if (!isCinema || activeVideo === newVideo || isSwapping) return;
        isSwapping = true;
        const oldVideo = activeVideo;
        const oldParent = originalParent;
        const oldNext = originalNextSibling;

        newVideo._oldStyle = newVideo.style.cssText;
        newVideo.controls = false;
        newVideo.style.cssText = `
            width: 100vw !important; height: 100vh !important;
            object-fit: contain !important; background: #000 !important;
            position: absolute !important; top: 100% !important; left: 0 !important;
            transition: top ${settings.slideSpeed}ms cubic-bezier(0.45, 0.05, 0.55, 0.95) !important;
            z-index: 2147483646 !important;
            pointer-events: none !important;
        `;

        if (oldVideo) {
            oldVideo.style.transition = `top ${settings.slideSpeed}ms cubic-bezier(0.45, 0.05, 0.55, 0.95)`;
            oldVideo.style.position = 'absolute';
            oldVideo.style.top = '0';
        }

        overlay.appendChild(newVideo);
        setTimeout(() => {
            newVideo.style.top = '0';
            if (oldVideo) oldVideo.style.top = '-100%';
        }, 50);

        setTimeout(() => {
            if (oldVideo) {
                oldVideo.removeEventListener('timeupdate', oldVideo._timeSync);
                oldVideo.style.cssText = oldVideo._oldStyle || '';
                if (oldNext) oldParent.insertBefore(oldVideo, oldNext);
                else oldParent.appendChild(oldVideo);
                oldVideo.pause();
            }
            activeVideo = newVideo;
            originalParent = newVideo.parentNode;
            originalNextSibling = newVideo.nextSibling;
            const timeSync = () => {
                const percent = (activeVideo.currentTime / activeVideo.duration) * 100;
                if (seekProgress) seekProgress.style.width = percent + '%';
            };
            activeVideo.addEventListener('timeupdate', timeSync);
            activeVideo._timeSync = timeSync;
            isSwapping = false;
        }, settings.slideSpeed + 50);
    }

    function createCinemaOverlay(video) {
        if (isCinema) return;
        isCinema = true;
        activeVideo = video;
        originalParent = video.parentNode;
        originalNextSibling = video.nextSibling;

        overlay = document.createElement('div');
        overlay.id = 'fmp-cinema-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0;
            width: 100vw; height: 100vh;
            background: #000; z-index: 2147483647;
            display: flex; align-items: center; justify-content: center;
            overflow: hidden; cursor: none;
        `;

        customSeekbar = document.createElement('div');
        customSeekbar.style.cssText = `
            position: absolute; bottom: 0; left: 0;
            width: 100%; height: 0px;
            background: rgba(100, 100, 100, 0.3);
            cursor: pointer; z-index: 2147483649;
            opacity: 0; transition: opacity 0.5s ease, height 0.3s ease;
        `;
        seekProgress = document.createElement('div');
        seekProgress.style.cssText = `width: 0%; height: 100%; background: rgba(200, 200, 200, 0.8);`;
        customSeekbar.appendChild(seekProgress);
        overlay.appendChild(customSeekbar);

        customSeekbar.onclick = (e) => {
            e.stopPropagation();
            const rect = customSeekbar.getBoundingClientRect();
            const pos = (e.clientX - rect.left) / rect.width;
            activeVideo.currentTime = pos * activeVideo.duration;
        };

        const timeSync = () => {
            const percent = (activeVideo.currentTime / activeVideo.duration) * 100;
            if (seekProgress) seekProgress.style.width = percent + '%';
        };
        video.addEventListener('timeupdate', timeSync);
        video._timeSync = timeSync;

        video.controls = false;
        video._oldStyle = video.style.cssText;
        video.style.cssText = `
            width: 100vw !important; height: 100vh !important;
            object-fit: contain !important; background: #000 !important;
            position: absolute !important; top: 0 !important; left: 0 !important;
            pointer-events: none !important;
        `;
        overlay.appendChild(video);

        let shrinkBtn = document.createElement('div');
        shrinkBtn.className = 'fmp-fs-btn fmp-shrink-btn';
        shrinkBtn.innerHTML = shrinkIcon;
        shrinkBtn.onclick = (e) => {
            e.stopPropagation();
            exitCinemaMode();
        };
        overlay.appendChild(shrinkBtn);

        let speedBtn = document.createElement('div');
        speedBtn.className = 'fmp-fs-btn fmp-speed-btn';
        speedBtn.style.right = '74px';
        speedBtn.textContent = currentSpeed + 'x';
        speedBtn.onclick = (e) => {
            e.stopPropagation();
            let idx = speeds.indexOf(currentSpeed);
            currentSpeed = speeds[(idx + 1) % speeds.length];
            activeVideo.playbackRate = currentSpeed;
            speedBtn.textContent = currentSpeed + 'x';
        };
        overlay.appendChild(speedBtn);

        let loopBtn = document.createElement('div');
        loopBtn.className = 'fmp-fs-btn fmp-loop-btn';
        loopBtn.style.right = '124px';
        loopBtn.innerHTML = isLooping ? loopIconOn : loopIconOff;
        loopBtn.onclick = (e) => {
            e.stopPropagation();
            isLooping = !isLooping;
            updateLoopButtons();
        };
        overlay.appendChild(loopBtn);

        let volContainer = document.createElement('div');
        volContainer.className = 'fmp-vol-container fmp-cinema-vol';
        let volBtn = document.createElement('button');
        volBtn.className = 'fmp-vol-btn';
        volBtn.innerHTML = activeVideo.muted || activeVideo.volume === 0 ? volIconOff : volIconOn;
        let volSlider = document.createElement('input');
        volSlider.type = 'range';
        volSlider.className = 'fmp-vol-slider';
        volSlider.min = 0; volSlider.max = 1; volSlider.step = 0.01;
        volSlider.value = activeVideo.muted ? 0 : activeVideo.volume;

        activeVideo._fmpMuted = activeVideo.muted;
        activeVideo._fmpVolume = activeVideo.volume;

        volBtn.onclick = (e) => {
            e.stopPropagation();
            const newMuted = !activeVideo.muted;
            let newVol = activeVideo.volume;
            if (!newMuted && newVol === 0) newVol = 1;

            activeVideo._fmpMuted = newMuted;
            activeVideo._fmpVolume = newVol;
            activeVideo.muted = newMuted;
            activeVideo.volume = newVol;
        };
        volSlider.oninput = (e) => {
            e.stopPropagation();
            activeVideo._fmpMuted = false;
            activeVideo._fmpVolume = e.target.value;
            activeVideo.muted = false;
            activeVideo.volume = e.target.value;
        };
        volSlider.onclick = (e) => e.stopPropagation();

        volContainer.appendChild(volBtn);
        volContainer.appendChild(volSlider);
        overlay.appendChild(volContainer);

        const volSync = () => {
            if (activeVideo.muted !== activeVideo._fmpMuted || activeVideo.volume !== activeVideo._fmpVolume) {
                // Chặn Facebook tự động đổi âm lượng khi play/pause
                activeVideo.muted = activeVideo._fmpMuted;
                activeVideo.volume = activeVideo._fmpVolume;
                return;
            }
            volSlider.value = activeVideo.muted ? 0 : activeVideo.volume;
            volBtn.innerHTML = activeVideo.muted || activeVideo.volume === 0 ? volIconOff : volIconOn;
        };
        video.addEventListener('volumechange', volSync);
        video._volSync = volSync;

        document.body.appendChild(overlay);

        if (overlay.requestFullscreen) overlay.requestFullscreen();

        overlay.onclick = () => {
            if (activeVideo.paused) activeVideo.play();
            else activeVideo.pause();
        };

        overlay.onmousemove = () => {
            overlay.style.cursor = 'default';
            customSeekbar.style.opacity = '1';
            customSeekbar.style.height = '8px';
            shrinkBtn.style.opacity = '1';
            speedBtn.style.opacity = '1';
            loopBtn.style.opacity = '1';
            volContainer.style.opacity = '1';
            clearTimeout(hideTimeout);
            hideTimeout = setTimeout(() => {
                if (overlay && !volContainer.matches(':hover')) {
                    overlay.style.cursor = 'none';
                    customSeekbar.style.opacity = '0';
                    customSeekbar.style.height = '0px';
                    shrinkBtn.style.opacity = '0';
                    speedBtn.style.opacity = '0';
                    loopBtn.style.opacity = '0';
                    volContainer.style.opacity = '0';
                }
            }, 2000);
        };
    }

    function exitCinemaMode() {
        if (!overlay || !activeVideo) return;
        if (document.fullscreenElement) document.exitFullscreen();
        activeVideo.removeEventListener('timeupdate', activeVideo._timeSync);
        if (activeVideo._volSync) {
            activeVideo.removeEventListener('volumechange', activeVideo._volSync);
        }
        activeVideo.style.cssText = activeVideo._oldStyle || '';
        if (originalNextSibling) originalParent.insertBefore(activeVideo, originalNextSibling);
        else originalParent.appendChild(activeVideo);
        activeVideo.pause();
        overlay.remove();
        overlay = null;
        isCinema = false;
        isSwapping = false;
    }

    function scan() {
        document.querySelectorAll('video:not(.fmp-monitored)').forEach(v => {
            v.classList.add('fmp-monitored');

            const parent = v.parentElement;
            if (parent) {
                parent.classList.add('fmp-video-wrapper');

                const btn = document.createElement('div');
                btn.className = 'fmp-fs-btn fmp-expand-btn';
                btn.innerHTML = expandIcon;
                btn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    createCinemaOverlay(v);
                };
                parent.appendChild(btn);

                const speedBtn = document.createElement('div');
                speedBtn.className = 'fmp-fs-btn fmp-speed-btn';
                speedBtn.style.right = '74px';
                speedBtn.textContent = currentSpeed + 'x';
                speedBtn.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    let idx = speeds.indexOf(currentSpeed);
                    currentSpeed = speeds[(idx + 1) % speeds.length];
                    v.playbackRate = currentSpeed;
                    speedBtn.textContent = currentSpeed + 'x';
                };
                v.addEventListener('ratechange', () => {
                    if (v.playbackRate !== currentSpeed && speeds.includes(v.playbackRate)) {
                        currentSpeed = v.playbackRate;
                    }
                    speedBtn.textContent = v.playbackRate + 'x';
                });
                parent.appendChild(speedBtn);

                const loopBtn = document.createElement('div');
                loopBtn.className = 'fmp-fs-btn fmp-loop-btn';
                loopBtn.style.right = '124px';
                loopBtn.innerHTML = isLooping ? loopIconOn : loopIconOff;
                loopBtn.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    isLooping = !isLooping;
                    updateLoopButtons();
                };
                parent.appendChild(loopBtn);
            }

            v.addEventListener('timeupdate', () => {
                if (!v.duration) return;
                
                if (isLooping) {
                    if (v.currentTime >= v.duration - 0.2) {
                        v.currentTime = 0;
                        v.play().catch(() => {});
                    }
                } else {
                    if (v.currentTime >= v.duration - 0.2 && !v._hasAutoNexted) {
                        v._hasAutoNexted = true;
                        
                        const executeScroll = () => {
                            window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' });
                            const scrollables = Array.from(document.querySelectorAll('div')).filter(el => {
                                const style = window.getComputedStyle(el);
                                return (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight;
                            });
                            scrollables.forEach(el => el.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' }));
                        };

                        if (document.pictureInPictureElement === v) {
                            v.muted = true; // Tắt tiếng video cũ
                            
                            // HACK: Ghi đè hàm pause() để ngăn Facebook tắt video cũ khi nó trôi khỏi màn hình
                            if (!v._fmpBlockedPause) {
                                v._fmpBlockedPause = v.pause;
                                v.pause = function() {}; // Vô hiệu hóa lệnh pause từ FB
                            }
                            window._fmpActivePiPVideo = v;
                            
                            // Hủy quyền bảo vệ sau 3 giây để tránh lỗi treo video
                            if (window._fmpPipTimeout) clearTimeout(window._fmpPipTimeout);
                            window._fmpPipTimeout = setTimeout(() => {
                                if (window._fmpActivePiPVideo === v) {
                                    if (v._fmpBlockedPause) {
                                        v.pause = v._fmpBlockedPause;
                                        v.pause();
                                        delete v._fmpBlockedPause;
                                    }
                                    window._fmpActivePiPVideo = null;
                                }
                            }, 3000);
                        } else {
                            v.pause();
                        }

                        executeScroll();
                    }
                }
            });

            v.addEventListener('seeked', () => {
                if (v.currentTime < v.duration - 0.5) v._hasAutoNexted = false;
            });

            v.addEventListener('play', () => {
                v._hasAutoNexted = false;
                if (v.playbackRate !== currentSpeed) v.playbackRate = currentSpeed;
                
                // Bàn giao PiP khi video mới bắt đầu chạy
                if (window._fmpActivePiPVideo && window._fmpActivePiPVideo !== v) {
                    const oldVid = window._fmpActivePiPVideo;
                    
                    const restoreOldVid = () => {
                        if (oldVid._fmpBlockedPause) {
                            oldVid.pause = oldVid._fmpBlockedPause;
                            oldVid.pause();
                            delete oldVid._fmpBlockedPause;
                        }
                        if (window._fmpActivePiPVideo === oldVid) {
                            window._fmpActivePiPVideo = null;
                        }
                    };

                    v.requestPictureInPicture().then(restoreOldVid).catch(restoreOldVid);
                } else if (document.pictureInPictureElement && document.pictureInPictureElement !== v) {
                    v.requestPictureInPicture().catch(() => {});
                }

                if (isCinema && activeVideo !== v && !isSwapping) swapVideo(v);
            });
        });
    }
    setInterval(scan, 2000);

    document.addEventListener('keydown', (e) => {
        const isTyping = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable;
        if (e.altKey && !isTyping) {
            const key = e.key.toLowerCase();
            const codeKey = e.code.replace('Key', '').toLowerCase();

            if (key === settings.shortcutKey || codeKey === settings.shortcutKey) {
                e.preventDefault();
                if (isCinema) exitCinemaMode();
                else {
                    const allVideos = Array.from(document.querySelectorAll('video'));
                    const bestVideo = allVideos.find(v => !v.paused) || allVideos[0];
                    if (bestVideo) createCinemaOverlay(bestVideo);
                }
            } else if (key === settings.pipKey || codeKey === settings.pipKey) {
                e.preventDefault();
                const v = isCinema ? activeVideo : (Array.from(document.querySelectorAll('video')).find(v => !v.paused) || document.querySelector('video'));
                if (v) {
                    if (document.pictureInPictureElement) document.exitPictureInPicture();
                    else v.requestPictureInPicture().then(() => showIndicator('🖼 PiP Mode')).catch(console.error);
                }
            } else if (key === settings.loopKey || codeKey === settings.loopKey) {
                e.preventDefault();
                isLooping = !isLooping;
                updateLoopButtons();
            }
        }
        if (isCinema && activeVideo && !isSwapping) {
            // TUA VIDEO
            if (e.key === 'ArrowRight') { e.preventDefault(); activeVideo.currentTime += settings.seekStep; }
            if (e.key === 'ArrowLeft') { e.preventDefault(); activeVideo.currentTime -= settings.seekStep; }

            // ÂM LƯỢNG (Dùng kèm Shift để không trùng với phím lướt video)
            if (e.shiftKey && e.key === 'ArrowUp') {
                e.preventDefault();
                activeVideo._fmpVolume = Math.min(1, activeVideo.volume + settings.volStep / 100);
                activeVideo._fmpMuted = false;
                activeVideo.muted = false;
                activeVideo.volume = activeVideo._fmpVolume;
                showIndicator(`🔊 ${Math.round(activeVideo.volume * 100)}%`);
            }
            if (e.shiftKey && e.key === 'ArrowDown') {
                e.preventDefault();
                activeVideo._fmpVolume = Math.max(0, activeVideo.volume - settings.volStep / 100);
                activeVideo._fmpMuted = false;
                activeVideo.muted = false;
                activeVideo.volume = activeVideo._fmpVolume;
                showIndicator(`🔉 ${Math.round(activeVideo.volume * 100)}%`);
            }
            if (e.key.toLowerCase() === 'm') {
                e.preventDefault();
                activeVideo._fmpMuted = !activeVideo.muted;
                activeVideo._fmpVolume = activeVideo.volume;
                activeVideo.muted = activeVideo._fmpMuted;
                showIndicator(activeVideo.muted ? '🔇 Muted' : `🔊 ${Math.round(activeVideo.volume * 100)}%`);
            }

            if (e.code === 'Space') { e.preventDefault(); if (activeVideo.paused) activeVideo.play(); else activeVideo.pause(); }
        }
    });

    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && isCinema) exitCinemaMode(); });
})();
