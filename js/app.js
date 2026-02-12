// App Logic
// Assumes globals: store, formatDate, showToast, generateId, MOCK_ORDERS, SHIPMENT_STATUSES

// State
let currentView = 'dashboard';
let simulationInterval = null;

// DOM Elements
const views = {
    dashboard: document.getElementById('view-dashboard'),
    shipments: document.getElementById('view-shipments')
};
const overlays = {
    upsert: document.getElementById('modal-upsert'),
    tracking: document.getElementById('modal-tracking')
};

// Immediate Theme Setup
(function setupTheme() {
    const savedTheme = localStorage.getItem('theme');
    const isDark = savedTheme === 'dark';
    if (isDark) {
        document.documentElement.classList.add('dark');
    }

    // Theme toggle needs to work even before init() finishes
    document.addEventListener('DOMContentLoaded', () => {
        const toggleBtn = document.getElementById('theme-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const nowDark = document.documentElement.classList.toggle('dark');
                localStorage.setItem('theme', nowDark ? 'dark' : 'light');
                updateThemeUI(nowDark);
            });
            // Sync UI state on load
            updateThemeUI(isDark);
        }
    });
})();

function updateThemeUI(isDark) {
    const icon = document.getElementById('theme-icon');
    const textEl = document.getElementById('theme-toggle');
    if (icon) icon.textContent = isDark ? '☀️' : '🌙';
    if (textEl) {
        // Safe way to update text without losing the icon span
        const textNode = Array.from(textEl.childNodes).find(n => n.nodeType === 3 && n.textContent.trim() !== '');
        if (textNode) {
            textNode.textContent = isDark ? ' โหมดสว่าง (Light Mode)' : ' โหมดมืด (Dark Mode)';
        }
    }
}

// Initial Render
async function init() {
    // 1. Check Session
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    // Update Header UI
    document.getElementById('user-email-display').textContent = session.user.email;

    // 2. Setup Reactivity BEFORE init
    window.onStoreUpdate = (topic) => {
        if (currentView === 'dashboard') renderDashboard();
        if (currentView === 'shipments') renderShipmentList();
        if (topic === 'role_change') {
            document.getElementById('user-role-display').textContent = store.currentUser.role;
        }
        showToast('Data updated from server', 'info');
    };

    showToast('Connecting to Supabase...', 'info');
    try {
        await store.init(session.user); // Pass user to store
        showToast('Connected!', 'success');

        // Initial UI Update (Fallback)
        document.getElementById('user-role-display').textContent = store.currentUser.role;

        renderDashboard();
        setupEventListeners();
    } catch (err) {
        console.error(err);
        showToast('Failed to connect to database', 'error');
    }
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-link[data-page]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            if (page === 'create-shipment') {
                openCreateModal();
            } else {
                navigateTo(page);
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
            }
        });
    });

    // Modals
    document.querySelectorAll('.close-btn, .close-btn-action').forEach(btn => {
        btn.addEventListener('click', () => {
            closeAllModals();
        });
    });

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await supabase.auth.signOut();
            window.location.href = 'login.html';
        });
    }

    // Create Shipment Form
    const shipmentForm = document.getElementById('shipment-form');
    if (shipmentForm) {
        shipmentForm.addEventListener('submit', handleCreateShipment);
    }

    // Filter Status
    const filterStatus = document.getElementById('filter-status');
    if (filterStatus) {
        filterStatus.addEventListener('change', () => {
            renderShipmentList();
        });
    }

    // Search
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            renderShipmentList();
        });
    }

    // Simulation
    const simulateBtn = document.getElementById('simulate-btn');
    if (simulateBtn) {
        simulateBtn.addEventListener('click', toggleSimulation);
    }

    // Reset
    const resetBtn = document.getElementById('reset-data-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            store.reset();
        });
    }

    // Clear Filters
    const clearFiltersBtn = document.getElementById('btn-clear-filters');
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', () => {
            document.getElementById('filter-status').value = 'ALL';
            document.getElementById('filter-carrier').value = 'ALL';
            document.getElementById('search-input').value = '';
            renderShipmentList();
        });
    }

    // Filter Carrier
    const filterCarrier = document.getElementById('filter-carrier');
    if (filterCarrier) {
        filterCarrier.addEventListener('change', () => {
            renderShipmentList();
        });
    }

    // Dashboard Interactivity
    document.querySelectorAll('.stat-card.clickable').forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.dataset.filter;
            if (filterValue) {
                navigateTo('shipments');
                document.getElementById('filter-status').value = filterValue;
                renderShipmentList();

                // Update Sidebar Nav
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                document.querySelector('.nav-link[data-page="shipments"]').classList.add('active');
            }
        });
    });

    // Theme Toggle removed from here (now in immediate setup)

    // New Shipment Button (in List View)
    const newShipmentBtn = document.getElementById('btn-new-shipment');
    if (newShipmentBtn) {
        newShipmentBtn.addEventListener('click', openCreateModal);
    }

    // Auto Book Button
    const bookBtn = document.getElementById('btn-book-carrier');
    if (bookBtn) {
        bookBtn.addEventListener('click', handleAutoBooking);
    }
}

async function handleAutoBooking() {
    const carrier = document.getElementById('carrier-select').value;
    const orderId = document.getElementById('order-select').value;
    const weight = document.getElementById('weight-input').value;

    if (!orderId && document.getElementById('order-select-group').style.display !== 'none') {
        showToast('กรุณาเลือกออเดอร์ก่อนครับ', 'error');
        return;
    }
    if (!carrier) {
        showToast('กรุณาเลือกขนส่งก่อนครับ', 'error');
        return;
    }

    const btn = document.getElementById('btn-book-carrier');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '⏳ กำลังติดต่อขนส่ง...';

    try {
        // Use Mock Adapter
        const adapter = CarrierFactory.get(carrier);
        const result = await adapter.bookShipment({ id: orderId || 'MANUAL' }, { weight });

        if (result.success) {
            // Fill Form
            document.getElementById('tracking-input').value = result.tracking_number;
            document.getElementById('cost-input').value = result.shipping_cost;
            document.getElementById('booked-label-url').value = result.label_url; // Save for later

            // UI Feedback
            const resultBox = document.getElementById('booking-result');
            resultBox.style.display = 'block';
            resultBox.innerHTML = `
                ✅ <strong>จองสำเร็จ!</strong><br>
                เลขพัสดุ: ${result.tracking_number} (${result.carrier})<br>
                ค่าส่ง: ฿${result.shipping_cost}
            `;

            showToast(`จองขนส่ง ${result.carrier} เรียบร้อย!`, 'success');
        }
    } catch (err) {
        console.error(err);
        showToast('การจองล้มเหลว: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

function navigateTo(page) {
    currentView = page;

    // Hide all views
    Object.values(views).forEach(el => el.classList.add('hidden'));

    // Show target view
    if (views[page]) {
        views[page].classList.remove('hidden');
    }

    // Update Header
    const titleMap = {
        'dashboard': 'Dashboard',
        'shipments': 'All Shipments'
    };
    document.getElementById('page-title').textContent = titleMap[page] || 'Details';

    // Render content
    if (page === 'dashboard') renderDashboard();
    if (page === 'shipments') renderShipmentList();
}

// Rendering Logic
function renderDashboard() {
    const stats = store.getDashboardStats();
    document.getElementById('stat-pending').textContent = stats.toPack;
    document.getElementById('stat-ready').textContent = stats.ready;
    document.getElementById('stat-shipped').textContent = stats.shippedToday;
    document.getElementById('stat-delivered').textContent = stats.delivered;

    const activity = store.getActivity();
    const tbody = document.getElementById('activity-list');
    tbody.innerHTML = activity.map(log => `
        <tr>
            <td>${formatDate(log.timestamp)}</td>
            <td>${log.details}</td>
            <td><span class="badge bg-gray-200">${log.action}</span></td>
            <td>${log.user}</td>
        </tr>
    `).join('');
}

function renderShipmentList() {
    // Need to join logic now
    let shipments = store.getShipmentsWithCustomer();

    // Filter
    const statusFilter = document.getElementById('filter-status').value;
    const carrierFilter = document.getElementById('filter-carrier').value;
    const search = document.getElementById('search-input').value.toLowerCase();

    if (statusFilter !== 'ALL') {
        if (statusFilter === 'PENDING') {
            // Include both PENDING and PREPARING for the "Pending" bucket if needed, 
            // but the UI now has explicit PREPARING. Let's keep it strict or broad based on context.
            // User said "all statuses", so we follow strict value.
            shipments = shipments.filter(s => s.status === statusFilter);
        } else {
            shipments = shipments.filter(s => s.status === statusFilter);
        }
    }

    if (carrierFilter !== 'ALL') {
        shipments = shipments.filter(s => s.carrier === carrierFilter);
    }

    if (search) {
        shipments = shipments.filter(s =>
            (s.tracking_number && s.tracking_number.toLowerCase().includes(search)) ||
            (s.customer.name && s.customer.name.toLowerCase().includes(search)) ||
            (s.customer.phone && s.customer.phone.includes(search)) ||
            (s.order_id && s.order_id.toLowerCase().includes(search))
        );
    }

    const tbody = document.getElementById('shipments-list');
    tbody.innerHTML = shipments.map(s => {
        const statuses = SHIPMENT_STATUSES[s.status] || { color: 'bg-gray-200', label: s.status };
        return `
            <tr>
                <td><a href="#" class="text-blue-600 hover:underline" onclick="window.viewTracking('${s.id}')">${s.tracking_number || '-'}</a></td>
                <td>${s.order_id}</td>
                <td>
                    <div class="font-medium">${s.customer.name}</div>
                    <div class="text-xs text-secondary">${s.customer.phone}</div>
                </td>
                <td>${s.carrier}</td>
                <td><span class="badge ${statuses.color}">${statuses.label}</span></td>
                <td>${formatDate(s.updated_at)}</td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="window.viewTracking('${s.id}')">View</button>
                    ${s.label_url ? `<button class="btn btn-outline-primary btn-sm" onclick="window.open('${s.label_url}', '_blank')">🖨️ Label</button>` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

// Modal Logic
function openCreateModal() {
    const orders = store.getOrders().filter(o => o.status === 'PAID');
    const select = document.getElementById('order-select');

    if (orders.length === 0) {
        select.innerHTML = '<option value="">No paid orders available</option>';
        select.disabled = true;
    } else {
        select.disabled = false;
        select.innerHTML = orders.map(o => `
            <option value="${o.id}">
                ${o.id} - ${o.customer_name} (${o.total_weight}kg)
            </option>
        `).join('');
    }

    overlays.upsert.classList.add('open');
}

function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(el => el.classList.remove('open'));
}

async function handleCreateShipment(e) {
    e.preventDefault();

    const orderId = document.getElementById('order-select').value;
    if (!orderId) {
        showToast('Please select an order', 'error');
        return;
    }

    const order = store.getOrders().find(o => o.id === orderId);

    const data = {
        order_id: orderId,
        customer: { // For store logic
            name: order.customer_name,
            phone: order.customer_phone,
            address: order.customer_address
        },
        carrier: document.getElementById('carrier-select').value,
        weight: document.getElementById('weight-input').value,
        tracking_number: document.getElementById('tracking-input').value,
        note: document.getElementById('note-input').value,
        // Save Label URL if it exists (from auto-booking)
        label_url: document.getElementById('booked-label-url').value
    };

    try {
        await store.createShipment(data);
        showToast('Shipment created successfully!', 'success');
        closeAllModals();
        navigateTo('shipments');
    } catch (err) {
        showToast('Error creating shipment: ' + err.message, 'error');
    }
}

// Global scope for onclick handlers in HTML
window.viewTracking = (id) => {
    const shipment = store.getShipmentsWithCustomer().find(s => s.id === id);
    if (!shipment) return;

    // Populate Modal
    const infoDiv = document.getElementById('tracking-info');
    infoDiv.innerHTML = `
        <div class="flex justify-between items-start">
            <div>
                <h3 class="font-bold text-lg">${shipment.carrier} - ${shipment.tracking_number}</h3>
            </div>
            ${shipment.label_url ?
            `<button class="btn btn-warning btn-sm" onclick="window.open('${shipment.label_url}', '_blank')">🖨️ Print Label</button>`
            : ''}
        </div>
        <div class="text-sm text-secondary mt-1">
            Order: ${shipment.order_id} | Customer: ${shipment.customer.name}
        </div>
    `;

    const timeline = document.getElementById('tracking-timeline');
    const history = Array.isArray(shipment.history) ? shipment.history : JSON.parse(shipment.history || '[]');

    timeline.innerHTML = history.slice().reverse().map(h => {
        const statusObj = SHIPMENT_STATUSES[h.status] || { color: 'bg-gray-200', label: h.status };
        return `
        <div class="flex gap-4 mb-4">
            <div class="text-xs text-secondary" style="width: 120px;">${formatDate(h.timestamp)}</div>
            <div>
                <div class="font-medium ${statusObj.color.split(' ')[1]}">${statusObj.label}</div>
                <div class="text-xs text-secondary">By ${h.by || 'System'}</div>
            </div>
        </div>
       `;
    }).join('');

    overlays.tracking.classList.add('open');

    const statusBtn = document.getElementById('btn-update-status');
    // Important: remove old listeners by replacing clone
    const newBtn = statusBtn.cloneNode(true);
    statusBtn.parentNode.replaceChild(newBtn, statusBtn);

    newBtn.onclick = () => advanceStatus(id);
};

async function advanceStatus(id) {
    const shipment = store.getShipments().find(s => s.id === id);
    const flow = ['PENDING', 'PREPARING', 'READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED'];
    const currentIdx = flow.indexOf(shipment.status);

    if (currentIdx >= 0 && currentIdx < flow.length - 1) {
        const nextStatus = flow[currentIdx + 1];
        try {
            await store.updateShipmentStatus(id, nextStatus);
            showToast(`Status updated to ${nextStatus}`, 'success');
            closeAllModals();
            renderShipmentList(); // Refresh
        } catch (err) {
            showToast('Update failed: ' + err.message, 'error');
        }
    } else {
        showToast('Cannot advance status automatically', 'error');
    }
}

// Simulation Capability
function toggleSimulation() {
    if (simulationInterval) {
        clearInterval(simulationInterval);
        simulationInterval = null;
        showToast('Simulation Stopped');
        document.getElementById('simulate-btn').classList.remove('active');
    } else {
        showToast('Simulation Started: Updates every 5s', 'success');
        document.getElementById('simulate-btn').classList.add('active');
        simulationInterval = setInterval(runSimulationStep, 5000);
    }
}

async function runSimulationStep() {
    const shipments = store.getShipments();
    const activeShipments = shipments.filter(s => !['DELIVERED', 'CANCELLED', 'RETURNED'].includes(s.status));

    if (activeShipments.length === 0) return;

    // Pick random
    const randomShipment = activeShipments[Math.floor(Math.random() * activeShipments.length)];

    // Advance logic
    const flow = ['PENDING', 'PREPARING', 'READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED'];
    const currentIdx = flow.indexOf(randomShipment.status);

    if (currentIdx < flow.length - 1) {
        const nextStatus = flow[currentIdx + 1];
        try {
            await store.updateShipmentStatus(randomShipment.id, nextStatus);
            showToast(`Sim: ${randomShipment.tracking_number} -> ${nextStatus}`, 'info');
        } catch (e) {
            console.error('Sim error', e);
        }
    }
}

// Theme Logic removed from here (now in immediate setup)

// Start
init();
