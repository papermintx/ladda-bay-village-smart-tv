/**
 * Hotel TV Interface - Remote Control Navigation & Media Controller
 * Target: 32" Polytron Smart TV (1366x768)
 */

(function () {
    'use strict';

    const categories = (window.LaddaBayConfig && window.LaddaBayConfig.categories) || {};

    const state = {
        currentScreen: 'home',
        currentCategory: null,
        currentPosterIndex: 0,
        focusedNavIndex: 0,
        loadToken: 0,
        loadedAnimTimer: null
    };

    const preloadedImages = new Map();

    const elements = {
        homeScreen: document.getElementById('home-screen'),
        categoryScreen: document.getElementById('category-screen'),
        navButtons: Array.from(document.querySelectorAll('.nav-btn')),
        backBtn: document.getElementById('back-btn'),
        categoryTitle: document.getElementById('category-title'),
        currentPoster: document.getElementById('current-poster'),
        prevBtn: document.getElementById('prev-btn'),
        nextBtn: document.getElementById('next-btn'),
        indicatorContainer: document.getElementById('poster-indicator'),
        indicatorText: document.querySelector('.indicator-text'),
        indicatorDots: document.getElementById('indicator-dots'),
        bgVideo: document.getElementById('hotel-bg')
    };

    function init() {
        setupEventListeners();
        focusNavigation(0);
        setupBackgroundVideo();
    }

    // ========================================
    // BACKGROUND VIDEO & AUTOPLAY AUDIO
    // ========================================

    function setupBackgroundVideo() {
        const video = elements.bgVideo;
        if (!video) return;

        let soundOn = false;
        const interactEvents = ['keydown', 'click', 'touchstart', 'pointerdown'];

        function safePlay() {
            try {
                const promise = video.play();
                if (promise && typeof promise.catch === 'function') {
                    promise.catch(function () {});
                }
            } catch (e) {}
        }

        function startMuted() {
            video.muted = true;
            video.volume = 1;
            safePlay();
        }

        function removeInteractListeners() {
            interactEvents.forEach(function (ev) {
                document.removeEventListener(ev, onInteract);
            });
        }

        function trySound() {
            video.muted = false;
            video.volume = 1;
            safePlay();
            window.setTimeout(function () {
                if (video.paused) {
                    startMuted();
                } else if (!video.muted) {
                    soundOn = true;
                    removeInteractListeners();
                }
            }, 300);
        }

        function onInteract() {
            if (!soundOn) {
                trySound();
            }
        }

        // Start muted first so autoplay succeeds reliably
        startMuted();
        trySound();

        // Watchdog to recover if TV browser pauses playback unexpectedly
        window.setInterval(function () {
            if (!document.hidden && video.paused && !video.seeking && !video.ended) {
                startMuted();
            }
        }, 2000);

        interactEvents.forEach(function (ev) {
            document.addEventListener(ev, onInteract, { passive: true });
        });

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && video.paused) {
                startMuted();
            }
        });

        video.addEventListener('error', function () {
            video.classList.add('is-hidden');
        });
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
        const nextIndex = (index + 1) % posters.length;
        const prevIndex = (index - 1 + posters.length) % posters.length;
        preloadPoster(posters[nextIndex]);
        preloadPoster(posters[prevIndex]);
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

        function handlePosterLoad() {
            if (token !== state.loadToken) return;
            posterEl.classList.remove('loading');
            posterEl.classList.add('loaded');
            state.loadedAnimTimer = window.setTimeout(function () {
                posterEl.classList.remove('loaded');
                state.loadedAnimTimer = null;
            }, 280);
            preloadAdjacentPosters(category.posters, index);
        }

        function handlePosterError() {
            if (token !== state.loadToken) return;
            posterEl.classList.remove('loading');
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
