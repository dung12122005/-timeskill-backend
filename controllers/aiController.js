// @desc    General AI question endpoint for Study Focus page
// @route   POST /api/ai/ask
// @access  Private

exports.ask = async (req, res) => {
    const { question, systemPrompt } = req.body;

    if (!question || question.trim().length === 0)
        return res.status(400).json({ success: false, message: 'question is required' });
    if (question.length > 2000)
        return res.status(400).json({ success: false, message: 'question too long (max 2000 chars)' });

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
        return res.status(503).json({
            success: false,
            message: 'AI not configured. Add ANTHROPIC_API_KEY to .env'
        });
    }

    const defaultSystem = `Bạn là trợ lý học tập AI thông minh và thân thiện. Trả lời bằng tiếng Việt, ngắn gọn và thực tế (tối đa 300 từ). Dùng markdown nhẹ khi cần.`;

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
                model: 'claude-sonnet-4-20250514',
                max_tokens: 600,
                system: systemPrompt || defaultSystem,
                messages: [{ role: 'user', content: question.trim() }]
            })
        });

        if (!response.ok) {
            const err = await response.text();
            console.error('Anthropic error:', err);
            return res.status(502).json({ success: false, message: 'AI service error. Try again.' });
        }

        const data = await response.json();
        const answer = data.content?.[0]?.text || 'Xin lỗi, không thể trả lời lúc này.';

        res.json({ success: true, data: { question: question.trim(), answer } });
    } catch (error) {
        console.error('AI ask error:', error);
        res.status(500).json({ success: false, message: 'Error contacting AI', error: error.message });
    }
};

module.exports = exports;