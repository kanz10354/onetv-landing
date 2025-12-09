// Navbar scroll effect
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }
});

// Download button handlers
// TODO: Replace these URLs with actual download links when apps are built
const DOWNLOAD_LINKS = {
    mac: {
        x64: '#', // Will be: 'https://github.com/yourrepo/releases/download/v1.0.0/OneTV-1.0.0-mac-x64.dmg'
        arm64: '#' // Will be: 'https://github.com/yourrepo/releases/download/v1.0.0/OneTV-1.0.0-mac-arm64.dmg'
    },
    windows: {
        x64: '#' // Will be: 'https://github.com/yourrepo/releases/download/v1.0.0/OneTV-Setup-1.0.0.exe'
    }
};

// Detect user's operating system
function detectOS() {
    const userAgent = window.navigator.userAgent;
    const platform = window.navigator.platform;
    const macosPlatforms = ['Macintosh', 'MacIntel', 'MacPPC', 'Mac68K'];
    const windowsPlatforms = ['Win32', 'Win64', 'Windows', 'WinCE'];

    if (macosPlatforms.indexOf(platform) !== -1) {
        return 'mac';
    } else if (windowsPlatforms.indexOf(platform) !== -1) {
        return 'windows';
    }
    return 'windows'; // Default to Windows
}

// Detect Mac architecture (Intel vs Apple Silicon)
function detectMacArchitecture() {
    // This is a rough detection - in production you'd want more sophisticated detection
    const isAppleSilicon = navigator.userAgent.includes('ARM') || 
                          navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 0;
    return isAppleSilicon ? 'arm64' : 'x64';
}

// Handle download button clicks
function setupDownloadButtons() {
    const detectedOS = detectOS();
    
    // Get all download buttons
    const macButtons = document.querySelectorAll('#btn-mac, #btn-mac-2');
    const windowsButtons = document.querySelectorAll('#btn-windows, #btn-windows-2');

    // Highlight the appropriate button for user's OS
    if (detectedOS === 'mac') {
        macButtons.forEach(btn => {
            btn.classList.add('recommended');
            btn.innerHTML = btn.innerHTML.replace('Download for Mac', 'Download for Mac (Recommended)');
        });
    } else {
        windowsButtons.forEach(btn => {
            btn.classList.add('recommended');
            btn.innerHTML = btn.innerHTML.replace('Download for Windows', 'Download for Windows (Recommended)');
        });
    }

    // Mac download button click
    macButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Show coming soon alert for now
            // TODO: Remove this when builds are ready
            alert('🚧 Mac version coming soon!\n\nThe app is being prepared for distribution.\nCheck back soon for the download link.');
            
            // When ready, uncomment this:
            // const arch = detectMacArchitecture();
            // window.location.href = DOWNLOAD_LINKS.mac[arch];
            
            // Track download (when analytics is set up)
            if (typeof gtag !== 'undefined') {
                gtag('event', 'download_click', {
                    platform: 'mac',
                    architecture: detectMacArchitecture()
                });
            }
        });
    });

    // Windows download button click
    windowsButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Show coming soon alert for now
            // TODO: Remove this when builds are ready
            alert('🚧 Windows version coming soon!\n\nThe app is being prepared for distribution.\nCheck back soon for the download link.');
            
            // When ready, uncomment this:
            // window.location.href = DOWNLOAD_LINKS.windows.x64;
            
            // Track download (when analytics is set up)
            if (typeof gtag !== 'undefined') {
                gtag('event', 'download_click', {
                    platform: 'windows',
                    architecture: 'x64'
                });
            }
        });
    });
}

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');
        
        // Skip if it's just "#" or a download button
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

// Intersection Observer for fade-in animations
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

// Observe feature cards
document.querySelectorAll('.feature-card').forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(30px)';
    card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(card);
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupDownloadButtons();
    
    // Add some dynamic text effects to hero
    const heroTitle = document.querySelector('.hero-title');
    if (heroTitle) {
        heroTitle.style.opacity = '0';
        setTimeout(() => {
            heroTitle.style.transition = 'opacity 1s ease';
            heroTitle.style.opacity = '1';
        }, 100);
    }
});

// Add hover effect to screenshot placeholders
document.querySelectorAll('.screenshot-placeholder').forEach(placeholder => {
    placeholder.addEventListener('mouseenter', function() {
        this.style.background = 'linear-gradient(135deg, rgba(229, 9, 20, 0.2) 0%, rgba(229, 9, 20, 0.1) 100%)';
    });
    
    placeholder.addEventListener('mouseleave', function() {
        this.style.background = 'linear-gradient(135deg, rgba(229, 9, 20, 0.1) 0%, rgba(229, 9, 20, 0.05) 100%)';
    });
});

// Console easter egg
console.log('%c🎬 OneTV', 'font-size: 40px; font-weight: bold; color: #e50914;');
console.log('%cLooking for something? Check out our code on GitHub!', 'font-size: 14px; color: #8c8c8c;');
console.log('%c💻 Interested in contributing? We\'d love to have you!', 'font-size: 14px; color: #8c8c8c;');

