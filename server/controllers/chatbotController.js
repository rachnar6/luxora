import asyncHandler from 'express-async-handler';
import Product from '../models/Product.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

// @desc    Get a response from the AI chatbot
// @route   POST /api/chatbot
// @access  Public
const getChatbotResponse = asyncHandler(async (req, res) => {
    const { query, chatHistory } = req.body;

    if (!query || !query.trim()) {
        return res.status(400).json({ message: 'Query is required.' });
    }

    // ── 1. Fetch relevant products from DB ─────────────────────────────────────
    let productSample = [];

    const searchKeywords = query
        .split(' ')
        .map(word => word.replace(/[^a-zA-Z0-9]/g, ''))
        .filter(word => word.length > 2);

    if (searchKeywords.length > 0) {
        const regex = new RegExp(searchKeywords.join('|'), 'i');
        productSample = await Product.find({
            $or: [
                { name:        { $regex: regex } },
                { description: { $regex: regex } },
                { category:    { $regex: regex } },
            ]
        }).limit(10);
    }

    if (productSample.length === 0) {
        const allProducts = await Product.find({});
        productSample = allProducts.sort(() => 0.5 - Math.random()).slice(0, 15);
    }

    const productContext = productSample
        .map(p => {
            const name     = p.name || 'Unnamed Product';
            const price    = typeof p.price === 'number' ? `₹${Math.round(p.price).toLocaleString('en-IN')}` : 'N/A';
            const stock    = p.countInStock > 0 ? `In Stock (${p.countInStock} left)` : 'Out of Stock';
            const category = p.category || 'General';
            const desc     = p.description ? p.description.substring(0, 100) : '';
            return `• ${name} | ${price} | ${stock} | ${category} | ${desc}`;
        })
        .join('\n');

    // ── 2. Build system context ────────────────────────────────────────────────
    // We inject the system prompt as the very first user→model exchange in history.
    // This works across ALL versions of the @google/generative-ai SDK.
    const systemUserTurn = {
        role: 'user',
        parts: [{
            text: `You are "Luxora Assistant", a friendly AI shopping assistant for Luxora e-commerce.
Rules:
- Recommend products ONLY from the list below. NEVER invent products.
- Always mention name and price when recommending.
- If the user asks for something not in the list, suggest the closest alternative.
- If unrelated to shopping, politely redirect.
- Keep replies concise and helpful.

Current product catalogue:
${productContext}`
        }]
    };

    const systemModelTurn = {
        role: 'model',
        parts: [{ text: "Got it! I'm Luxora Assistant, ready to help customers explore our product catalogue. I'll only recommend products from the list provided and keep my responses helpful and concise." }]
    };

    // ── 3. Format user chat history ────────────────────────────────────────────
    // Gemini requires alternating user/model turns, starting with 'user'.
    // The current query is sent via sendMessage — do NOT include it in history.
    let userHistory = [];
    if (Array.isArray(chatHistory) && chatHistory.length > 0) {
        let hist = [...chatHistory];

        // Drop the last entry if it's a user turn (it's the current query — already sent via sendMessage)
        if (hist[hist.length - 1]?.role === 'user') {
            hist = hist.slice(0, -1);
        }

        userHistory = hist
            .filter(msg => msg?.role && Array.isArray(msg.parts) && msg.parts.length > 0)
            .map(msg => ({
                role: msg.role === 'model' ? 'model' : 'user',
                parts: [{ text: (typeof msg.parts[0] === 'string' ? msg.parts[0] : msg.parts[0]?.text) || '' }],
            }))
            .filter(msg => msg.parts[0].text); // drop blank turns

        // Ensure history starts with 'user'
        while (userHistory.length > 0 && userHistory[0].role !== 'user') {
            userHistory.shift();
        }
    }

    // Full history = [system exchange] + [conversation so far]
    const fullHistory = [systemUserTurn, systemModelTurn, ...userHistory];

    // ── 4. Call Gemini (fast models with fallback) ───────────────────────────
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

    let aiResponse = null;
    let lastError = null;

    for (const modelName of candidateModels) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const chat = model.startChat({
                history: fullHistory,
                generationConfig: {
                    maxOutputTokens: 350,
                    temperature: 0.7,
                },
            });

            const result = await chat.sendMessage(query);
            aiResponse = result.response.text();
            if (aiResponse) break;
        } catch (err) {
            console.warn(`Model ${modelName} failed, trying next:`, err.message);
            lastError = err;
        }
    }

    if (!aiResponse) {
        throw new Error(lastError?.message || 'AI returned an empty response.');
    }

    res.json({ response: aiResponse });
});

export { getChatbotResponse };