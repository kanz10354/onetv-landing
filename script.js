// Set current year in footer
function setCurrentYear() {
    const yearElement = document.getElementById('current-year');
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
}

// Mac download dropdown for hero section
function initializeMacDropdown() {
    const macButton = document.getElementById('hero-btn-mac');
    const macDropdown = document.getElementById('mac-dropdown-hero');

    if (macButton && macDropdown) {
        let isOpen = false;

        macButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            isOpen = !isOpen;
            if (isOpen) {
                macDropdown.hidden = false;
                macDropdown.classList.add('show');
            } else {
                macDropdown.classList.remove('show');
                setTimeout(() => {
                    macDropdown.hidden = true;
                }, 300);
            }
        });

        // Keep dropdown open when clicking inside
        macDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // Close on outside click
        document.addEventListener('click', () => {
            if (isOpen) {
                macDropdown.classList.remove('show');
                setTimeout(() => {
                    macDropdown.hidden = true;
                }, 300);
                isOpen = false;
            }
        });

        // Close on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isOpen) {
                macDropdown.classList.remove('show');
                setTimeout(() => {
                    macDropdown.hidden = true;
                }, 300);
                isOpen = false;
            }
        });
    }
}

// Smooth scroll for anchor links
function setupSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            
            e.preventDefault();
            const target = document.querySelector(href);
            
            if (target) {
                const navHeight = document.querySelector('.navbar').offsetHeight;
                const targetPosition = target.offsetTop - navHeight - 20;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });
}

// Navbar scroll effect
function setupNavbar() {
    const navbar = document.querySelector('.navbar');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(10, 10, 10, 0.98)';
            navbar.style.boxShadow = '0 4px 30px rgba(0, 0, 0, 0.3)';
        } else {
            navbar.style.background = 'rgba(10, 10, 10, 0.95)';
            navbar.style.boxShadow = 'none';
        }
    });
}

// Detect user OS and highlight appropriate download button
function highlightOSDownload() {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isMac = /mac/i.test(userAgent);
    const isWindows = /win/i.test(userAgent);

    // Hero section
    const heroMacBtn = document.getElementById('hero-btn-mac');
    
    if (isMac && heroMacBtn) {
        heroMacBtn.style.transform = 'scale(1.05)';
        heroMacBtn.style.boxShadow = '0 12px 40px rgba(245, 197, 24, 0.6)';
    }
}

// Intersection Observer for animations
function setupScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe elements
    document.querySelectorAll('.feature-card, .sdk-feature, .platform-card').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });
}

// Language selector toggle
function initializeLanguageSelector() {
    const langBtn = document.getElementById('lang-btn');
    const langDropdown = document.getElementById('lang-dropdown');

    if (langBtn && langDropdown) {
        let isOpen = false;

        langBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isOpen = !isOpen;
            langDropdown.classList.toggle('show', isOpen);
        });

        // Close on outside click
        document.addEventListener('click', () => {
            if (isOpen) {
                langDropdown.classList.remove('show');
                isOpen = false;
            }
        });

        // Keep dropdown open when clicking inside
        langDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }
}

// Initialize everything when DOM is ready
// Parallax effect for poster background
function initializeParallax() {
    const postersBg = document.querySelector('.hero-posters-bg');
    if (!postersBg) return;

    window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        const parallaxSpeed = 0.5; // Slower movement
        postersBg.style.transform = `translateY(calc(-50% + ${scrolled * parallaxSpeed}px))`;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    setCurrentYear();
    initializeMacDropdown();
    initializeLanguageSelector();
    setupSmoothScroll();
    setupNavbar();
    highlightOSDownload();
    setupScrollAnimations();
    initializeParallax();
});

// Console easter egg
console.log('%c🎬 OneTV', 'font-size: 40px; font-weight: bold; background: linear-gradient(135deg, #f5c518 0%, #ffd700 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent;');
console.log('%cWelcome to OneTV! Looking for something?', 'font-size: 14px; color: #8c8c8c;');
console.log('%c💻 Interested in building addons? Check out our SDK!', 'font-size: 14px; color: #8c8c8c;');
