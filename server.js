const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration
const CONFIG = {
    SOURCE_API: process.env.SOURCE_API || 'https://osint.invalidayushh.workers.dev',
    DEFAULT_KEY: process.env.DEFAULT_KEY || 'free-hai',
    CREDIT_COST: parseInt(process.env.CREDIT_COST) || 1,
    DEVELOPER_NAME: process.env.DEVELOPER_NAME || '@LUFFY_497',
    ADMIN_KEY: process.env.ADMIN_KEY || 'LUFFY_497'
};

// In-memory credit store
const creditStore = {};

// Middleware
app.use(cors());
app.use(express.json());

// ============ HEALTH & ROOT ENDPOINTS ============

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        developer: CONFIG.DEVELOPER_NAME
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'Proxy API Service',
        version: '1.0.0',
        developer: CONFIG.DEVELOPER_NAME,
        endpoints: {
            '/num': 'GET - Get mobile number details (requires key & q)',
            '/tg': 'GET - Get Telegram details (requires key & q)',
            '/generate-key': 'POST - Generate new user key (admin only)',
            '/generate-keys': 'POST - Generate multiple user keys (admin only)',
            '/add-credits': 'POST - Add credits to user (admin only)',
            '/check-credits': 'GET - Check user credits balance',
            '/admin/users': 'GET - List all users (admin only)',
            '/health': 'GET - Health check'
        }
    });
});

// ============ HELPER FUNCTIONS ============

// Check and deduct credits
function checkAndDeductCredits(userKey) {
    if (!creditStore[userKey]) {
        return { success: false, message: 'Invalid or expired key', remainingCredits: 0 };
    }
    
    if (creditStore[userKey] < CONFIG.CREDIT_COST) {
        return { 
            success: false, 
            message: `Insufficient credits. Need ${CONFIG.CREDIT_COST}, have ${creditStore[userKey]}`, 
            remainingCredits: creditStore[userKey] 
        };
    }
    
    creditStore[userKey] -= CONFIG.CREDIT_COST;
    return { success: true, remainingCredits: creditStore[userKey] };
}

// Generate unique key
function generateUserKey(username) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 6);
    return `${username}_${timestamp}_${random}`;
}

// ============ ADMIN ROUTES ============

// 1. Generate Single User Key
app.post('/generate-key', (req, res) => {
    try {
        const { adminKey, username, credits } = req.body;
        
        // Verify admin
        if (adminKey !== CONFIG.ADMIN_KEY) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized: Invalid admin key',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        // Validate input
        if (!username) {
            return res.status(400).json({
                success: false,
                message: 'Username is required',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!credits || credits <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid credits amount is required (minimum 1)',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        // Generate unique key
        const userKey = generateUserKey(username);
        
        // Add credits to user
        if (!creditStore[userKey]) {
            creditStore[userKey] = 0;
        }
        creditStore[userKey] += credits;
        
        // Response with generated key
        res.json({
            success: true,
            message: 'User key generated successfully',
            user_key: userKey,
            credits: credits,
            total_credits: creditStore[userKey],
            api_endpoints: {
                num: `/num?key=${userKey}&q={mobile_number}`,
                tg: `/tg?key=${userKey}&q={tg_id_or_username}`,
                check_credits: `/check-credits?key=${userKey}`
            },
            developer: CONFIG.DEVELOPER_NAME
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// 2. Generate Multiple User Keys
app.post('/generate-keys', (req, res) => {
    try {
        const { adminKey, users } = req.body;
        
        if (adminKey !== CONFIG.ADMIN_KEY) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized: Invalid admin key',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!users || !Array.isArray(users) || users.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Provide users array with username and credits',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const generatedKeys = [];
        
        users.forEach(({ username, credits }) => {
            if (!username || !credits || credits <= 0) {
                return;
            }
            
            const userKey = generateUserKey(username);
            
            if (!creditStore[userKey]) {
                creditStore[userKey] = 0;
            }
            creditStore[userKey] += credits;
            
            generatedKeys.push({
                username: username,
                user_key: userKey,
                credits: credits,
                total_credits: creditStore[userKey]
            });
        });
        
        res.json({
            success: true,
            total_keys: generatedKeys.length,
            keys: generatedKeys,
            developer: CONFIG.DEVELOPER_NAME
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// 3. Add Credits to Existing User
app.post('/add-credits', (req, res) => {
    try {
        const { adminKey, key, amount } = req.body;
        
        if (adminKey !== CONFIG.ADMIN_KEY) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized: Invalid admin key',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!key || !amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request. Provide key (user) and amount (positive number)',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!creditStore[key]) {
            creditStore[key] = 0;
        }
        
        creditStore[key] += amount;
        
        res.json({
            success: true,
            message: `Added ${amount} credits to ${key}`,
            totalCredits: creditStore[key],
            developer: CONFIG.DEVELOPER_NAME
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// 4. Check User Credits
app.get('/check-credits', (req, res) => {
    try {
        const { key } = req.query;
        
        if (!key) {
            return res.status(400).json({
                success: false,
                message: 'Key parameter is required',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const credits = creditStore[key] || 0;
        
        res.json({
            success: true,
            key: key,
            credits: credits,
            creditCost: CONFIG.CREDIT_COST,
            developer: CONFIG.DEVELOPER_NAME
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// 5. List All Users (Admin Only)
app.get('/admin/users', (req, res) => {
    try {
        const { adminKey } = req.query;
        
        if (adminKey !== CONFIG.ADMIN_KEY) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized: Invalid admin key',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const users = Object.keys(creditStore).map(key => ({
            user: key,
            credits: creditStore[key]
        }));
        
        res.json({
            success: true,
            totalUsers: users.length,
            users: users,
            developer: CONFIG.DEVELOPER_NAME
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// ============ PROXY ENDPOINTS ============

// 6. Proxy: /num endpoint
app.get('/num', async (req, res) => {
    try {
        const { key, q } = req.query;
        
        if (!key) {
            return res.status(400).json({
                success: false,
                message: 'Missing API key. Provide key parameter',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!q) {
            return res.status(400).json({
                success: false,
                message: 'Missing query parameter. Provide q (mobile number)',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const creditCheck = checkAndDeductCredits(key);
        if (!creditCheck.success) {
            return res.status(403).json({
                success: false,
                message: creditCheck.message,
                credits_remaining: creditCheck.remainingCredits || 0,
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const sourceResponse = await axios({
            method: 'get',
            url: `${CONFIG.SOURCE_API}/num`,
            params: {
                key: CONFIG.DEFAULT_KEY,
                q: q
            },
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const clonedResponse = {
            ...sourceResponse.data,
            developer: CONFIG.DEVELOPER_NAME,
            credits_remaining: creditCheck.remainingCredits,
            credits_used: CONFIG.CREDIT_COST,
            proxy_info: {
                source: CONFIG.SOURCE_API,
                timestamp: new Date().toISOString()
            }
        };
        
        res.json(clonedResponse);
        
    } catch (error) {
        console.error('Error in /num:', error.message);
        
        if (error.code === 'ECONNABORTED') {
            return res.status(504).json({
                success: false,
                message: 'Source API timeout',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (error.response) {
            return res.status(error.response.status || 500).json({
                success: false,
                message: 'Source API error',
                error: error.response.data || error.message,
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// 7. Proxy: /tg endpoint
app.get('/tg', async (req, res) => {
    try {
        const { key, q } = req.query;
        
        if (!key) {
            return res.status(400).json({
                success: false,
                message: 'Missing API key. Provide key parameter',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (!q) {
            return res.status(400).json({
                success: false,
                message: 'Missing query parameter. Provide q (tg_id or @username)',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const creditCheck = checkAndDeductCredits(key);
        if (!creditCheck.success) {
            return res.status(403).json({
                success: false,
                message: creditCheck.message,
                credits_remaining: creditCheck.remainingCredits || 0,
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        const sourceResponse = await axios({
            method: 'get',
            url: `${CONFIG.SOURCE_API}/tg`,
            params: {
                key: CONFIG.DEFAULT_KEY,
                q: q
            },
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const clonedResponse = {
            ...sourceResponse.data,
            developer: CONFIG.DEVELOPER_NAME,
            credits_remaining: creditCheck.remainingCredits,
            credits_used: CONFIG.CREDIT_COST,
            proxy_info: {
                source: CONFIG.SOURCE_API,
                timestamp: new Date().toISOString()
            }
        };
        
        res.json(clonedResponse);
        
    } catch (error) {
        console.error('Error in /tg:', error.message);
        
        if (error.code === 'ECONNABORTED') {
            return res.status(504).json({
                success: false,
                message: 'Source API timeout',
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        if (error.response) {
            return res.status(error.response.status || 500).json({
                success: false,
                message: 'Source API error',
                error: error.response.data || error.message,
                developer: CONFIG.DEVELOPER_NAME
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            developer: CONFIG.DEVELOPER_NAME
        });
    }
});

// ============ START SERVER ============

app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Proxy API running on port ${PORT}`);
    console.log(`📡 Developer: ${CONFIG.DEVELOPER_NAME}`);
    console.log(`🔗 Source API: ${CONFIG.SOURCE_API}`);
    console.log(`💳 Credit cost per request: ${CONFIG.CREDIT_COST}`);
    console.log(`🔑 Admin Key: ${CONFIG.ADMIN_KEY}`);
    console.log(`📊 Total Users: ${Object.keys(creditStore).length}`);
});

// Handle unhandled errors
process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});