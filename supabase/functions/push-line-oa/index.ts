import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const LINE_CHANNEL_ACCESS_TOKEN = Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN');

serve(async (req) => {
    // CORS Helper
    if (req.method === 'OPTIONS') {
        return new Response('ok', {
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
            }
        })
    }

    try {
        const { userId, message, tracking } = await req.json()

        if (!LINE_CHANNEL_ACCESS_TOKEN) {
            throw new Error('LINE_CHANNEL_ACCESS_TOKEN is not set')
        }

        // LINE Messaging API: Push Message
        const res = await fetch('https://api.line.me/v2/bot/message/push', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`,
            },
            body: JSON.stringify({
                to: userId, // User ID (Uxxxxxxxx...) not Phone Number!
                messages: [
                    {
                        type: "flex",
                        altText: `อัปเดตสถานะพัสดุ: ${tracking}`,
                        contents: {
                            type: "bubble",
                            body: {
                                type: "box",
                                layout: "vertical",
                                contents: [
                                    { type: "text", text: "📦 สถานะพัสดุอัปเดต", weight: "bold", size: "xl", color: "#1DB446" },
                                    { type: "separator", margin: "md" },
                                    { type: "text", text: `เลขพัสดุ: ${tracking}`, size: "sm", margin: "md", color: "#555555" },
                                    { type: "text", text: message, size: "md", margin: "sm", wrap: true }
                                ]
                            }
                        }
                    }
                ]
            })
        })

        const data = await res.json()

        if (!res.ok) {
            return new Response(JSON.stringify({ error: data }), {
                status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
            })
        }

        return new Response(
            JSON.stringify({ success: true, data }),
            { headers: { "Content-Type": "application/json", 'Access-Control-Allow-Origin': '*' } },
        )
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", 'Access-Control-Allow-Origin': '*' },
        })
    }
})
