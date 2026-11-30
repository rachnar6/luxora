import API from './api'; 

const API_URL = '/users'; // Relative to the base URL in api.js

/**
 * Sends a request for the current user to apply to be a seller.
 */
export const applyToBeSeller = async () => {
  // Token is automatically handled by the API interceptor
  const { data } = await API.post(`${API_URL}/apply-seller`, {});
  return data;
};

/**
 * Searches for users by a keyword (name or email).
 */
export const searchUsers = async (keyword) => {
    const { data } = await API.get(`${API_URL}/search?keyword=${keyword}`);
    return data;
};

/**
 * Fetches the seller profile.
 */
export const getSellerProfile = async () => {
    // Note: API already includes /api, so we just need /users/...
    const { data } = await API.get(`${API_URL}/seller/profile`);
    return data;
};

/**
 * Updates the seller profile.
 */
export const updateSellerProfile = async (profileData) => {
    const { data } = await API.put(`${API_URL}/seller/profile`, profileData);
    return data;
};

/**
 * Fetches the logged-in user's saved shipping addresses.
 */
export const getUserAddresses = async () => {
    const { data } = await API.get(`${API_URL}/addresses`);
    return data;
};

/**
 * Adds a new shipping address to the logged-in user's profile.
 */
export const addShippingAddress = async (address) => {
    const { data } = await API.post(`${API_URL}/addresses`, address);
    return data;
};