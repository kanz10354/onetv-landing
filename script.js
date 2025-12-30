// API Configuration
const CINEMETA_BASE = 'https://v3-cinemeta.strem.io';

// State
let featuredMovies = [];
let currentHeroIndex = 0;
let autoPlayInterval;

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    await loadFeaturedMovies();
    initializeDownloadButtons();
    startAutoPlay();
    setupNavbar();
    setupSmoothScroll();
    setCurrentYear();
});

// Set current year in footer
function setCurrentYear() {
    const yearElement = document.getElementById('current-year');
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
}

// Load featured movies
async function loadFeaturedMovies() {
    try {
        // Fetch movies currently in theaters/cinema
        const response = await fetch(`${CINEMETA_BASE}/catalog/movie/theatres.json`);
        const data = await response.json();
        featuredMovies = data.metas.slice(0, 15);
        
        if (featuredMovies.length > 0) {
            updateHero(0);
            renderCarousel();
        }
    } catch (err) {
        console.error('Failed to load movies:', err);
        showErrorState();
    }
}

// Update hero section
function updateHero(index) {
    const movie = featuredMovies[index];
    if (!movie) return;
    
    currentHeroIndex = index;
    
    // Update background
    const heroBg = document.querySelector('.hero-bg');
    const posterUrl = movie.background || movie.poster || movie.logo;
    heroBg.style.backgroundImage = `url(${posterUrl})`;
    
    // Update title
    document.getElementById('heroTitle').textContent = movie.name;
    
    // Update meta
    const metaHtml = `
        <span class="year">${movie.year || 'N/A'}</span>
        ${movie.runtime ? `<span class="duration">${movie.runtime}</span>` : ''}
        ${movie.imdbRating ? `
            <span class="rating">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 17.27L18.18 21L16.54 13.97L22 9.24L14.81 8.63L12 2L9.19 8.63L2 9.24L7.46 13.97L5.82 21L12 17.27Z"/>
                </svg>
                <span class="rating-value">${movie.imdbRating}/10</span>
            </span>
        ` : ''}
        <span class="imdb-badge">IMDb</span>
    `;
    document.getElementById('heroMeta').innerHTML = metaHtml;
    
    // Update info
    const genres = movie.genres ? movie.genres.slice(0, 3).join(', ') : '';
    const cast = movie.cast ? movie.cast.slice(0, 3).join(', ') : '';
    document.getElementById('heroInfo').innerHTML = `
        ${genres ? `<p class="genres">Genres: ${genres}</p>` : ''}
        ${cast ? `<p class="cast">Cast: ${cast}</p>` : ''}
    `;
    
    // Update description
    const description = movie.description || movie.plot || 'No description available.';
    document.getElementById('heroDescription').textContent = 
        description.length > 300 ? description.substring(0, 300) + '...' : description;
}

// Render 3D carousel
function renderCarousel() {
    const carousel = document.getElementById('carousel3d');
    carousel.innerHTML = '';
    
    featuredMovies.forEach((movie, index) => {
        const item = document.createElement('div');
        item.className = 'carousel-item';
        item.dataset.index = index;
        
        const img = document.createElement('img');
        img.src = movie.poster;
        img.alt = movie.name;
        img.onerror = () => {
            img.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="280" height="420"%3E%3Crect fill="%23333" width="280" height="420"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" fill="%23888" font-size="16"%3ENo Poster%3C/text%3E%3C/svg%3E';
        };
        
        item.appendChild(img);
        item.addEventListener('click', () => {
            updateHero(index);
            updateCarouselPositions(index);
            stopAutoPlay();
            setTimeout(startAutoPlay, 15000); // Resume after 15s
        });
        
        carousel.appendChild(item);
    });
    
    updateCarouselPositions(0);
}

// Update carousel positions
function updateCarouselPositions(centerIndex) {
    const items = document.querySelectorAll('.carousel-item');
    const total = items.length;
    
    items.forEach((item, index) => {
        let position = index - centerIndex;
        
        // Wrap around
        if (position > total / 2) position -= total;
        if (position < -total / 2) position += total;
        
        // Clamp to visible range
        position = Math.max(-3, Math.min(3, position));
        
        item.dataset.pos = position;
    });
}

// Navigation
function nextMovie() {
    const nextIndex = (currentHeroIndex + 1) % featuredMovies.length;
    updateHero(nextIndex);
    updateCarouselPositions(nextIndex);
}

function previousMovie() {
    const prevIndex = (currentHeroIndex - 1 + featuredMovies.length) % featuredMovies.length;
    updateHero(prevIndex);
    updateCarouselPositions(prevIndex);
}

// Auto-play
function startAutoPlay() {
    autoPlayInterval = setInterval(nextMovie, 8000);
}

function stopAutoPlay() {
    clearInterval(autoPlayInterval);
}

// Show error state
function showErrorState() {
    document.getElementById('heroTitle').textContent = 'Loading content...';
    document.getElementById('heroDescription').textContent = 'Please check your internet connection.';
}

// Download buttons
function initializeDownloadButtons() {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isMac = /mac/i.test(userAgent);
    const isWindows = /win/i.test(userAgent);

    const btnMac = document.querySelectorAll('#btn-mac');
    const btnWindows = document.querySelectorAll('#btn-windows');

    // Highlight the button for the user's current OS
    btnMac.forEach(btn => {
        if (isMac) {
            btn.style.transform = 'scale(1.05)';
            btn.style.border = '2px solid #f5c518';
        }
    });

    btnWindows.forEach(btn => {
        if (isWindows) {
            btn.style.transform = 'scale(1.05)';
            btn.style.border = '2px solid #f5c518';
        }
    });

    // Mac dropdown (Apple Silicon / Intel) + instructions
    const macWrap = document.getElementById('download-mac');
    const macDropdown = document.getElementById('mac-dropdown');
    const macButton = document.getElementById('btn-mac');
    const macHelpToggle = document.getElementById('mac-help-toggle');
    const macHelp = document.getElementById('mac-help');

    if (macWrap && macDropdown && macButton) {
        const setOpen = (open) => {
            macWrap.classList.toggle('open', open);
            macDropdown.hidden = !open;
            macButton.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (!open && macHelpToggle && macHelp) {
                macHelpToggle.setAttribute('aria-expanded', 'false');
                macHelp.hidden = true;
            }
        };

        // Default closed
        setOpen(false);

        macButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(!macWrap.classList.contains('open'));
        });

        // Keep dropdown open when clicking inside
        macDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // Toggle help section
        if (macHelpToggle && macHelp) {
            macHelpToggle.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const next = macHelp.hidden;
                macHelp.hidden = !next;
                macHelpToggle.setAttribute('aria-expanded', next ? 'true' : 'false');
            });
        }

        // Close on outside click / escape
        document.addEventListener('click', () => setOpen(false));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') setOpen(false);
        });

        // Do NOT auto-open (user asked)
    }
}

// Navbar scroll effect
function setupNavbar() {
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

// Smooth scroll
function setupSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            
            e.preventDefault();
            const target = document.querySelector(href);
            
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// Swipe functionality
let touchStartX = 0;
let touchEndX = 0;
let touchStartY = 0;
let touchEndY = 0;

function handleSwipe() {
    const swipeThreshold = 50;
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;
    
    // Only trigger swipe if horizontal movement is greater than vertical
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
        if (Math.abs(deltaX) > swipeThreshold) {
            if (deltaX > 0) {
                // Swipe right
                previousMovie();
            } else {
                // Swipe left
                nextMovie();
            }
            stopAutoPlay();
            setTimeout(startAutoPlay, 15000);
        }
    }
}

// Add touch listeners to carousel
document.addEventListener('DOMContentLoaded', () => {
    const carousel = document.getElementById('carousel3d');
    const hero = document.querySelector('.hero');
    
    if (carousel) {
        carousel.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        }, { passive: true });
        
        carousel.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            touchEndY = e.changedTouches[0].screenY;
            handleSwipe();
        }, { passive: true });
    }
    
    if (hero) {
        hero.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        }, { passive: true });
        
        hero.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            touchEndY = e.changedTouches[0].screenY;
            handleSwipe();
        }, { passive: true });
    }
});

// Pause auto-play on user interaction
document.addEventListener('click', (e) => {
    if (e.target.closest('.hero-nav')) {
        stopAutoPlay();
        setTimeout(startAutoPlay, 15000);
    }
});

// Keyboard navigation
document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
        previousMovie();
        stopAutoPlay();
        setTimeout(startAutoPlay, 15000);
    } else if (e.key === 'ArrowRight') {
        nextMovie();
        stopAutoPlay();
        setTimeout(startAutoPlay, 15000);
    }
});

// Scroll to download section
function scrollToDownload() {
    const downloadSection = document.getElementById('download');
    if (downloadSection) {
        downloadSection.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });
    }
}

// Console easter egg
console.log('%c🎬 OneTV', 'font-size: 40px; font-weight: bold; color: #f5c518;');
console.log('%cLooking for something? Check out our code on GitHub!', 'font-size: 14px; color: #8c8c8c;');
console.log('%c💻 Interested in contributing? We\'d love to have you!', 'font-size: 14px; color: #8c8c8c;');
