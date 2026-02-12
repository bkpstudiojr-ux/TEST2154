/**
 * Carrier Integration Logic
 * Unifies different carrier APIs (Flash, Kerry, etc.) into a single interface.
 */

class CarrierAdapter {
    constructor(provider) {
        this.provider = provider.toUpperCase();
    }

    async bookShipment(order, details) {
        console.log(`[${this.provider}] Booking shipment for Order ${order.id}...`);
        
        // Simulate API Network Delay
        await new Promise(r => setTimeout(r, 1500));

        // Mock Response based on Provider
        const tracking = this.generateMockTracking();
        const labelUrl = this.generateMockLabelUrl(tracking);

        return {
            success: true,
            tracking_number: tracking,
            carrier: this.provider,
            shipping_cost: this.calculateMockCost(details.weight),
            label_url: labelUrl,
            meta: {
                booking_id: 'BK-' + Math.random().toString(36).substr(2, 9),
                timestamp: new Date().toISOString()
            }
        };
    }

    generateMockTracking() {
        const randomNum = Math.floor(10000000 + Math.random() * 90000000);
        switch (this.provider) {
            case 'FLASH': return `TH${randomNum}A`; // Flash format (example)
            case 'KERRY': return `KEA${randomNum}`; // Kerry format
            case 'JMT': return `82${randomNum}`; // J&T format
            case 'THAI_POST': return `EF${randomNum}TH`; // EMS format
            default: return `XX${randomNum}`;
        }
    }

    generateMockLabelUrl(tracking) {
        // In real world, this would be a PDF URL from the API
        return `https://via.placeholder.com/400x600?text=LABEL+${this.provider}+${tracking}`;
    }

    calculateMockCost(weight) {
        const w = parseFloat(weight || 1);
        const baseRates = { 'FLASH': 25, 'KERRY': 40, 'JMT': 30, 'THAI_POST': 35 };
        const rate = baseRates[this.provider] || 30;
        return rate + (w * 10);
    }

    async cancelShipment(tracking) {
        console.log(`[${this.provider}] Cancelling ${tracking}...`);
        await new Promise(r => setTimeout(r, 1000));
        return { success: true };
    }
}

// Factory
const CarrierFactory = {
    get(carrierName) {
        return new CarrierAdapter(carrierName);
    }
};

window.CarrierFactory = CarrierFactory;
