
const mongoose = require("mongoose");

const boardSchema = new mongoose.Schema(
    {
        Name: {
            type: String,
            required: true,
            trim: true
        },

        Description: {
            type: String,
            default: ""
        },

        Owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        Members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ]
    },
    {
        timestamps: true
    }
);

const boardModel = mongoose.model("Board", boardSchema);

module.exports = boardModel;
