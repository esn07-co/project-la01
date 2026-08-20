/**
 * Ticket Controller - Handles all UI logic for the ticket selection page
 * Separates concerns: UI updates, event handling, and display logic
 */

const TicketController2 = (() => {
    // Private variables
    let selectedTicketIds = new Set();
    let allTickets = [];
    let bookingClosed = false;
    let selectionVirtualizer = null;
    let adminContactNumber = '916009594037'; // Default fallback

    // Carousel state
    let currentSlideIndex = 0;
    let lastClickTime = 0;
    let lastClickedTicketId = null;
    const DOUBLE_CLICK_THRESHOLD = 350; // ms

    // ========== INITIALIZATION ==========

    async function init() {
        // Listen for game ID changes
        window.addEventListener('gameIdChanged', () => {
            console.log('Game ID changed, reloading tickets...');
            loadTickets();
        });

        // Initial load
        await loadTickets();

        // Real-time listener for ticket updates
        const gameId = await TambolaGame2.getCurrentGameId();
        if (gameId) {
            setupFirebaseListeners(gameId);
        } else {
            // If no game ID yet, listen for it via metadata
            database.ref('metadata2/activeGameId').on('value', async (snapshot) => {
                if (snapshot.val()) {
                    const newGameId = snapshot.val();
                    setupFirebaseListeners(newGameId);
                    await loadTickets();
                }
            });
        }

        // Listen for Admin Contact Number
        database.ref('metadata2/adminContactNumber').on('value', (snapshot) => {
            if (snapshot.val()) {
                adminContactNumber = snapshot.val();
                console.log('Updated Admin Contact to:', adminContactNumber);
            }
        });
    }

    function setupFirebaseListeners(gameId) {
        database.ref(`tickets2/${gameId}`).on('value', () => loadTickets());
    }

    // ========== TICKET LOADING ==========

    async function loadTickets() {
        const gameId = await TambolaGame2.getCurrentGameId();
        if (!gameId) {
            renderTickets([]);
            return;
        }

        // Parallel fetch for speed
        const [available, gameState] = await Promise.all([
            TambolaGame2.getAvailableTickets(),
            TambolaGame2.getGameState()
        ]);

        const booked = gameState.bookedTickets || [];
        bookingClosed = gameState.bookingClosed || false;

        // Deduplicate tickets (Fix for duplicate display issue)
        const ticketMap = new Map();
        [...available, ...booked].forEach(t => {
            if (ticketMap.has(t.id)) {
                // specific logic: if we have a duplicate, prioritize the one that is BOOKED
                const existing = ticketMap.get(t.id);
                if (!existing.booked && t.booked) {
                    ticketMap.set(t.id, t);
                }
            } else {
                ticketMap.set(t.id, t);
            }
        });

        // Convert back to array and sort
        allTickets = Array.from(ticketMap.values()).sort((a, b) => {
            // Robust sorting handling case-insensitive 'TN-' or other prefixes
            const numA = parseInt(a.id.replace(/^[A-Za-z]+-/, '')) || 0;
            const numB = parseInt(b.id.replace(/^[A-Za-z]+-/, '')) || 0;
            return numA - numB;
        });

        renderTickets(allTickets);
        updateSelectionPanel();
    }

    async function renderTickets(tickets) {
        if (!selectionVirtualizer) {
            const grid = document.getElementById('ticketGrid');
            if (grid) {
                selectionVirtualizer = new SelectionVirtualizer(grid);
            }
        }

        // Show booking status message
        const statusMsg = document.getElementById('bookingStatusMsg');
        if (statusMsg) {
            if (bookingClosed) {
                statusMsg.textContent = '🔒 Booking is currently closed by the agent.';
                statusMsg.style.display = 'block';
                statusMsg.className = 'status-msg closed';
            } else {
                statusMsg.style.display = 'none';
            }
        }

        if (selectionVirtualizer) {
            selectionVirtualizer.setData(tickets, bookingClosed);
        }
    }

    class SelectionVirtualizer {
        constructor(container) {
            this.container = container;
            this.allTickets = [];
            this.bookingClosed = false;
            this.visibleElements = new Map();
            this.observer = new IntersectionObserver(this.handleIntersect.bind(this), {
                root: null,
                rootMargin: '1000px',
                threshold: 0
            });
            this.lastTicketCount = 0;
        }

        setData(tickets, bookingClosed) {
            this.allTickets = tickets;
            this.bookingClosed = bookingClosed;
            this.render();
        }

        render() {
            if (!this.allTickets || this.allTickets.length === 0) {
                this.container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-text-muted);">No tickets available.</p>';
                this.visibleElements.clear();
                this.lastTicketCount = 0;
                return;
            }

            if (this.allTickets.length !== this.lastTicketCount) {
                this.container.innerHTML = '';
                this.visibleElements.clear();
                this.lastTicketCount = this.allTickets.length;

                const fragment = document.createDocumentFragment();
                this.allTickets.forEach((ticket, index) => {
                    const placeholder = document.createElement('button');
                    placeholder.className = 'ticket-btn';
                    placeholder.dataset.id = ticket.id;

                    // OPTIMIZATION: Render first 30 tickets IMMEDIATELY
                    if (index < 30) {
                        this.renderButton(placeholder, ticket);
                    } else {
                        placeholder.classList.add('loading-placeholder');
                        placeholder.textContent = ticket.id.replace('TN-', '');
                        this.observer.observe(placeholder);
                    }

                    this.visibleElements.set(ticket.id, placeholder);
                    fragment.appendChild(placeholder);
                });
                this.container.appendChild(fragment);
            } else {
                this.allTickets.forEach(ticket => {
                    const el = this.visibleElements.get(ticket.id);
                    if (el && !el.classList.contains('loading-placeholder')) {
                        this.updateButtonState(el, ticket);
                    }
                });
            }
        }

        handleIntersect(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const ticketId = el.dataset.id;
                    const ticket = this.allTickets.find(t => t.id === ticketId);
                    if (ticket && el.classList.contains('loading-placeholder')) {
                        this.renderButton(el, ticket);
                    }
                }
            });
        }

        renderButton(el, ticket) {
            el.classList.remove('loading-placeholder');
            el.textContent = ticket.id.replace('TN-', '');
            this.updateButtonState(el, ticket);
        }

        updateButtonState(el, ticket) {
            const isBooked = !!ticket.booked;
            const isSelected = selectedTicketIds.has(ticket.id);
            const wasBooked = el.classList.contains('booked');
            const wasSelected = el.classList.contains('selected');

            if (isBooked !== wasBooked || isSelected !== wasSelected) {
                let className = 'ticket-btn';
                if (isBooked) className += ' booked';
                else if (isSelected) className += ' selected';
                el.className = className;

                if (isBooked) {
                    el.onclick = null;
                    el.style.opacity = '1';
                    el.style.cursor = 'not-allowed';
                } else {
                    if (!this.bookingClosed) {
                        el.onclick = () => handleTicketClick(ticket.id);
                        el.style.opacity = '1';
                        el.style.cursor = 'pointer';
                    } else {
                        el.onclick = null;
                        el.style.opacity = '0.5';
                        el.style.cursor = 'not-allowed';
                    }
                }
            } else if (!isBooked) {
                if (this.bookingClosed) {
                    el.style.opacity = '0.5';
                    el.style.cursor = 'not-allowed';
                    el.onclick = null;
                    el.title = 'Booking Closed';
                } else {
                    el.style.opacity = '1';
                    el.style.cursor = 'pointer';
                    el.onclick = () => handleTicketClick(ticket.id);
                    el.title = '';
                }
            }
        }
    }

    function filterTickets(query) {
        const filtered = allTickets.filter(t =>
            t.id.toLowerCase().includes(query.toLowerCase()) ||
            t.id.replace('TN-', '').includes(query)
        );
        renderTickets(filtered);
    }

    // ========== INTERACTION HANDLERS ==========

    function handleTicketClick(ticketId) {
        // Simple toggle: Select if not selected, Deselect if selected
        if (!selectedTicketIds.has(ticketId)) {
            // Not selected: Add it
            selectedTicketIds.add(ticketId);

            // Update only the clicked button's visual state (no full re-render)
            const clickedButton = selectionVirtualizer?.visibleElements?.get(ticketId);
            if (clickedButton) {
                clickedButton.classList.add('selected');
            }

            updateSelectionPanel();
            // Auto-scroll to newly added ticket
            currentSlideIndex = selectedTicketIds.size - 1;
            updateCarousel();
        } else {
            // Already selected: Remove it (deselect)
            removeTicket(ticketId);
        }
    }

    function removeTicket(ticketId) {
        selectedTicketIds.delete(ticketId);

        // Adjust slide index if needed
        if (currentSlideIndex >= selectedTicketIds.size) {
            currentSlideIndex = Math.max(0, selectedTicketIds.size - 1);
        }

        renderTickets(allTickets);
        updateSelectionPanel();
    }

    // ========== SELECTION PANEL & CAROUSEL ==========

    function updateSelectionPanel() {
        const countEl = document.getElementById('selectionCount');
        countEl.textContent = selectedTicketIds.size;

        const selectionPanel = document.getElementById('selectionPanel');
        if (selectionPanel) {
            if (selectedTicketIds.size === 0) {
                selectionPanel.classList.add('is-empty');
            } else {
                selectionPanel.classList.remove('is-empty');
            }
        }

        renderCarouselSlides();
        updateCarousel();
        updateTicketSummary(); // Update grouping summary
    }

    function updateTicketSummary() {
        const summaryEl = document.getElementById('ticket-summary');
        if (!summaryEl) return;

        // Convert to sorted integers for logic
        let tickets = Array.from(selectedTicketIds)
            .map(id => parseInt(id.replace('TN-', '')))
            .sort((a, b) => a - b);

        const fullSheets = [];
        const halfSheets = [];
        const randomTickets = [];

        // Logic Rewrite: Use a consumable array
        let pool = [...tickets];

        // Find Full Sheets
        for (let idx = 0; idx <= pool.length - 6; idx++) {
            // Check consecutive
            let sequence = pool.slice(idx, idx + 6);
            let isSeq = true;
            for (let k = 0; k < 5; k++) {
                if (sequence[k + 1] !== sequence[k] + 1) {
                    isSeq = false;
                    break;
                }
            }

            if (isSeq) {
                fullSheets.push(sequence);
                // remove these from pool
                pool.splice(idx, 6);
                idx--; // adjust index since we shortened array
            }
        }

        // Find Half Sheets (3 consecutive) from remaining pool
        for (let idx = 0; idx <= pool.length - 3; idx++) {
            let sequence = pool.slice(idx, idx + 3);
            let isSeq = true;
            for (let k = 0; k < 2; k++) {
                if (sequence[k + 1] !== sequence[k] + 1) {
                    isSeq = false;
                    break;
                }
            }

            if (isSeq) {
                halfSheets.push(sequence);
                pool.splice(idx, 3);
                idx--;
            }
        }

        // Remaining are random
        randomTickets.push(...pool);

        // Render HTML - Dynamic and Compact for Side Panel
        let html = '';

        if (fullSheets.length > 0) {
            const tempStr = fullSheets.map(s => `${s[0]}-${s[s.length - 1]}`).join(', ');
            html += `
                <div class="compact-summary-item">
                    <span class="compact-summary-label" style="color: var(--theme-accent, #00FFC6);">Full Sheet</span>
                    <span class="compact-summary-value">${tempStr}</span>
                </div>
            `;
        }

        if (halfSheets.length > 0) {
            const tempStr = halfSheets.map(s => `${s[0]}-${s[s.length - 1]}`).join(', ');
            html += `
                <div class="compact-summary-item">
                    <span class="compact-summary-label" style="color: var(--theme-accent-secondary, #FFD21C);">Half Sheet</span>
                    <span class="compact-summary-value">${tempStr}</span>
                </div>
            `;
        }

        if (randomTickets.length > 0) {
            html += `
                <div class="compact-summary-item">
                    <span class="compact-summary-label" style="color: var(--theme-text-secondary, #999);">Random</span>
                    <span class="compact-summary-value">${randomTickets.join(', ')}</span>
                </div>
            `;
        }

        summaryEl.innerHTML = html;
        // Let CSS dictate visibility (e.g., .is-empty logic)
        summaryEl.style.display = '';
    }

    function renderCarouselSlides() {
        const track = document.getElementById('carouselTrack');
        const dotsContainer = document.getElementById('carouselDots');

        if (!track) return;

        track.innerHTML = '';
        dotsContainer.innerHTML = '';

        if (selectedTicketIds.size === 0) {
            // Panel is handled by 'is-empty' CSS and pseudoelement header text.
            // Leaving the track completely empty allows the panel to fully collapse.
            return;
        }

        const idsArray = Array.from(selectedTicketIds);

        idsArray.forEach((ticketId, index) => {
            const ticket = allTickets.find(t => t.id === ticketId);
            if (!ticket) return;

            const slide = document.createElement('div');
            slide.className = 'carousel-slide';

            const ticketNum = ticketId.replace('TN-', '');

            // Build ticket card
            let html = `
                <div class="ticket-card">
                    <div class="ticket-card-header">
                        <span class="ticket-card-title">Ticket #${ticketNum}</span>
                        <button class="ticket-remove-btn" onclick="TicketController2.removeTicket('${ticketId}')" title="Remove">✕</button>
                    </div>
                    <table class="ticket-table">
            `;

            for (let row = 0; row < 3; row++) {
                html += '<tr>';
                for (let col = 0; col < 9; col++) {
                    const num = ticket.numbers[row][col];
                    // FORCE WHITE BG for carousel preview, removing "number" class dependence on CSS which might be green
                    html += `<td class="${num ? 'number' : 'empty'}" style="${num ? 'background: #ffffff; color: black; border: 1px solid rgba(0,0,0,0.1); text-shadow: none;' : ''}">${num || ''}</td>`;
                }
                html += '</tr>';
            }

            html += '</table></div>';
            slide.innerHTML = html;
            track.appendChild(slide);

            // Create dot
            const dot = document.createElement('button');
            dot.className = 'carousel-dot' + (index === currentSlideIndex ? ' active' : '');
            dot.onclick = () => goToSlide(index);
            dotsContainer.appendChild(dot);
        });
    }

    function updateCarousel() {
        const track = document.getElementById('carouselTrack');
        const dots = document.querySelectorAll('.carousel-dot');
        const prevBtn = document.getElementById('carouselPrev');
        const nextBtn = document.getElementById('carouselNext');

        if (!track) return;

        // Update track position with 0 gap
        track.style.transform = `translateX(-${currentSlideIndex * 100}%)`;

        // Update dots
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === currentSlideIndex);
        });

        // Update nav buttons
        if (prevBtn) prevBtn.disabled = currentSlideIndex === 0;
        if (nextBtn) nextBtn.disabled = currentSlideIndex >= selectedTicketIds.size - 1;
    }

    function prevSlide() {
        if (currentSlideIndex > 0) {
            currentSlideIndex--;
            updateCarousel();
        }
    }

    function nextSlide() {
        if (currentSlideIndex < selectedTicketIds.size - 1) {
            currentSlideIndex++;
            updateCarousel();
        }
    }

    function goToSlide(index) {
        currentSlideIndex = index;
        updateCarousel();
    }

    // ========== BOOKING ==========

    function confirmBooking() {
        const nameInput = document.getElementById('playerName');
        const name = nameInput ? nameInput.value.trim() : '';

        if (!name) {
            alert('Please enter your name');
            nameInput?.focus();
            return;
        }

        if (selectedTicketIds.size === 0) {
            alert('Please select at least one ticket');
            return;
        }

        const idsArray = Array.from(selectedTicketIds).map(id => id.replace('TN-', ''));
        const ticketNumbers = idsArray.join(', ');

        // Construct WhatsApp Message
        const message = `Hey! i am '${name}' and i want to book this tickets '${ticketNumbers}' for your upcoming tambola game.`;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `whatsapp://send?phone=${adminContactNumber}&text=${encodedMessage}`;

        // Open WhatsApp
        window.open(whatsappUrl, '_blank');

        // Clean up
        selectedTicketIds.clear();
        currentSlideIndex = 0;
        if (nameInput) nameInput.value = '';
        renderTickets(allTickets);
        updateSelectionPanel();
    }

    // ========== PUBLIC API ==========

    return {
        initTicketPage: init,
        filterTickets,
        confirmBooking,
        removeTicket,
        prevSlide,
        nextSlide,
        goToSlide
    };
})();

// Make it globally available
window.TicketController2 = TicketController2;

