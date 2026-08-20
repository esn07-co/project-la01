/**
 * Ticket Layout Engine (Renderer)
 * 
 * Provides standard rendering logic for Tambola tickets to ensure
 * all tickets across the game (Agent, Player, Game Screen) follow
 * the same premium V2 design.
 * 
 * Dependencies: 
 * - ticket-layout.css (for styles)
 */

const TicketRenderer = (() => {

    /**
     * Generates the HTML string for a single ticket card.
     * @param {Object} ticket - Ticket object (id, numbers, booked, etc.)
     * @param {Boolean} showActions - Whether to show close/action buttons
     * @param {Object} options - { markedNumbers: [], isOwner: false }
     * @returns {String} HTML String
     */
    function render(ticket, showActions = false, options = {}) {
        const ticketNum = ticket.id.replace('TN-', '');
        const markedSet = new Set(options.markedNumbers || []);

        let html = `
            <div class="ticket-card ${ticket.booked ? 'booked' : ''}" id="ticket-${ticket.id}">
                <div class="ticket-card-header">
                    <span class="ticket-card-title">
                        ${ticketNum}:(${ticket.bookedBy || 'Hari'})
                    </span>
                    ${ticket.booked ? `
                        <span class="ticket-status-pill booked">BOOKED</span>
                    ` : `
                        <button class="btn-book-now-ticket" onclick="window.GameController ? window.GameController.bookSingleTicket('${ticket.id}', event) : TicketRenderer.bookSingleTicket('${ticket.id}', event)" title="Book TN-${ticketNum} via WhatsApp">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="margin-right: 4px; vertical-align: middle;">
                                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.84 9.84 0 0 0 12.04 2zm.01 16.59c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.32a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24z"/>
                            </svg>
                            Book Now
                        </button>
                    `}
                </div>
                <div class="ticket-grid-frame">
                    <table class="ticket-table">
        `;

        // 3 Rows
        for (let row = 0; row < 3; row++) {
            html += '<tr>';
            // 9 Columns
            for (let col = 0; col < 9; col++) {
                const num = ticket.numbers[row][col];
                let cellClass = 'empty';
                let content = '';

                if (num !== null) {
                    cellClass = 'number';
                    content = num;

                    // Check if marked (Game Logic)
                    if (markedSet.has(num)) {
                        cellClass += ' marked';
                    }
                }

                html += `<td class="${cellClass}">${content}</td>`;
            }
            html += '</tr>';
        }

        html += `
                </table>
            </div>
            </div>
        `;

        return html;
    }

    /**
     * Renders a full specific "Strip" or Grid into a container
     * @param {HTMLElement} container - DOM Element
     * @param {Array} tickets - Array of ticket objects
     */
    function renderGrid(container, tickets, options = {}) {
        if (!container) return;

        const html = tickets.map(t => render(t, options.showActions, options)).join('');
        container.innerHTML = html;
    }

    function bookSingleTicket(ticketId, event) {
        if (event) {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
        }
        const adminNumber = (window.GameController && window.GameController.getAdminContactNumber) 
            ? window.GameController.getAdminContactNumber() 
            : (window.adminContactNumber || '916009594037');
        if (!adminNumber) {
            alert("Admin contact number is not available right now.");
            return;
        }
        const cleanId = String(ticketId).replace(/^TN-/i, '');
        const message = `I want to book TN - ${cleanId}`;
        const encodedMessage = encodeURIComponent(message);
        const cleanPhone = String(adminNumber).replace(/\D/g, '');
        const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
        window.open(whatsappUrl, '_blank');
    }

    return {
        render,
        renderGrid,
        bookSingleTicket
    };

})();

// Export globally
window.TicketRenderer = TicketRenderer;
