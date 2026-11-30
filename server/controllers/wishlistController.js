import asyncHandler from 'express-async-handler';
import Wishlist from '../models/wishlistModel.js';
import crypto from 'crypto';

// --- CORE MULTI-WISHLIST FUNCTIONS ---

// @desc    Get logged-in user's own wishlists
const getMyWishlists = asyncHandler(async (req, res) => {
    const wishlists = await Wishlist.find({ user: req.user._id })
        .populate('items.product', 'name image price')
        .populate('sharedWith', 'name email')
        .sort({ createdAt: -1 });
    res.json(wishlists);
});

// @desc    Get wishlists shared WITH the logged-in user (Rachna's view)
const getSharedWithMe = asyncHandler(async (req, res) => {
    const wishlists = await Wishlist.find({ sharedWith: req.user._id })
        .populate('user', 'name email')
        .populate('items.product', 'name image price')
        .sort({ lastAccessed: -1 });
    res.json(wishlists);
});

// @desc    Create a new wishlist
const createWishlist = asyncHandler(async (req, res) => {
    const { name, validUntil } = req.body;
    if (!name || name.trim() === '') {
        res.status(400);
        throw new Error('Wishlist name is required.');
    }
    const wishlist = await Wishlist.create({
        user: req.user._id,
        name: name,
        validUntil: validUntil || null,
        lastAccessed: new Date(),
    });
    res.status(201).json(wishlist);
});

// @desc    Add item to wishlist
const addItemToWishlist = asyncHandler(async (req, res) => {
    const { productId } = req.body;
    const wishlist = await Wishlist.findById(req.params.id);

    if (wishlist && wishlist.user.equals(req.user._id)) {
        const itemExists = wishlist.items.find(
            (item) => item.product && item.product.toString() === productId
        );
        if (itemExists) {
            return res.status(400).json({ message: 'Item already in this wishlist' });
        }
        wishlist.items.push({ product: productId });
        wishlist.lastAccessed = new Date();
        await wishlist.save();
        const populatedWishlist = await Wishlist.findById(wishlist._id).populate('items.product');
        res.status(201).json(populatedWishlist);
    } else {
        res.status(404);
        throw new Error('Wishlist not found or unauthorized.');
    }
});

// @desc    Remove item from wishlist
const removeItemFromWishlist = asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findById(req.params.id);
    if (wishlist && wishlist.user.equals(req.user._id)) {
        wishlist.items = wishlist.items.filter(item => item._id.toString() !== req.params.itemId);
        wishlist.lastAccessed = new Date();
        await wishlist.save();
        res.json({ message: 'Item removed' });
    } else {
        res.status(404);
        throw new Error('Wishlist not found or unauthorized.');
    }
});

// @desc    Delete a wishlist
const deleteWishlist = asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findById(req.params.id);
    if (wishlist && wishlist.user.equals(req.user._id)) {
        await wishlist.deleteOne();
        res.json({ message: 'Wishlist removed' });
    } else {
        res.status(404);
        throw new Error('Wishlist not found or unauthorized.');
    }
});

// --- SHARING & RATING FUNCTIONS ---

// @desc    Get a specific wishlist by ID
const getWishlistById = asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findByIdAndUpdate(
        req.params.id, 
        { lastAccessed: new Date() }, 
        { new: true }
    )
        .populate('items.product', 'name price image')
        .populate('user', 'name')
        .populate('sharedWith', 'name email')
        .populate('items.ratings.user', 'name')
        .populate('chat.user', 'name');

    if (wishlist) {
        const isOwner = wishlist.user.equals(req.user._id);
        const isSharedWith = wishlist.sharedWith.some(user => user._id.equals(req.user._id));
        if (isOwner || isSharedWith) {
            res.json(wishlist);
        } else {
            res.status(403);
            throw new Error('Access denied.');
        }
    } else {
        res.status(404);
        throw new Error('Wishlist not found');
    }
});

// @desc    Update sharing list
const updateShareList = asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findById(req.params.id);
    if (wishlist && wishlist.user.equals(req.user._id)) {
        wishlist.sharedWith = req.body.sharedWith;
        wishlist.lastAccessed = new Date();
        await wishlist.save();
        const populated = await wishlist.populate('sharedWith', 'name email');
        res.json(populated);
    } else {
        res.status(404);
        throw new Error('Wishlist not found or unauthorized.');
    }
});

// @desc    Rate/Vote an item
const rateWishlistItem = asyncHandler(async (req, res) => {
    const { id: wishlistId, itemId } = req.params;
    const { voteType } = req.body;
    const userId = req.user._id;

    const wishlist = await Wishlist.findById(wishlistId);
    if (!wishlist) { res.status(404); throw new Error('Wishlist not found.'); }

    const item = wishlist.items.id(itemId);
    if (!item) { res.status(404); throw new Error('Item not found.'); }

    if (!item.ratings) item.ratings = [];
    const existingRating = item.ratings.find(r => r.user.equals(userId));

    if (existingRating) {
        if (existingRating.vote === voteType) item.ratings.pull(existingRating._id);
        else existingRating.vote = voteType;
    } else {
        item.ratings.push({ user: userId, vote: voteType });
    }
    
    await wishlist.save();
    const updated = await Wishlist.findById(wishlistId).populate('items.ratings.user', 'name');
    res.json(updated);
});

// @desc    Add Chat Message
const addChatMessage = asyncHandler(async (req, res) => {
    const { text } = req.body;
    const wishlist = await Wishlist.findById(req.params.id);
    if (!wishlist) { res.status(404); throw new Error('Wishlist not found.'); }

    const message = { user: req.user._id, text };
    if (!wishlist.chat) wishlist.chat = [];
    wishlist.chat.push(message);
    await wishlist.save();
    res.status(201).json(message);
});

// --- STUBS FOR OTHER FUNCTIONS ---
const generateShareLink = asyncHandler(async (req, res) => { /* logic */ res.json({ msg: 'Generated' }); });
const getSharedWishlist = asyncHandler(async (req, res) => { /* logic */ res.json({ msg: 'Shared Data' }); });
const addComment = asyncHandler(async (req, res) => { /* logic */ res.json({ msg: 'Comment Added' }); });
const addNoteToWishlistItem = asyncHandler(async (req, res) => {
    const wishlist = await Wishlist.findById(req.params.id);
    const item = wishlist.items.id(req.params.itemId);
    item.note = req.body.note;
    await wishlist.save();
    res.json(wishlist);
});

// --- EXPORTS ---
export { 
    getMyWishlists, 
    createWishlist, 
    getWishlistById, 
    addItemToWishlist,
    removeItemFromWishlist, 
    deleteWishlist, 
    updateShareList, 
    getSharedWithMe,
    generateShareLink, 
    getSharedWishlist, 
    addComment, 
    rateWishlistItem,
    addNoteToWishlistItem, 
    addChatMessage
};