/**
 * Hotel TV Interface - Adaptive HLS Streaming, Smart Preloading & Remote Navigation
 * Target: 32" Polytron Smart TV (1366x768)
 */

(function () {
    'use strict';

    const HLS_SOURCE = 'assets/background/hls/master.m3u8';
    const MP4_FALLBACK = 'assets/background/video.mp4';

    const categories = (window.LaddaBayConfig && window.LaddaBayConfig.categories) || {};

    const state = {
        currentScreen: 'home',
        currentCategory: null,
        currentPosterIndex: 0,
        focusedNavIndex: 0,
        loadToken: 0,
        loadedAnimTimer: null,
        prefetchStarted: false
    };

    const preloadedImages = new Map();

    const elements = {
        homeScreen: document.getElementById('home-screen'),
        categoryScreen: document.getElementById('category-screen'),
        navButtons: Array.from(document.querySelectorAll('.nav-btn')),
        backBtn: document.getElementById('back-btn'),
        categoryTitle: document.getElementById('category-title'),
        currentPoster: document.getElementById('current-poster'),
        posterLoader: document.getElementById('poster-loader'),
        prevBtn: document.getElementById('prev-btn'),
        nextBtn: document.getElementById('next-btn'),
        indicatorContainer: document.getElementById('poster-indicator'),
        indicatorText: document.querySelector('.indicator-text'),
        indicatorDots: document.getElementById('indicator-dots'),
        bgVideo: document.getElementById('hotel-bg'),
        videoLoader: document.getElementById('video-loader'),
        videoLoaderText: document.getElementById('video-loader-text')
    };

    function init() {
        registerServiceWorker();
        setupEventListeners();
        focusNavigation(0);
        setupBackgroundVideo();
    }

    // ========================================
    // SERVICE WORKER REGISTRATION
    // ========================================

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
    }

    // ========================================
    // ADAPTIVE HLS VIDEO & AUDIO CONTROLLER
    // ========================================

    function setupBackgroundVideo() {
        const video = elements.bgVideo;
        if (!video) return;

        let soundOn = false;
        let hlsInstance = null;
        let fallbackTriggered = false;
        let hasStartedPlaying = false;
        let waitingDebounceTimer = null;
        const interactEvents = ['keydown', 'keyup', 'click', 'touchstart', 'pointerdown', 'mousedown'];

        video.defaultMuted = false;
        video.muted = false;
        video.volume = 1;

        function setVideoLoading(isLoading, label) {
            if (!elements.videoLoader) return;
            if (label && elements.videoLoaderText) {
                elements.videoLoaderText.textContent = label;
            }
            elements.videoLoader.classList.toggle('active', isLoading);
        }

        function showBufferingWithDelay() {
            if (waitingDebounceTimer) return;
            waitingDebounceTimer = window.setTimeout(function () {
                waitingDebounceTimer = null;
                if (video.readyState < 3 && !video.ended) {
                    setVideoLoading(true, hasStartedPlaying ? 'BUFFERING...' : 'LOADING STREAM...');
                }
            }, 200);
        }

        function hideVideoLoader() {
            if (waitingDebounceTimer) {
                window.clearTimeout(waitingDebounceTimer);
                waitingDebounceTimer = null;
            }
            setVideoLoading(false);
        }

        function removeInteractListeners() {
            interactEvents.forEach(function (ev) {
                document.removeEventListener(ev, onInteract, true);
            });
        }

        function startMuted() {
            video.muted = true;
            video.volume = 1;
            try {
                const promise = video.play();
                if (promise && typeof promise.catch === 'function') {
                    promise.catch(function () {});
                }
            } catch (e) {}
        }

        function playWithSound() {
            video.defaultMuted = false;
            video.muted = false;
            video.volume = 1;

            try {
                const promise = video.play();
                if (promise && typeof promise.then === 'function') {
                    promise.then(function () {
                        if (!video.paused && !video.muted) {
                            soundOn = true;
                            removeInteractListeners();
                        } else if (video.paused) {
                            startMuted();
                        }
                    }).catch(function () {
                        soundOn = false;
                        startMuted();
                    });
                } else {
                    window.setTimeout(function () {
                        if (video.paused) {
                            soundOn = false;
                            startMuted();
                        } else if (!video.muted) {
                            soundOn = true;
                            removeInteractListeners();
                        }
                    }, 300);
                }
            } catch (e) {
                soundOn = false;
                startMuted();
            }
        }

        function onInteract() {
            if (!soundOn || video.muted || video.paused) {
                playWithSound();
            }
        }

        function fallbackToMp4() {
            if (fallbackTriggered) return;
            fallbackTriggered = true;
            setVideoLoading(true, 'LOADING VIDEO...');
            if (hlsInstance) {
                hlsInstance.destroy();
                hlsInstance = null;
            }
            video.src = MP4_FALLBACK;
            video.load();
            playWithSound();
        }

        function getBestLevelIndex(levels) {
            if (!levels || levels.length === 0) return -1;
            let bestIdx = 0;
            for (let i = 1; i < levels.length; i++) {
                const cur = levels[i];
                const best = levels[bestIdx];
                if (
                    (cur.height || 0) > (best.height || 0) ||
                    ((cur.height || 0) === (best.height || 0) && (cur.bitrate || 0) > (best.bitrate || 0))
                ) {
                    bestIdx = i;
                }
            }
            return bestIdx;
        }

        function attachVideoSource() {
            setVideoLoading(true, 'LOADING STREAM...');

            if (window.Hls && window.Hls.isSupported()) {
                hlsInstance = new window.Hls({
                    startLevel: -1,
                    capLevelToPlayerSize: false,
                    maxBufferLength: 20,
                    maxMaxBufferLength: 40,
                    backBufferLength: 10,
                    enableWorker: true,
                    abrEwmaDefaultEstimate: 10000000
                });

                hlsInstance.loadSource(HLS_SOURCE);
                hlsInstance.attachMedia(video);

                hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, function () {
                    const bestLevel = getBestLevelIndex(hlsInstance.levels);
                    if (bestLevel !== -1) {
                        hlsInstance.startLevel = bestLevel;
                        hlsInstance.currentLevel = bestLevel;
                        hlsInstance.loadLevel = bestLevel;
                        hlsInstance.nextLevel = bestLevel;
                    }
                    playWithSound();
                });

                hlsInstance.on(window.Hls.Events.FRAG_BUFFERED, function () {
                    if (video.readyState >= 3 && !video.paused) {
                        hideVideoLoader();
                    }
                });

                hlsInstance.on(window.Hls.Events.ERROR, function (event, data) {
                    if (!data.fatal) return;
                    if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
                        setVideoLoading(true, 'RECONNECTING...');
                        hlsInstance.startLoad();
                    } else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
                        hlsInstance.recoverMediaError();
                    } else {
                        fallbackToMp4();
                    }
                });
            } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                video.src = HLS_SOURCE;
                playWithSound();
            } else {
                fallbackToMp4();
            }
        }

        video.addEventListener('playing', function () {
            hasStartedPlaying = true;
            hideVideoLoader();
            if (!video.muted) {
                soundOn = true;
                removeInteractListeners();
            }
            scheduleIdlePosterPrefetch();
        });

        video.addEventListener('canplay', function () {
            if (!video.paused) {
                hideVideoLoader();
            }
        });

        video.addEventListener('timeupdate', function () {
            if (video.readyState >= 3 && !video.paused) {
                hideVideoLoader();
            }
        });

        video.addEventListener('waiting', showBufferingWithDelay);
        video.addEventListener('stalled', showBufferingWithDelay);

        attachVideoSource();

        // Fallback trigger for background poster prefetch
        window.setTimeout(scheduleIdlePosterPrefetch, 3000);

        // Watchdog to recover if TV browser pauses playback or loses audio unexpectedly
        window.setInterval(function () {
            if (document.hidden) return;
            if (video.paused && !video.seeking && !video.ended) {
                playWithSound();
            } else if (soundOn && video.muted) {
                video.muted = false;
                video.volume = 1;
            }
        }, 2000);

        interactEvents.forEach(function (ev) {
            document.addEventListener(ev, onInteract, { capture: true, passive: true });
        });

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && (video.paused || (soundOn && video.muted))) {
                playWithSound();
            }
        });

        video.addEventListener('error', function () {
            if (!fallbackTriggered) {
                fallbackToMp4();
            } else {
                hideVideoLoader();
                video.classList.add('is-hidden');
            }
        });
    }

    // ========================================
    // IDLE BACKGROUND POSTER PREFETCHING
    // ========================================

    function scheduleIdlePosterPrefetch() {
        if (state.prefetchStarted) return;
        state.prefetchStarted = true;

        const firstPosters = [];
        Object.keys(categories).forEach(function (key) {
            const list = categories[key].posters;
            if (list && list.length > 0) {
                firstPosters.push(list[0]);
            }
        });

        let cursor = 0;
        function prefetchNext() {
            if (cursor >= firstPosters.length) return;
            preloadPoster(firstPosters[cursor]);
            cursor += 1;
            window.setTimeout(function () {
                if (typeof window.requestIdleCallback === 'function') {
                    window.requestIdleCallback(prefetchNext, { timeout: 1000 });
                } else {
                    prefetchNext();
                }
            }, 250);
        }

        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(prefetchNext, { timeout: 1500 });
        } else {
            window.setTimeout(prefetchNext, 600);
        }
    }

    // ========================================
    // EVENT LISTENERS
    // ========================================

    function setupEventListeners() {
        document.addEventListener('keydown', handleKeyPress);

        elements.navButtons.forEach(function (btn, idx) {
            btn.addEventListener('click', function () {
                state.focusedNavIndex = idx;
                openCategory(btn.dataset.category);
            });
        });

        elements.backBtn.addEventListener('click', goBack);
        elements.prevBtn.addEventListener('click', showPreviousPoster);
        elements.nextBtn.addEventListener('click', showNextPoster);
    }

    // ========================================
    // REMOTE CONTROL / KEYBOARD HANDLER
    // ========================================

    function handleKeyPress(e) {
        const key = e.key;
        const handledKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace'];

        if (handledKeys.indexOf(key) !== -1) {
            e.preventDefault();
        }

        if (state.currentScreen === 'home') {
            handleHomeScreenKeys(key);
        } else if (state.currentScreen === 'category') {
            handleCategoryScreenKeys(key);
        }
    }

    function handleHomeScreenKeys(key) {
        const navCount = elements.navButtons.length;
        if (navCount === 0) return;

        switch (key) {
            case 'ArrowLeft':
            case 'ArrowUp':
                state.focusedNavIndex = Math.max(0, state.focusedNavIndex - 1);
                focusNavigation(state.focusedNavIndex);
                break;

            case 'ArrowRight':
            case 'ArrowDown':
                state.focusedNavIndex = Math.min(navCount - 1, state.focusedNavIndex + 1);
                focusNavigation(state.focusedNavIndex);
                break;

            case 'Enter':
            case 'OK':
                openCategory(elements.navButtons[state.focusedNavIndex].dataset.category);
                break;
        }
    }

    function handleCategoryScreenKeys(key) {
        switch (key) {
            case 'ArrowLeft':
                showPreviousPoster();
                break;

            case 'ArrowRight':
                showNextPoster();
                break;

            case 'ArrowUp':
            case 'Escape':
            case 'Backspace':
                goBack();
                break;

            case 'Enter':
            case 'OK':
                if (elements.backBtn.classList.contains('focused')) {
                    goBack();
                }
                break;
        }
    }

    // ========================================
    // FOCUS MANAGEMENT
    // ========================================

    function focusNavigation(index) {
        elements.navButtons.forEach(function (btn, i) {
            btn.classList.toggle('focused', i === index);
        });
    }

    function clearAllFocus() {
        elements.navButtons.forEach(function (btn) {
            btn.classList.remove('focused');
        });
        elements.backBtn.classList.remove('focused');
        elements.prevBtn.classList.remove('focused');
        elements.nextBtn.classList.remove('focused');
    }

    // ========================================
    // SCREEN NAVIGATION
    // ========================================

    function openCategory(categoryKey) {
        const category = categories[categoryKey];
        if (!category) return;

        state.currentCategory = categoryKey;
        state.currentPosterIndex = 0;
        state.currentScreen = 'category';

        elements.categoryTitle.textContent = category.title;

        if (category.posters.length > 0) {
            buildIndicatorDots(category.posters.length);
            loadPoster(0);
            showPosterControls(true);
        } else {
            elements.currentPoster.src = '';
            elements.currentPoster.alt = 'No content available';
            elements.indicatorText.textContent = '';
            elements.indicatorDots.innerHTML = '';
            showPosterControls(false);
        }

        elements.homeScreen.classList.remove('active');
        elements.categoryScreen.classList.add('active');
        clearAllFocus();
    }

    function goBack() {
        state.currentScreen = 'home';
        state.currentCategory = null;

        elements.categoryScreen.classList.remove('active');
        elements.homeScreen.classList.add('active');

        clearAllFocus();
        focusNavigation(state.focusedNavIndex);
    }

    function showPosterControls(show) {
        elements.prevBtn.classList.toggle('is-hidden', !show);
        elements.nextBtn.classList.toggle('is-hidden', !show);
        elements.indicatorContainer.classList.toggle('is-hidden', !show);
    }

    // ========================================
    // POSTER INDICATOR DOTS
    // ========================================

    function buildIndicatorDots(count) {
        elements.indicatorDots.innerHTML = '';
        const maxDots = Math.min(count, 15);
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < maxDots; i++) {
            const dot = document.createElement('span');
            dot.className = 'indicator-dot';
            dot.addEventListener('click', function () {
                loadPoster(i);
            });
            fragment.appendChild(dot);
        }

        elements.indicatorDots.appendChild(fragment);
        updateIndicatorDots();
    }

    function updateIndicatorDots() {
        const dots = elements.indicatorDots.querySelectorAll('.indicator-dot');
        dots.forEach(function (dot, index) {
            dot.classList.toggle('active', index === state.currentPosterIndex);
        });
    }

    // ========================================
    // POSTER NAVIGATION & PRELOADING
    // ========================================

    function preloadPoster(src) {
        if (!src || preloadedImages.has(src)) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        preloadedImages.set(src, img);
    }

    function preloadAdjacentPosters(posters, index) {
        if (posters.length <= 1) return;
        const next1 = (index + 1) % posters.length;
        const prev1 = (index - 1 + posters.length) % posters.length;
        preloadPoster(posters[next1]);
        preloadPoster(posters[prev1]);
        if (posters.length > 2) {
            const next2 = (index + 2) % posters.length;
            preloadPoster(posters[next2]);
        }
    }

    function loadPoster(index) {
        const category = categories[state.currentCategory];
        if (!category || category.posters.length === 0) return;

        state.currentPosterIndex = index;
        const token = ++state.loadToken;
        const posterEl = elements.currentPoster;
        const posterSrc = category.posters[index];

        if (state.loadedAnimTimer) {
            window.clearTimeout(state.loadedAnimTimer);
            state.loadedAnimTimer = null;
        }

        posterEl.classList.remove('loaded');
        posterEl.classList.add('loading');
        if (elements.posterLoader) {
            elements.posterLoader.classList.add('active');
        }

        function handlePosterLoad() {
            if (token !== state.loadToken) return;
            posterEl.classList.remove('loading');
            posterEl.classList.add('loaded');
            if (elements.posterLoader) {
                elements.posterLoader.classList.remove('active');
            }
            state.loadedAnimTimer = window.setTimeout(function () {
                posterEl.classList.remove('loaded');
                state.loadedAnimTimer = null;
            }, 280);
            preloadAdjacentPosters(category.posters, index);
        }

        function handlePosterError() {
            if (token !== state.loadToken) return;
            posterEl.classList.remove('loading');
            if (elements.posterLoader) {
                elements.posterLoader.classList.remove('active');
            }
            posterEl.alt = 'Image not available';
        }

        posterEl.onload = handlePosterLoad;
        posterEl.onerror = handlePosterError;
        posterEl.decoding = 'async';
        posterEl.alt = category.title + ' - Poster ' + (index + 1);
        posterEl.src = posterSrc;

        if (posterEl.complete && posterEl.naturalWidth > 0) {
            handlePosterLoad();
        }

        updateIndicator();
        updateIndicatorDots();
        updateControlButtons();
    }

    function showPreviousPoster() {
        const category = categories[state.currentCategory];
        if (!category || category.posters.length === 0) return;

        const newIndex = state.currentPosterIndex > 0
            ? state.currentPosterIndex - 1
            : category.posters.length - 1;

        loadPoster(newIndex);
    }

    function showNextPoster() {
        const category = categories[state.currentCategory];
        if (!category || category.posters.length === 0) return;

        const newIndex = state.currentPosterIndex < category.posters.length - 1
            ? state.currentPosterIndex + 1
            : 0;

        loadPoster(newIndex);
    }

    function updateIndicator() {
        const category = categories[state.currentCategory];
        if (!category) return;

        const total = category.posters.length;
        const current = total > 0 ? state.currentPosterIndex + 1 : 0;
        elements.indicatorText.textContent = current + ' / ' + total;
    }

    function updateControlButtons() {
        const category = categories[state.currentCategory];
        if (!category) return;

        const hasMultiple = category.posters.length > 1;
        elements.prevBtn.disabled = !hasMultiple;
        elements.nextBtn.disabled = !hasMultiple;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
