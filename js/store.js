// Store - Supabase Version
// Depends on supabase_client.js being loaded

class Store {
    constructor() {
        this.orders = [];
        this.shipments = [];
        this.activity = [];
        this.subscriptions = [];
        this.currentUser = { role: 'ADMIN', id: 'ADMIN_001', name: 'Admin User' }; // Default Role
    }

    async init(authUser) {
        if (!authUser) return;

        // 1. Fetch Profile (Role)
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .single();

        if (profile) {
            this.currentUser = {
                id: authUser.id,
                email: authUser.email,
                role: profile.role || 'USER',
                name: profile.full_name || authUser.email.split('@')[0]
            };
        } else {
            // Fallback (e.g. first login before trigger runs)
            this.currentUser = { id: authUser.id, email: authUser.email, role: 'USER', name: 'User' };
        }

        // 2. Fetch Data (RLS will filter automatically!)
        await Promise.all([
            this.fetchOrders(),
            this.fetchShipments(),
            this.fetchActivity()
        ]);

        // Real-time Subscription
        const sub = supabase
            .channel('public:everything')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'shipments' }, payload => {
                this.fetchShipments().then(() => {
                    if (window.onStoreUpdate) window.onStoreUpdate('shipments');
                });
            })
            .subscribe();

        this.subscriptions.push(sub);

        // Notify App
        if (window.onStoreUpdate) window.onStoreUpdate('role_change');
    }

    // Removed setUserRole (Mock) - Role is now from DB

    async fetchOrders() {
        const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
        if (error) {
            console.error('Error fetching orders:', error);
            return;
        }
        this.orders = data;
        return data;
    }

    async fetchShipments() {
        // Filter soft deleted items
        const { data, error } = await supabase.from('shipments')
            .select('*')
            .eq('is_deleted', false)
            .order('updated_at', { ascending: false });

        if (error) {
            console.error('Error fetching shipments:', error);
            return;
        }
        this.shipments = data;
        return data;
    }

    async fetchActivity() {
        const { data, error } = await supabase.from('activity_logs').select('*').order('timestamp', { ascending: false }).limit(50);
        if (error) {
            console.error('Error fetching activity:', error);
            return;
        }
        this.activity = data;
        return data;
    }

    // Getters with Role Logic
    getShipments() {
        return this.filterByRole(this.shipments);
    }

    getOrders() { return this.orders; } // Orders usually public or unrelated to role in this prototype ctx
    getActivity() { return this.activity; }

    filterByRole(data) {
        // RLS (Row Level Security) on the server already filtered the data for us!
        return data;
    }

    // Async Actions
    async createShipment(data) {
        const newShipment = {
            id: generateId('SH'),
            tracking_number: data.tracking_number || `TRK${Date.now()}`,
            order_id: data.order_id,
            carrier: data.carrier,
            weight: parseFloat(data.weight || 0),
            note: data.note,
            user_id: this.currentUser.id, // Assign Ownership

            // New Fields
            box_size: data.box_size || 'S',
            quantity: parseInt(data.quantity || 1),
            declared_value: parseFloat(data.declared_value || 0),
            shipping_cost: parseFloat(data.shipping_cost || 0),
            is_deleted: false,

            status: 'PENDING',
            history: [
                { status: 'PENDING', timestamp: new Date().toISOString(), by: this.currentUser.name }
            ]
        };

        const { data: inserted, error } = await supabase.from('shipments').insert([newShipment]).select();

        if (error) {
            console.error('Create failed', error);
            throw error;
        }

        await supabase.from('orders').update({ status: 'SHIPPING_CREATED' }).eq('id', data.order_id);
        this.logActivity('Created Shipment', `Created shipment ${newShipment.id} (Cost: ${newShipment.shipping_cost})`);
        await this.fetchShipments();
        return inserted[0];
    }

    async updateShipmentStatus(id, newStatus, trackingNumber = null) {
        const shipment = this.shipments.find(s => s.id === id);
        if (!shipment) return;

        const newHistory = [
            ...shipment.history,
            { status: newStatus, timestamp: new Date().toISOString(), by: this.currentUser.name }
        ];

        const updates = {
            status: newStatus,
            history: newHistory,
            updated_at: new Date().toISOString()
        };

        if (trackingNumber) updates.tracking_number = trackingNumber;

        const { error } = await supabase.from('shipments').update(updates).eq('id', id);

        if (error) throw error;

        if (error) throw error;

        this.logActivity('Updated Status', `Shipment ${id} status changed to ${newStatus}`);

        // Auto-Notify (TRIGGERED)
        try {
            // For Prototype: Use the provided Test ID for ALL customers
            const TEST_LINE_ID = 'Ua6c19660425e1ffe014588577d560588';
            await this.sendLineNotification(id, TEST_LINE_ID);
            console.log(`Auto-notification triggering for ${id}`);
        } catch (notifyErr) {
            console.warn('Auto-notify failed (Function not deployed?):', notifyErr.message);
        }

        await this.fetchShipments();
    }

    async updateShipmentDetails(id, data) {
        // Updates specific fields
        const updates = {
            weight: parseFloat(data.weight || 0),
            box_size: data.box_size,
            quantity: parseInt(data.quantity || 1),
            declared_value: parseFloat(data.declared_value || 0),
            shipping_cost: parseFloat(data.shipping_cost || 0),
            tracking_number: data.tracking_number,
            note: data.note,
            carrier: data.carrier,
            updated_at: new Date().toISOString()
        };

        const { error } = await supabase.from('shipments').update(updates).eq('id', id);
        if (error) throw error;

        this.logActivity('Updated Details', `Updated details for shipment ${id}`);
        await this.fetchShipments();
    }

    async deleteShipment(id) {
        // Soft Delete
        const { error } = await supabase.from('shipments').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;

        this.logActivity('Deleted Shipment', `Soft deleted shipment ${id}`);
        await this.fetchShipments();
    }

    async logActivity(action, details) {
        await supabase.from('activity_logs').insert([{
            action,
            details,
            user: this.currentUser.name,
            timestamp: new Date().toISOString()
        }]);
        this.fetchActivity();
    }

    async sendLineNotification(shipmentId, lineUserId) {
        const shipment = this.shipments.find(s => s.id === shipmentId);
        if (!shipment) throw new Error("Shipment not found");

        // Call Edge Function
        const { data, error } = await supabase.functions.invoke('push-line-oa', {
            body: {
                userId: lineUserId,
                message: `สถานะพัสดุของคุณคือ: ${shipment.status}`,
                tracking: shipment.tracking_number
            }
        });

        if (error) throw error;

        this.logActivity('Notification Sent', `Sent LINE OA message to ${lineUserId}`);
        return data;
    }

    getDashboardStats() {
        const shipments = this.getShipments(); // Use filtered list

        const totalCost = shipments.reduce((sum, s) => sum + (parseFloat(s.shipping_cost) || 0), 0);

        return {
            toPack: shipments.filter(s => s.status === 'PENDING' || s.status === 'PREPARING').length,
            ready: shipments.filter(s => s.status === 'READY_TO_SHIP').length,
            shippedToday: shipments.filter(s => {
                const isShipped = ['SHIPPED', 'IN_TRANSIT', 'DELIVERED'].includes(s.status);
                if (!isShipped) return false;

                const history = Array.isArray(s.history) ? s.history : JSON.parse(s.history || '[]');
                const shippedEvent = history.find(h => h.status === 'SHIPPED');
                if (!shippedEvent) return false;

                const date = new Date(shippedEvent.timestamp).toDateString();
                const today = new Date().toDateString();
                return date === today;
            }).length,
            delivered: shipments.filter(s => s.status === 'DELIVERED').length,
            totalCost: totalCost
        };
    }

    // Helper to join customer data
    getShipmentsWithCustomer() {
        // Use filtered shipments
        return this.getShipments().map(s => {
            const order = this.orders.find(o => o.id === s.order_id);
            const customer = order ? {
                name: order.customer_name,
                phone: order.customer_phone,
                address: order.customer_address
            } : { name: 'Unknown', phone: '-', address: '-' };

            return { ...s, customer };
        });
    }

    async reset() {
        if (confirm("WARNING: This will HARD DELETE all shipments and logs via API. Use for DEV only.")) {
            await supabase.from('shipments').delete().neq('id', '0');
            await supabase.from('activity_logs').delete().neq('id', 0);
            await supabase.from('orders').update({ status: 'PAID' }).neq('id', '0');
            location.reload();
        }
    }
}

const store = new Store();
