// Mock Data for Shipping Module

// Simulated User
const CURRENT_USER = {
    id: 'USR-001',
    name: 'Admin User',
    role: 'ADMIN',
    email: 'admin@logistics.com'
};

// Simulated Orders (from an e-commerce platform)
const MOCK_ORDERS = [
    { id: 'ORD-001', customer_name: 'สมชาย ใจดี', customer_phone: '081-234-5678', customer_address: '123 ถ.สุขุมวิท, กรุงเทพฯ', total_weight: 0.9, total_price: 1500, status: 'PAID', created_at: '2023-10-26T09:00:00Z' },
    { id: 'ORD-002', customer_name: 'สมหญิง รักดี', customer_phone: '089-999-8888', customer_address: '456 ถ.สาทร, กรุงเทพฯ', total_weight: 3.0, total_price: 4500, status: 'PAID', created_at: '2023-10-26T10:30:00Z' },
    { id: 'ORD-003', customer_name: 'บ็อบ ผู้ระเหมาก่อสร้าง', customer_phone: '082-333-4444', customer_address: '789 ถ.พระราม 9, กรุงเทพฯ', total_weight: 0.1, total_price: 500, status: 'PAID', created_at: '2023-10-26T11:15:00Z' },
    { id: 'ORD-004', customer_name: 'อลิซ วันเดอร์แลนด์', customer_phone: '090-111-2222', customer_address: '101 หมู่บ้านหรรษา, เชียงใหม่', total_weight: 1.5, total_price: 2000, status: 'PENDING_PAYMENT', created_at: '2023-10-26T12:00:00Z' }
];

// Status Definitions with Thai Labels
const SHIPMENT_STATUSES = {
    PENDING: { label: 'รอเตรียมพัสดุ', color: 'bg-gray-200' },
    PREPARING: { label: 'กำลังแพ็ค', color: 'bg-indigo-100 text-indigo-800' },
    READY_TO_SHIP: { label: 'รอขนส่งเข้ารับ', color: 'bg-blue-100 text-blue-800' },
    SHIPPED: { label: 'ขนส่งเข้ารับแล้ว', color: 'bg-purple-100 text-purple-800' },
    IN_TRANSIT: { label: 'อยู่ระหว่างจัดส่ง', color: 'bg-yellow-100 text-yellow-800' },
    DELIVERED: { label: 'จัดส่งสำเร็จ', color: 'bg-green-100 text-green-800' },
    FAILED_DELIVERY: { label: 'นำส่งไม่สำเร็จ', color: 'bg-red-100 text-red-800' },
    RETURNED: { label: 'ตีกลับ', color: 'bg-red-200 text-red-900' },
    CANCELLED: { label: 'ยกเลิก', color: 'bg-gray-400 text-white' }
};

// Initial Shipments (Empty as we expect DB now, but good for structure ref)
const INITIAL_SHIPMENTS = [];
