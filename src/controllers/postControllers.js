const postSchema = require("../validations/postValidations");
const Post = require("../models/posts/posts");
const {ok,fail} = require("../error.js");


// fully que based and redis based system

// Create a new post
const createANewPost = async (req, res) => {
    try {
        const validationResult = postSchema.safeParse(req.body);
        console.log(`Validation result for user ${req.user._id}:`, validationResult);
        if (!validationResult.success) {
            return res.status(400).json(fail(400,"validation failed",validationResult.error.errors.map((err) => err.message)));
        }

        const { title, post_image } = validationResult.data;
        console.log(`Creating a new post for user ${req.user._id} with title: ${title} and image: ${post_image}`);
        const newPost = await new Post({
            title,
            post_image,
            userId: req.user._id,
        }).save();

        console.log(`New post created for user ${req.user._id}:`, newPost);

        await newPost.populate("userId", "name email"); // Populate user details
        console.log(`Populated user details for post: ${newPost._id}`);
        res.status(201).json(ok(newPost));
    } catch (err) {
        console.error(err);
        // Handle any errors
        res.status(500).json(fail(500,"An error occurred during a new Posts: " ,error));
    }
};

// Update a post
const updateANewPost = async (req, res) => {
    try {
        const { id } = req.query;
        const { title, post_image } = req.body;

        const updatedPost = await Post.findOneAndUpdate(
            { _id: id, isDeleted: false },
            { title, post_image, updated_on: Date.now() },
            { new: true },
        ).populate("userId", "name email");

        if (!updatedPost)
            return res.status(404).json(fail(404, "Post not found",null ));

        res.status(200).json(ok(updatedPost));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500,"Something went wrong",null));
    }
};

// Soft delete a post
const deleteAPost = async (req, res) => {
    try {
        const { id } = req.query;

        const post = await Post.findOneAndUpdate(
            { _id: id, isDeleted: false },
            { isDeleted: true },
            { new: true },
        );

        if (!post) return res.status(404).json(fail(404,"Post not found",null));

        res.status(200).json(ok({ message: "Post deleted successfully" }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500,"Something went wrong",null));
    }
};

// Get all posts (excluding deleted posts)
// we can use redis here
const getAllPosts = async (req, res) => {
    try { 
        console.log(`Fetching all posts for user: ${req.user._id}`);
        const posts = await Post.find({ isDeleted: false }).sort({ createdAt: -1 })
            .populate("userId", "name email")
            .populate("likes.userId", "name email")
            .populate("comments.userId", "name email");

        console.log(`Found posts for user: ${req.user._id}`, posts);

        res.status(200).json(ok(posts));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500,"Something went wrong",null));
    }
};

// Get a single post
const getAPost = async (req, res) => {
    try {
        const { id } = req.query;

        const post = await Post.findOne({ _id: id, isDeleted: false })
            .populate("userId", "name email")
            .populate("likes.userId", "name email")
            .populate("comments.userId", "name email");

        if (!post) return res.status(404).json(fail(404, "Post not found", null));

        res.status(200).json(ok(post));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

// Like a post
const likePost = async (req, res) => {
    try {
        const { postId } = req.query;

        const post = await Post.findOneAndUpdate(
            { _id: postId, isDeleted: false },
            { $addToSet: { likes: { userId: req.user._id } } },
            { new: true },
        ).populate("likes.userId", "name email");

        if (!post) return res.status(404).json(fail(404, "Post not found", null));

        res.status(200).json(ok({ message: "Post liked successfully", post }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

// Unlike a post
const unlikePost = async (req, res) => {
    try {
        const { postId } = req.query;

        const post = await Post.findOneAndUpdate(
            { _id: postId, isDeleted: false },
            { $pull: { likes: { userId: req.user._id } } },
            { new: true },
        ).populate("likes.userId", "name email");

        if (!post) return res.status(404).json(fail(404, "Post not found", null));

        res.status(200).json(ok({ message: "Post unliked successfully", post }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

// Add a comment
const addComment = async (req, res) => {
    try {
        const { postId } = req.query;
        const { text } = req.body;

        const post = await Post.findOneAndUpdate(
            { _id: postId, isDeleted: false },
            { $push: { comments: { userId: req.user._id, text } } },
            { new: true },
        ).populate("comments.userId", "name email");

        if (!post) return res.status(404).json(fail(404, "Post not found", null));

        res.status(200).json(ok({ message: "Comment added successfully", post }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

// Update a comment
const updateComment = async (req, res) => {
    try {
        const { postId, commentId } = req.query;
        const { text } = req.body;

        const post = await Post.findOneAndUpdate(
            { _id: postId, "comments._id": commentId, isDeleted: false },
            { $set: { "comments.$.text": text } },
            { new: true },
        ).populate("comments.userId", "name email");

        if (!post)
            return res
                .status(404)
                .json(fail(404, "Post or comment not found", null));

        res.status(200).json(ok({ message: "Comment updated successfully", post }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

// Delete a comment
const deleteComment = async (req, res) => {
    try {
        const { postId, commentId } = req.query;

        const post = await Post.findOneAndUpdate(
            { _id: postId, isDeleted: false },
            { $pull: { comments: { _id: commentId } } },
            { new: true },
        ).populate("comments.userId", "name email");

        if (!post)
            return res
                .status(404)
                .json(fail(404, "Post or comment not found", null));

        res.status(200).json(ok({ message: "Comment deleted successfully", post }));
    } catch (err) {
        console.error(err);
        res.status(500).json(fail(500, "Something went wrong", null));
    }
};

module.exports = {
    createANewPost,
    updateANewPost,
    deleteAPost,
    getAllPosts,
    getAPost,
    likePost,
    unlikePost,
    addComment,
    updateComment,
    deleteComment,
};
