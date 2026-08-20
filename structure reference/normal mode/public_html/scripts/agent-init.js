// Initialize Agent Page V1
// This script is deferred

// Global Wrapper Functions for HTML Event Handlers
function createGame() {
    if (window.AgentController) AgentController.createGame();
}

function startGame() {
    if (window.AgentController) AgentController.startGame();
}

function toggleBookingStatus() {
    console.log('[Wrapper] toggleBookingStatus wrapper called');
    if (window.AgentController) {
        console.log('[Wrapper] AgentController exists, calling toggleBookingStatus');
        AgentController.toggleBookingStatus();
    } else {
        console.error('[Wrapper] AgentController not found!');
        alert('Error: AgentController not loaded. Please refresh the page.');
    }
}

function resetGame() {
    if (window.AgentController) AgentController.resetGame();
}

function closeGameControlModal() {
    if (window.AgentController) AgentController.closeGameControlModal();
}

function startNumberCalling() {
    if (window.AgentController) AgentController.startNumberCalling();
}

function endGame() {
    if (window.AgentController) AgentController.endGame();
}

function agentBookTicket() {
    if (window.AgentController) AgentController.agentBookTicket();
}

function initCreateSubAgent() {
    if (window.AgentController) AgentController.initCreateSubAgent();
}

function createSubAgent() {
    if (window.AgentController) AgentController.confirmCreateSubAgent();
}

function deleteSubAgent(subAgentId) {
    if (window.AgentController) AgentController.initDeleteSubAgent(subAgentId);
}

function openManageSubAgentsModal() {
    if (window.AgentController) AgentController.openManageSubAgentsModal();
}

function closeManageSubAgentsModal() {
    if (window.AgentController) AgentController.closeManageSubAgentsModal();
}

function closeConfirmationModal() {
    if (window.AgentController) AgentController.closeConfirmationModal();
}

// UI Helper for Password Toggle
function togglePasswordVisibility(inputId, iconElement) {
    // If called from onclick="togglePasswordVisibility('id', this)"
    // or the V2 style "togglePasswordVisibility()"

    // Check if arguments are provided, otherwise default to V2 style hardcoded IDs if element exists
    if (!inputId || typeof inputId !== 'string') {
        // Fallback or specific implementation if needed. 
        // In agent.html it seems to be used with specific arguments.
        // Let's assume the HTML calls it with args based on the read code:
        // onclick="togglePasswordVisibility('loginPassword', this)"
        return;
    }

    const input = document.getElementById(inputId);
    if (input.type === "password") {
        input.type = "text";
        iconElement.textContent = "🙈";
    } else {
        input.type = "password";
        iconElement.textContent = "👁️";
    }
}

// Theme Settings Collapsible Toggle
function toggleThemeSettings() {
    const content = document.getElementById('themeSettingsContent');
    const icon = document.getElementById('themeToggleIcon');

    if (content.style.display === 'none') {
        content.style.display = 'block';
        icon.style.transform = 'rotate(180deg)';
    } else {
        content.style.display = 'none';
        icon.style.transform = 'rotate(0deg)';
    }
}

// PDF Download Function for Booking Details
async function downloadBookingDetailsPDF() {
    try {
        if (!window.TambolaGame) return;

        const state = await TambolaGame.getGameState();
        const bookedTickets = state.bookedTickets || [];

        if (bookedTickets.length === 0) {
            alert('No bookings found to download!');
            return;
        }

        // Initialize jsPDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Document styling
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margin = 15;
        let yPos = margin;

        // Header - Title
        doc.setFillColor(102, 126, 234); // Purple gradient start
        doc.rect(0, 0, pageWidth, 35, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text('LAPONLO - Booking Details', pageWidth / 2, 18, { align: 'center' });

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const gameId = state.gameId || 'N/A';
        const dateStr = new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        doc.text(`Game ID: ${gameId}  |  Generated: ${dateStr}`, pageWidth / 2, 28, { align: 'center' });

        yPos = 45;

        // Summary Box
        const totalTickets = (state.availableTickets ? state.availableTickets.length : 0) + bookedTickets.length;

        doc.setFillColor(245, 245, 250);
        doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 20, 3, 3, 'F');

        doc.setTextColor(60, 60, 60);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(`Total Bookings: ${bookedTickets.length}`, margin + 30, yPos + 12);
        doc.text(`Total Tickets: ${totalTickets}`, margin + 110, yPos + 12);

        yPos += 30;

        // Table Header
        const colWidths = [30, 75, 65];
        const tableWidth = colWidths.reduce((a, b) => a + b, 0);
        const tableX = (pageWidth - tableWidth) / 2;

        doc.setFillColor(102, 126, 234);
        doc.rect(tableX, yPos, tableWidth, 10, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');

        let xPos = tableX + 5;
        doc.text('TICKET #', xPos, yPos + 7);
        xPos += colWidths[0];
        doc.text('PLAYER NAME', xPos, yPos + 7);
        xPos += colWidths[1];
        doc.text('BOOKED BY', xPos, yPos + 7);

        yPos += 10;

        // Table Rows
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);

        // Sort tickets by ID
        const sortedTickets = [...bookedTickets].sort((a, b) => a.id - b.id);

        sortedTickets.forEach((ticket, index) => {
            if (yPos > pageHeight - 30) {
                doc.addPage();
                yPos = margin;
                doc.setFillColor(102, 126, 234);
                doc.rect(tableX, yPos, tableWidth, 10, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(10);
                doc.setFont('helvetica', 'bold');
                let headerX = tableX + 5;
                doc.text('TICKET #', headerX, yPos + 7);
                headerX += colWidths[0];
                doc.text('PLAYER NAME', headerX, yPos + 7);
                headerX += colWidths[1];
                doc.text('BOOKED BY', headerX, yPos + 7);
                yPos += 10;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
            }
            if (index % 2 === 0) {
                doc.setFillColor(250, 250, 255);
            } else {
                doc.setFillColor(255, 255, 255);
            }
            doc.rect(tableX, yPos, tableWidth, 8, 'F');
            doc.setDrawColor(220, 220, 230);
            doc.rect(tableX, yPos, tableWidth, 8, 'S');
            doc.setTextColor(50, 50, 50);
            let cellX = tableX + 5;
            doc.setFont('helvetica', 'bold');
            doc.text(String(ticket.id), cellX + 8, yPos + 5.5);
            cellX += colWidths[0];
            doc.setFont('helvetica', 'normal');
            const playerName = ticket.bookedBy || 'Unknown';
            doc.text(playerName.substring(0, 30), cellX, yPos + 5.5);
            cellX += colWidths[1];
            let agentName = ticket.bookedByAgent || 'admin';
            if (agentName === 'Main') agentName = 'admin';
            doc.setTextColor(102, 126, 234);
            doc.text(agentName.substring(0, 25), cellX, yPos + 5.5);
            yPos += 8;
        });

        // Footer
        yPos += 10;
        if (yPos > pageHeight - 25) {
            doc.addPage();
            yPos = margin;
        }

        doc.setDrawColor(200, 200, 210);
        doc.line(margin, yPos, pageWidth - margin, yPos);

        yPos += 8;
        doc.setTextColor(120, 120, 130);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'italic');
        doc.text('This document is auto-generated by Laponlo Tambola Game System.', pageWidth / 2, yPos, { align: 'center' });
        doc.text('© 2025 Laponlo. All rights reserved.', pageWidth / 2, yPos + 5, { align: 'center' });

        const fileName = `Laponlo_Booking_Details_${gameId}_${new Date().toISOString().slice(0, 10)}.pdf`;
        doc.save(fileName);

    } catch (error) {
        console.error('Error generating PDF:', error);
        alert('Failed to generate PDF. Please try again.');
    }
}

// Attach globals
window.createGame = createGame;
window.startGame = startGame;
window.toggleBookingStatus = toggleBookingStatus;
window.resetGame = resetGame;
window.closeGameControlModal = closeGameControlModal;
window.startNumberCalling = startNumberCalling;
window.endGame = endGame;
window.agentBookTicket = agentBookTicket;
window.initCreateSubAgent = initCreateSubAgent;
window.createSubAgent = createSubAgent;
window.deleteSubAgent = deleteSubAgent;
window.openManageSubAgentsModal = openManageSubAgentsModal;
window.closeManageSubAgentsModal = closeManageSubAgentsModal;
window.closeConfirmationModal = closeConfirmationModal;
window.togglePasswordVisibility = togglePasswordVisibility;
window.toggleThemeSettings = toggleThemeSettings;
window.downloadBookingDetailsPDF = downloadBookingDetailsPDF;

// Init Page
if (window.AgentController && window.AgentController.initAgentPage) {
    window.AgentController.initAgentPage();
} else {
    setTimeout(() => {
        if (window.AgentController) window.AgentController.initAgentPage();
    }, 100);
}
