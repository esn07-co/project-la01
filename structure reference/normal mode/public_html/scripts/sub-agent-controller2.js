/**
 * Sub-Agent Controller 2.0
 * Handles authentication and UI logic for Game 2.0 sub-agent portal
 * Uses Firebase directly for authentication (no PHP required)
 */

const SubAgentController = (() => {
    // Firebase Path for Sub-Agents
    const SUB_AGENTS_PATH = 'subAgents2';

    // ========== LOGIN/LOGOUT ==========

    async function handleLogin() {
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;
        const errorEl = document.getElementById('loginError');

        // Clear previous errors
        errorEl.classList.remove('show');

        if (!username || !password) {
            showError('Please enter both username and password');
            return;
        }

        try {
            // Check Firebase for credentials
            const snapshot = await database.ref(SUB_AGENTS_PATH)
                .orderByChild('username')
                .equalTo(username)
                .once('value');

            let validUser = null;

            if (snapshot.exists()) {
                snapshot.forEach(child => {
                    const agent = child.val();
                    if (agent.password === password) { // Plaintext for now as per system design
                        validUser = agent;
                    }
                });
            }

            if (validUser) {
                // Store session data
                localStorage.setItem('subAgentLoggedIn', 'true');
                localStorage.setItem('subAgentId', validUser.id || 'SA-000');
                localStorage.setItem('subAgentName', validUser.name || username);
                localStorage.setItem('subAgentUsername', validUser.username);

                // Show dashboard
                showDashboard();
            } else {
                showError('Invalid username or password');
            }
        } catch (error) {
            console.error('Login error:', error);
            showError('Connection error. Please try again.');
        }
    }

    function handleLogout() {
        localStorage.removeItem('subAgentLoggedIn');
        localStorage.removeItem('subAgentId');
        localStorage.removeItem('subAgentName');
        localStorage.removeItem('subAgentUsername');
        location.reload();
    }

    function checkLogin() {
        if (localStorage.getItem('subAgentLoggedIn') === 'true') {
            showDashboard();
            return true;
        }
        return false;
    }

    // ========== UI FUNCTIONS ==========

    function showError(message) {
        const errorEl = document.getElementById('loginError');
        errorEl.textContent = message;
        errorEl.classList.add('show');
    }

    function showDashboard() {
        document.getElementById('loginModal').classList.add('hidden');
        document.getElementById('subAgentContent').style.display = 'block';

        // Populate dashboard with user info
        const displayName = localStorage.getItem('subAgentName') || 'Sub-Agent';
        const subAgentId = localStorage.getItem('subAgentId') || 'SA-000';
        const username = localStorage.getItem('subAgentUsername') || '-';

        document.getElementById('displayName').textContent = displayName;
        document.getElementById('subAgentIdBadge').textContent = subAgentId;
        document.getElementById('accountUsername').textContent = username;
        document.getElementById('accountId').textContent = subAgentId;

        // Load Game Data
        loadGameData();

        // Load agent list for dropdown
        loadAgentList();

        // Setup event listeners for filtering
        const searchInput = document.getElementById('agentSearchTicketInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => filterSubAgentTickets(e.target.value));
        }
    }

    // ========== TICKET BOOKING LOGIC ==========

    let availableTickets = [];
    let selectedTicketData = null;
    let currentGameId = null;
    let isGameActive = false;

    async function loadGameData() {
        // Always listen for active game changes to switch dynamically
        database.ref('metadata2/activeGameId').on('value', async (snapshot) => {
            const newId = snapshot.val();
            if (newId) {
                if (currentGameId !== newId) {
                    console.log('Active Game changed to:', newId);
                    setupFirebaseListeners(newId);
                }
            } else {
                showNoGameState();
            }
        });

        // Initial check to prevent waiting for listener if cached
        const gameId = await TambolaGame2.getCurrentGameId();
        if (gameId && gameId !== currentGameId) {
            setupFirebaseListeners(gameId);
        } else if (!gameId && !currentGameId) {
            showNoGameState();
        }
    }

    async function setupFirebaseListeners(gameId) {
        if (currentGameId === gameId) return;
        currentGameId = gameId;

        document.getElementById('activeGameIdDisplay').textContent = gameId;

        // Load initial tickets
        availableTickets = await TambolaGame2.getAvailableTickets();
        document.getElementById('activeGameAvailableCount').textContent = availableTickets.length;
        setupTicketDropdown();
        // Listen for all ticket changes (available + booked)
        // Initialize the Selection Grid Virtualizer
        const selectionGrid = document.getElementById('subAgentTicketSelectionGrid');

        // Ensure virtualizer is initialized if grid exists
        if (selectionGrid && !subAgentSelectionVirtualizer) {
            subAgentSelectionVirtualizer = new SubAgentSelectionVirtualizer(selectionGrid);
        }

        // Listen for all ticket changes (available + booked)
        database.ref(`tickets/${gameId}`).on('value', async (snapshot) => {
            const ticketData = snapshot.val() || {};
            availableTickets = Object.values(ticketData.available || {});
            const bookedTickets = Object.values(ticketData.booked || {}).map(t => ({ ...t, booked: true }));

            // Merge available and booked
            const allTickets = [...availableTickets, ...bookedTickets];

            // Sort all tickets for consistent display
            allTickets.sort((a, b) => {
                const numA = parseInt(a.id.replace('TN-', '')) || 0;
                const numB = parseInt(b.id.replace('TN-', '')) || 0;
                return numA - numB;
            });

            // Reset selection of any ticket that became booked
            bookedTickets.forEach(t => {
                if (subAgentSelectedTickets.has(t.id)) {
                    subAgentSelectedTickets.delete(t.id);
                }
            });
            updateSubAgentSelectionUI();

            // Assign back to the variable used by virtualizer
            // Note: We keep 'availableTickets' variable name to minimize refactoring, but it now contains ALL tickets.
            // A cleaner approach would be rename, but let's stick to logic scope.
            availableTickets = allTickets;

            // Render Selection Grid
            if (subAgentSelectionVirtualizer) {
                subAgentSelectionVirtualizer.setData(availableTickets);
            } else if (selectionGrid) {
                // Fallback re-init if lost
                subAgentSelectionVirtualizer = new SubAgentSelectionVirtualizer(selectionGrid);
                subAgentSelectionVirtualizer.setData(availableTickets);
            }

            // Update Count - display logic might need separation if we only want to count AVAILABLE
            // Filter strictly avail for count
            const strictAvailCount = availableTickets.filter(t => !t.booked).length;
            document.getElementById('activeGameAvailableCount').textContent = strictAvailCount;

            setupTicketDropdown(); // Dropdown likely only wants AVAILABLE tickets


            // If selected ticket is no longer available, clear selection
            if (selectedTicketData && !ticketData.available?.[selectedTicketData.id]) {
                selectedTicketData = null;
                updateTicketPreview(null);
                document.getElementById('agentSelectedTicketDisplay').textContent = 'Ticket no longer available';
            }

            // Render Booked Tickets List (New Feature)
            renderBookedTicketsList(bookedTickets, availableTickets);
        });

        // Listen for game status
        database.ref(`games2/${gameId}`).on('value', (snapshot) => {
            const game = snapshot.val();
            if (!game) {
                showNoGameState();
            }
        });
    }

    function showNoGameState() {
        currentGameId = null;
        isGameActive = false;
        document.getElementById('activeGameIdDisplay').textContent = 'No Active Game';
        document.getElementById('activeGameAvailableCount').textContent = '0';
        const dropdown = document.getElementById('agentTicketDropdown');
        if (dropdown) dropdown.innerHTML = '<option value="">No tickets available</option>';
        enableBookingForm(false);

        document.getElementById('agentSelectedTicketDisplay').textContent = '⚠️ No active game';
        document.getElementById('agentSelectedTicketDisplay').style.color = '#ff6b6b';


    }

    function enableBookingForm(enabled) {
        const elements = [
            'agentSearchTicketInput',
            'agentTicketDropdown',
            'agentBookingNameInput'
        ];

        elements.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.disabled = !enabled;
        });

        const bookBtn = document.querySelector('button[onclick="subAgentBookTicket()"]');
        if (bookBtn) {
            bookBtn.disabled = !enabled;
            bookBtn.style.opacity = enabled ? '1' : '0.5';
        }
    }

    function setupTicketDropdown() {
        const dropdown = document.getElementById('agentTicketDropdown');
        if (!dropdown) return;

        dropdown.innerHTML = '<option value="">-- Select Ticket --</option>';

        // Sort tickets
        availableTickets.sort((a, b) => {
            const numA = parseInt(a.id.replace('TN-', ''));
            const numB = parseInt(b.id.replace('TN-', ''));
            return numA - numB;
        });

        availableTickets.forEach(ticket => {
            if (ticket.booked) return; // Dropdown only shows available
            const option = document.createElement('option');
            option.value = ticket.id;
            option.textContent = ticket.id.replace('TN-', '');
            dropdown.appendChild(option);
        });
    }

    // ========== TICKET GRID RENDERING ==========



    function handleTicketSearch(e) {
        const val = e.target.value;
        if (!val) {
            selectedTicketData = null;
            updateTicketPreview();
            return;
        }

        const ticketId = `TN-${val}`;
        const ticket = availableTickets.find(t => t.id === ticketId);

        if (ticket) {
            selectedTicketData = ticket;
            updateTicketPreview(ticket);
            const dropdown = document.getElementById('agentTicketDropdown');
            if (dropdown) dropdown.value = ticket.id;
        } else {
            selectedTicketData = null;
            updateTicketPreview(null);
            document.getElementById('agentSelectedTicketDisplay').textContent = `Ticket ${val} not available`;
        }
    }

    function handleDropdownChange(e) {
        const ticketId = e.target.value;
        if (!ticketId) {
            selectedTicketData = null;
            updateTicketPreview();
            return;
        }

        const ticket = availableTickets.find(t => t.id === ticketId);
        if (ticket) {
            selectedTicketData = ticket;
            // Add to selection set for compatibility
            if (!subAgentSelectedTickets.has(ticket.id)) {
                toggleSubAgentTicketSelection(ticket.id);
            }
        }
    }

    // ========== PREMIUM SELECTION LOGIC (V2 Port) ==========
    let subAgentSelectedTickets = new Set();
    let subAgentSelectionVirtualizer = null;
    let subAgentCarouselIndex = 0;

    // Virtualizer Class
    class SubAgentSelectionVirtualizer {
        constructor(container) {
            this.container = container;
            this.allTickets = [];
            this.visibleElements = new Map();
            this.observer = new IntersectionObserver(this.handleIntersect.bind(this), {
                root: this.container,
                rootMargin: '200px',
                threshold: 0
            });
            this.lastTicketCount = 0;
        }

        setData(tickets) {
            this.allTickets = tickets;
            this.render();
        }

        render() {
            if (this.allTickets.length === 0) {
                this.container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-text-muted);">No tickets available.</p>';
                this.visibleElements.clear();
                return;
            }

            if (this.allTickets.length !== this.lastTicketCount) {
                this.container.innerHTML = '';
                this.visibleElements.clear();
                this.lastTicketCount = this.allTickets.length;

                const fragment = document.createDocumentFragment();
                this.allTickets.forEach((ticket, index) => {
                    const btn = document.createElement('button');
                    btn.className = 'ticket-btn';
                    btn.dataset.id = ticket.id;

                    if (index < 40) {
                        this.renderButton(btn, ticket);
                    } else {
                        btn.classList.add('loading-placeholder');
                        btn.textContent = ticket.id.replace('TN-', '');
                        this.observer.observe(btn);
                    }
                    fragment.appendChild(btn);
                    this.visibleElements.set(ticket.id, btn);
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
                    const ticket = this.allTickets.find(t => t.id === el.dataset.id);
                    if (ticket) this.renderButton(el, ticket);
                }
            });
        }

        renderButton(el, ticket) {
            this.observer.unobserve(el);
            el.classList.remove('loading-placeholder');
            el.textContent = ticket.id.replace('TN-', '');
            el.onclick = () => {
                if (ticket.booked) return;
                toggleSubAgentTicketSelection(ticket.id);
            };
            this.updateButtonState(el, ticket);
        }

        updateButtonState(el, ticket) {
            const isSelected = subAgentSelectedTickets.has(ticket.id);

            if (ticket.booked) {
                el.classList.add('booked');
                el.title = `Booked by ${ticket.bookedBy || 'User'}`;
                el.style.pointerEvents = 'none';
            } else {
                el.classList.remove('booked');
                el.title = `Ticket #${ticket.id.replace('TN-', '')}`;
                el.style.pointerEvents = 'auto';
            }

            if (isSelected && !ticket.booked) {
                el.classList.add('selected');
            } else {
                el.classList.remove('selected');
            }
        }
    }

    function toggleSubAgentTicketSelection(ticketId) {
        if (subAgentSelectedTickets.has(ticketId)) {
            subAgentSelectedTickets.delete(ticketId);
        } else {
            subAgentSelectedTickets.add(ticketId);
        }
        updateSubAgentSelectionUI();
    }

    function updateSubAgentSelectionUI() {
        const countEl = document.getElementById('subAgentSelectionCount');
        if (countEl) countEl.textContent = subAgentSelectedTickets.size;

        if (subAgentSelectionVirtualizer) subAgentSelectionVirtualizer.render();
        renderSubAgentCarousel();
        updateSubAgentTicketSummary();
    }

    function renderSubAgentCarousel() {
        const track = document.getElementById('subAgentCarouselTrack');
        const dots = document.getElementById('subAgentCarouselDots');
        if (!track) return;

        track.innerHTML = '';
        if (dots) dots.innerHTML = '';

        if (subAgentSelectedTickets.size === 0) {
            track.innerHTML = '<div style="width: 100%; padding: 30px; text-align: center; color: rgba(255,255,255,0.4);">👆 Select tickets from the grid below</div>';
            track.style.transform = `translateX(0)`;
            return;
        }

        Array.from(subAgentSelectedTickets).forEach((tid, idx) => {
            const ticket = availableTickets.find(t => t.id === tid);
            if (!ticket) return;

            const slide = document.createElement('div');
            slide.className = 'carousel-slide';
            slide.style.minWidth = '100%';
            slide.style.padding = '0 10px';
            slide.style.boxSizing = 'border-box';

            let html = `
                <div style="background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 8px; padding: 10px; position: relative;">
                    <button onclick="SubAgentController.toggleSubAgentTicketSelection('${tid}')" style="position: absolute; right: 8px; top: 8px; width: 24px; height: 24px; border-radius: 50%; background: #ff4c4c; color: white; border: none; cursor: pointer;">&times;</button>
                    <div style="text-align: center; margin-bottom: 5px; color: var(--color-accent-teal); font-weight: bold;">Ticket #${tid.replace('TN-', '')}</div>
                    <table class="ticket-table" style="width: 100%; border-collapse: separate; border-spacing: 2px;">
            `;

            for (let r = 0; r < 3; r++) {
                html += '<tr>';
                for (let c = 0; c < 9; c++) {
                    const n = ticket.numbers[r][c];
                    html += `<td style="width: 11%; aspect-ratio: 1; text-align: center; font-size: 0.8em; border-radius: 4px; ${n ? 'background: rgba(0,255,198,0.15); border: 1px solid rgba(0,255,198,0.3); color: white;' : 'background: rgba(255,255,255,0.05); border: none;'}">${n || ''}</td>`;
                }
                html += '</tr>';
            }
            html += '</table></div>';

            slide.innerHTML = html;
            track.appendChild(slide);

            if (dots) {
                const dot = document.createElement('div');
                dot.style.cssText = `width: 6px; height: 6px; border-radius: 50%; background: ${idx === subAgentCarouselIndex ? 'var(--color-accent-teal)' : 'rgba(255,255,255,0.3)'}; transition: all 0.2s;`;
                dots.appendChild(dot);
            }
        });

        if (subAgentCarouselIndex >= subAgentSelectedTickets.size) subAgentCarouselIndex = subAgentSelectedTickets.size - 1;
        if (subAgentCarouselIndex < 0) subAgentCarouselIndex = 0;
        track.style.transform = `translateX(-${subAgentCarouselIndex * 100}%)`;
    }

    function prevSlide() {
        if (subAgentCarouselIndex > 0) {
            subAgentCarouselIndex--;
            renderSubAgentCarousel();
        }
    }

    function nextSlide() {
        if (subAgentCarouselIndex < subAgentSelectedTickets.size - 1) {
            subAgentCarouselIndex++;
            renderSubAgentCarousel();
        }
    }

    function filterSubAgentTickets(query) {
        if (!subAgentSelectionVirtualizer) return;
        query = query.toLowerCase().trim();

        if (!query) {
            subAgentSelectionVirtualizer.setData(availableTickets);
            return;
        }

        const terms = query.split(',').map(s => s.trim()).filter(s => s);
        const filtered = availableTickets.filter(t => {
            const num = t.id.replace('TN-', '');
            return terms.some(term => num === term || num.startsWith(term));
        });

        subAgentSelectionVirtualizer.setData(filtered);
    }

    function updateSubAgentTicketSummary() {
        const container = document.getElementById('subAgentTicketSummary');
        if (!container) return;

        if (subAgentSelectedTickets.size === 0) {
            container.innerHTML = '<span style="color: var(--color-text-muted);">No tickets selected.</span>';
            return;
        }

        const nums = Array.from(subAgentSelectedTickets).map(id => parseInt(id.replace('TN-', ''))).sort((a, b) => a - b);

        // Grouping logic (Full/Half/Random)
        let full = [], half = [], random = [];
        let pool = [...nums];

        // Flexible Consecutive Check
        let consecutiveGroups = [];
        let currentGroup = [pool[0]];

        for (let i = 1; i < pool.length; i++) {
            if (pool[i] === pool[i - 1] + 1) {
                currentGroup.push(pool[i]);
            } else {
                consecutiveGroups.push(currentGroup);
                currentGroup = [pool[i]];
            }
        }
        consecutiveGroups.push(currentGroup);

        consecutiveGroups.forEach(group => {
            while (group.length >= 6) {
                full.push(group.splice(0, 6));
            }
            while (group.length >= 3) {
                half.push(group.splice(0, 3));
            }
            while (group.length > 0) {
                random.push(group.shift());
            }
        });

        let summaryHtml = '';
        if (full.length > 0) summaryHtml += `<span style="color: var(--color-accent-teal); margin-right: 10px;">📄 ${full.length} Full Sheet(s)</span>`;
        if (half.length > 0) summaryHtml += `<span style="color: var(--color-accent-yellow); margin-right: 10px;">📝 ${half.length} Half Sheet(s)</span>`;
        if (random.length > 0) summaryHtml += `<span style="color: var(--color-text-secondary);">🎫 ${random.length} Random</span>`;

        container.innerHTML = summaryHtml;
    }

    function renderBookedTicketsList(bookedTickets, availableTickets) {
        const tbody = document.getElementById('subAgentBookedTicketsValues');
        if (!tbody) return;

        // Filter out Admin (Agent) tickets: Keep only if bookedByAgent exists and is NOT 'Main'
        // This ensures the sub-agent only sees tickets booked by sub-agents (self or others if intended)
        bookedTickets = bookedTickets.filter(ticket => {
            const bookerId = ticket.bookedByAgent;
            return bookerId && bookerId !== 'Main';
        });

        if (bookedTickets.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="3" style="padding: 24px; text-align: center; color: var(--sa-text-muted);">
                        No tickets booked yet.
                    </td>
                </tr>`;
            return;
        }

        // Sort by Booking Time (Newest First) if available, else ID
        bookedTickets.sort((a, b) => {
            if (a.bookedAt && b.bookedAt) return b.bookedAt - a.bookedAt;
            const idA = parseInt(a.id.replace('TN-', ''));
            const idB = parseInt(b.id.replace('TN-', ''));
            return idA - idB;
        });

        const currentSubAgentUsername = localStorage.getItem('subAgentUsername');

        tbody.innerHTML = bookedTickets.map(ticket => {
            const ticketNum = ticket.id.replace('TN-', '');
            const player = ticket.bookedBy || '-';

            let bookedByDisplay = '';
            let rowStyle = '';

            const bookerId = ticket.bookedByAgent; // guaranteed to exist and not be 'Main'

            if (bookerId === currentSubAgentUsername) {
                bookedByDisplay = `<span style="color: var(--sa-accent-cyan); font-weight: 600;">${bookerId} (You)</span>`;
                rowStyle = 'background: rgba(6, 182, 212, 0.05);';
            } else {
                // Another Sub-Agent
                bookedByDisplay = `<span style="color: var(--sa-text-muted);">${bookerId}</span>`;
            }

            return `
                <tr style="${rowStyle} transition: background 0.2s;">
                    <td style="padding: 12px 16px; border-bottom: 1px solid rgba(255,255,255,0.05); color: #fff; font-family: 'Space Grotesk', sans-serif;">
                        #${ticketNum}
                    </td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                        ${bookedByDisplay}
                    </td>
                    <td style="padding: 12px 16px; border-bottom: 1px solid rgba(255,255,255,0.05); color: var(--sa-text-muted);">
                        ${player}
                    </td>
                </tr>
            `;
        }).join('');
    }

    function updateTicketPreview(ticket) {

        // Redundant with new UI but keeping for compatibility if any old elements remain
        const display = document.getElementById('agentSelectedTicketDisplay');
        if (display) display.textContent = ticket ? `Selected: ${ticket.id}` : 'No ticket selected';
    }

    async function bookTicket() {
        if (subAgentSelectedTickets.size === 0) {
            alert('Please select at least one ticket!');
            return;
        }

        const playerName = document.getElementById('agentBookingNameInput').value.trim();
        if (!playerName) {
            alert('Please enter player name!');
            return;
        }

        // Agent selection logic for commission
        const bookingAgentSelect = document.getElementById('bookingAgentSelect');
        const selectedAgentUsername = bookingAgentSelect ? bookingAgentSelect.value : null;

        const agentUsername = selectedAgentUsername || localStorage.getItem('subAgentUsername') || 'unknown';

        const ticketsToBook = Array.from(subAgentSelectedTickets);
        const bookBtn = document.querySelector('button[onclick="subAgentBookTicket()"]');
        if (bookBtn) {
            bookBtn.textContent = 'Booking...';
            bookBtn.disabled = true;
        }

        try {
            const results = await Promise.all(ticketsToBook.map(tid =>
                TambolaGame2.bookTicket(tid, playerName, 'single', agentUsername)
            ));

            const successCount = results.filter(r => r === true).length;

            if (successCount > 0) {
                alert(`✅ Successfully booked ${successCount} tickets for ${playerName}!`);
                subAgentSelectedTickets.clear();
                subAgentCarouselIndex = 0;
                document.getElementById('agentBookingNameInput').value = '';
                updateSubAgentSelectionUI();

                // New UI doesn't use search input reset in same way, but clear it if exists
                const search = document.getElementById('agentSearchTicketInput');
                if (search) search.value = '';
                filterSubAgentTickets('');

            } else {
                alert('❌ Booking failed. These tickets may have been taken.');
            }
        } catch (e) {
            console.error(e);
            alert('Error booking tickets');
        } finally {
            if (bookBtn) {
                bookBtn.textContent = 'Book';
                bookBtn.disabled = false;
            }
        }
    }

    // ========== TICKET GENERATION ==========

    async function generateTickets() {
        const countInput = document.getElementById('generateTicketCount');
        const count = parseInt(countInput.value);

        if (isNaN(count) || count < 1 || count > 100) {
            alert('Please enter a valid number between 1 and 100');
            return;
        }

        if (!currentGameId) {
            alert('No active game. Cannot generate tickets.');
            return;
        }

        const agentName = localStorage.getItem('subAgentName') || 'Sub-Agent';
        const agentUsername = localStorage.getItem('subAgentUsername') || 'unknown';

        // Show loading state
        const generateBtn = document.querySelector('button[onclick="subAgentGenerateTickets()"]');
        const originalText = generateBtn.textContent;
        generateBtn.textContent = '⏳ Generating...';
        generateBtn.disabled = true;

        try {
            const result = await TambolaGame2.generateAdditionalTickets(count, agentUsername);

            if (result.success) {
                alert(`✅ Successfully generated ${result.generatedCount} tickets!\n\nTicket Range: ${result.startingTicketId} to ${result.endingTicketId}\n\nGenerated by: ${agentName}`);
                countInput.value = '';

                // Refresh tickets (Firebase listener will auto-update)
            } else {
                alert(`❌ Failed to generate tickets: ${result.error}`);
            }
        } catch (error) {
            console.error('Error generating tickets:', error);
            alert('Error generating tickets. Please try again.');
        } finally {
            generateBtn.textContent = originalText;
            generateBtn.disabled = false;
        }
    }

    async function loadAgentList() {
        const select = document.getElementById('bookingAgentSelect');
        if (!select) return;

        // Populate with just current sub-agent for now, or fetch list if auth allows.
        // Since Sub-Agents usually book for themselves, we default to them.
        // But the previous UI change had a list.
        // In V2, we are using Firebase directly. We can query `subAgents2`.
        select.innerHTML = '<option value="">Loading...</option>';

        try {
            // In proper secure setup, sub-agent can only see themselves.
            // But for consistent UI, let's load themself.
            const currentUser = localStorage.getItem('subAgentUsername');
            const displayName = localStorage.getItem('subAgentName');

            select.innerHTML = '';
            const option = document.createElement('option');
            option.value = currentUser;
            option.textContent = `${displayName} (@${currentUser})`;
            option.selected = true;
            select.appendChild(option);

            // If we want to allow booking on behalf of others, we'd need to fetch list here.
            // For now, restricting to self is safer/simpler for sub-agent view.
        } catch (e) {
            console.error(e);
            select.innerHTML = '<option value="">Error</option>';
        }
    }

    // ========== INITIALIZATION ==========

    function init() {
        checkLogin();
    }

    // ========== PUBLIC API ==========

    return {
        init,
        handleLogin,
        handleLogout,
        bookTicket,
        // Premium UI Methods
        filterSubAgentTickets,
        toggleSubAgentTicketSelection,
        prevSlide,
        nextSlide
    };
})();

// Make globally available
window.SubAgentController = SubAgentController;
