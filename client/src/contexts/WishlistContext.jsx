import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { 
    getMyWishlists, 
    createWishlist, 
    addItemToWishlist, 
    removeItemFromWishlist, 
    deleteWishlist,
    getSharedWithMe // 👈 ADDED THIS IMPORT
} from '../services/wishlistService';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();

export const WishlistProvider = ({ children }) => {
    const { user, token } = useAuth();
    const [wishlists, setWishlists] = useState([]);
    const [sharedWishlists, setSharedWishlists] = useState([]); // 👈 Keeping this state
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Fetch User's Own Wishlists
    const fetchWishlists = useCallback(async () => {
        if (user && token) {
            setLoading(true);
            try {
                const data = await getMyWishlists();
                setWishlists(data);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to fetch wishlists');
            } finally {
                setLoading(false);
            }
        } else {
            setWishlists([]);
        }
    }, [user, token]);

    // Fetch Wishlists Shared with the User
    const fetchSharedWithMe = useCallback(async () => {
        if (user && token) {
            try {
                const data = await getSharedWithMe();
                setSharedWishlists(data);
            } catch (err) {
                console.error("Failed to fetch shared wishlists", err);
            }
        } else {
            setSharedWishlists([]);
        }
    }, [user, token]);

    // ✅ THE FIX: Call BOTH fetchers whenever the user/token changes
    useEffect(() => {
        if (user && token) {
            fetchWishlists();
            fetchSharedWithMe();
        }
    }, [fetchWishlists, fetchSharedWithMe, user, token]);

    const createNewWishlist = async (name, validUntil) => {
        if (!user) return;
        try {
            const newWishlist = await createWishlist(name, validUntil);
            setWishlists(currentWishlists => [newWishlist, ...currentWishlists]);
            return newWishlist;
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create wishlist');
            throw err;
        }
    };

    const addItem = async (wishlistId, productId) => {
        if (!user) return;
        try {
            const updatedWishlist = await addItemToWishlist(wishlistId, productId);
            setWishlists(currentWishlists =>
                currentWishlists.map(w => w._id === wishlistId ? updatedWishlist : w)
            );
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to add item');
            throw err;
        }
    };
    
    const removeItem = async (wishlistId, itemId) => {
        if (!user) return;
        try {
            await removeItemFromWishlist(wishlistId, itemId);
            fetchWishlists();
            fetchSharedWithMe(); // Refresh shared lists too if needed
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to remove item');
            throw err;
        }
    };

    const removeWishlist = async (wishlistId) => {
        if (!user) return;
        try {
            await deleteWishlist(wishlistId);
            setWishlists(currentWishlists => currentWishlists.filter(w => w._id !== wishlistId));
            setSharedWishlists(currentShared => currentShared.filter(w => w._id !== wishlistId));
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to delete wishlist');
        }
    };

    return (
        <WishlistContext.Provider 
            value={{ 
                wishlists, 
                sharedWishlists, // 👈 Exporting this
                loading, 
                error, 
                createNewWishlist, 
                addItem, 
                removeItem, 
                removeWishlist, 
                fetchWishlists, 
                fetchSharedWithMe // 👈 Exporting this
            }}
        >
            {children}
        </WishlistContext.Provider>
    );
};

export const useWishlist = () => useContext(WishlistContext);