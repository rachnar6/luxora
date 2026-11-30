import API from './api';

export const getAIResponse = async (query, chatHistory) => {
    // This hits http://localhost:5000/api/chatbot
    const { data } = await API.post('/chatbot', { query, chatHistory });
    return data.response;
};