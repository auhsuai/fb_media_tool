document.addEventListener('DOMContentLoaded', () => {
    const shortcutInput = document.getElementById('shortcutKey');
    const pipInput = document.getElementById('pipKey');
    const loopInput = document.getElementById('loopKey');
    const seekInput = document.getElementById('seekStep');
    const speedSelect = document.getElementById('slideSpeed');
    const volInput = document.getElementById('volStep');
    const saveBtn = document.getElementById('saveBtn');

    // Tải cài đặt hiện tại
    chrome.storage.local.get({
        shortcutKey: 'c',
        pipKey: 'p',
        loopKey: 'l',
        seekStep: 5,
        slideSpeed: 200,
        volStep: 10
    }, (settings) => {
        shortcutInput.value = settings.shortcutKey.toUpperCase();
        pipInput.value = settings.pipKey.toUpperCase();
        loopInput.value = settings.loopKey.toUpperCase();
        seekInput.value = settings.seekStep;
        speedSelect.value = settings.slideSpeed;
        volInput.value = settings.volStep;
    });

    // Lưu cài đặt
    saveBtn.addEventListener('click', () => {
        const settings = {
            shortcutKey: shortcutInput.value.toLowerCase() || 'c',
            pipKey: pipInput.value.toLowerCase() || 'p',
            loopKey: loopInput.value.toLowerCase() || 'l',
            seekStep: parseInt(seekInput.value) || 5,
            slideSpeed: parseInt(speedSelect.value) || 200,
            volStep: parseInt(volInput.value) || 10
        };

        chrome.storage.local.set(settings, () => {
            saveBtn.textContent = 'Đã lưu thay đổi';
            saveBtn.style.background = '#31A24C';
            setTimeout(() => {
                saveBtn.textContent = 'Lưu thay đổi';
                saveBtn.style.background = '#0866FF';
            }, 1500);
        });
    });
});
