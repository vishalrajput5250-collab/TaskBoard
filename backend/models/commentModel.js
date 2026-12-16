
const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
    {
        TaskId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            required: true
        },

        BoardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Board",
            required: true
        },

        UserId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        Message: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        timestamps: true
    }
);

const commentModel = mongoose.model("Comment", commentSchema);

module.exports = commentModel;
