
const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
    {
        Title: {
            type: String,
            required: true,
            trim: true
        },

        Description: {
            type: String,
            default: ""
        },

        Priority: {
            type: String,
            enum: ["Low", "Medium", "High"],
            default: "Medium"
        },

        DueDate: {
            type: Date,
            default: null
        },

        BoardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Board",
            required: true
        },

        ColumnId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Column",
            required: true
        },

        Assignee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        CreatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        Position: {
            type: Number,
            default: 0
        }
    },
    {
        timestamps: true
    }
);

const taskModel = mongoose.model("Task", taskSchema);

module.exports = taskModel;
