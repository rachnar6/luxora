import API from './api';

const API_URL = '/wishlist';

// --- CORE WISHLIST FUNCTIONS ---

export const getMyWishlists = async () => {
  const { data } = await API.get(API_URL);
  return data;
};

export const createWishlist = async (name, validUntil) => {
  const body = { name, validUntil: validUntil || null };
  const { data } = await API.post(API_URL, body);
  return data;
};

export const addItemToWishlist = async (wishlistId, productId) => {
  const { data } = await API.post(`${API_URL}/${wishlistId}/items`, { productId });
  return data;
};

export const removeItemFromWishlist = async (wishlistId, itemId) => {
  await API.delete(`${API_URL}/${wishlistId}/items/${itemId}`);
};

export const deleteWishlist = async (wishlistId) => {
    await API.delete(`${API_URL}/${wishlistId}`);
};

// --- SHARING & VIEWING FUNCTIONS ---

export const getWishlistById = async (wishlistId) => {
    const { data } = await API.get(`${API_URL}/${wishlistId}`);
    return data;
};

export const updateShareList = async (wishlistId, sharedWithIds) => {
    const { data } = await API.put(`${API_URL}/${wishlistId}/share`, { sharedWith: sharedWithIds });
    return data;
};

export const getSharedWithMe = async () => {
    const { data } = await API.get(`${API_URL}/shared-with-me`);
    return data;
};

// --- INTERACTIVE FUNCTIONS ---

export const rateWishlistItem = async (wishlistId, itemId, voteType) => {
  const { data } = await API.post(`${API_URL}/${wishlistId}/items/${itemId}/rate`, { voteType });
  return data;
};

export const addNote = async (wishlistId, itemId, note) => {
    const { data } = await API.put(`${API_URL}/${wishlistId}/items/${itemId}/note`, { note });
    return data;
};

export const addChatMessage = async (wishlistId, text) => {
    const { data } = await API.post(`${API_URL}/${wishlistId}/chat`, { text });
    return data;
};

// --- PUBLIC SHARING FUNCTIONS ---

export const generateShareLink = async (wishlistId) => {
    const { data } = await API.post(`${API_URL}/${wishlistId}/generate-share-link`);
    return data;
};

export const getSharedWishlist = async (shareToken) => {
    const { data } = await API.get(`${API_URL}/shared/${shareToken}`);
    return data;
};

export const addComment = async (wishlistToken, productId, text) => {
    const { data } = await API.post(`${API_URL}/shared/${wishlistToken}/comment`, { productId, text });
    return data;
};

export const voteOnItem = async (wishlistToken, productId) => {
    const { data } = await API.post(`${API_URL}/shared/${wishlistToken}/vote`, { productId });
    return data;
};