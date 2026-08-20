// Navigation and menu functionality
document.addEventListener('DOMContentLoaded', () => {
    const burgerMenu = document.getElementById('burgerMenu');
    const navOverlay = document.getElementById('navOverlay');

    if (burgerMenu && navOverlay) {
        burgerMenu.addEventListener('click', () => {
            navOverlay.classList.toggle('active');
            burgerMenu.classList.toggle('active');
        });

        // Close menu when clicking outside
        navOverlay.addEventListener('click', (e) => {
            if (e.target === navOverlay) {
                navOverlay.classList.remove('active');
                burgerMenu.classList.remove('active');
            }
        });

        // Close menu when clicking a link
        const navLinks = navOverlay.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                navOverlay.classList.remove('active');
                burgerMenu.classList.remove('active');
            });
        });
    }

    // Toggle Card Functionality
    const toggleCards = document.querySelectorAll('.toggle-card');
    
    toggleCards.forEach(card => {
        const header = card.querySelector('.toggle-card-header');
        
        header.addEventListener('click', () => {
            const isExpanded = card.classList.contains('expanded');
            
            // Close all other cards (accordion behavior)
            toggleCards.forEach(otherCard => {
                if (otherCard !== card) {
                    otherCard.classList.remove('expanded');
                }
            });
            
            // Toggle current card
            if (isExpanded) {
                card.classList.remove('expanded');
            } else {
                card.classList.add('expanded');
            }
        });
    });

    // Smooth scroll for CTA button
    const ctaButtons = document.querySelectorAll('a[href^="#"]');
    ctaButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const href = button.getAttribute('href');
            if (href && href !== '#') {
                e.preventDefault();
                const target = document.querySelector(href);
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            }
        });
    });
});
