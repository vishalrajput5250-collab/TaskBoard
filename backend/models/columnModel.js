
const mongoose = require("mongoose");

const columnSchema = new mongoose.Schema(
    {
        Name: {
            type: String,
            required: true,
            trim: true
        },

        BoardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Board",
            required: true
        },

        Position: {
            type: Number,
            required: true,
            default: 0
        }
    },
    {
        timestamps: true
    }
);

const columnModel = mongoose.model("Column", columnSchema);

module.exports = columnModel;
