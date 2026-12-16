
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const columnModel = require("../models/columnModel");
const boardModel = require("../models/boardModel");
const taskModel = require("../models/taskModel");
const commentModel = require("../models/commentModel");
const authMiddleware = require("../middleware/authMiddleware");

// Helper: Check Board Access
const checkBoardAccess = async (boardId, userId) => {
    if (!mongoose.Types.ObjectId.isValid(boardId)) {
        return false;
    }

    return await boardModel.exists({
        _id: boardId,
        Members: userId
    });
};

// CREATE COLUMN API
router.post("/create", authMiddleware, async (req, res) => {
    try {
        const { Name, BoardId } = req.body;

        if (!Name || !Name.trim() || !BoardId) {
            return res.status(400).json({
                status: 0,
                message: "Column name and Board ID are required"
            });
        }

        const hasAccess = await checkBoardAccess(
            BoardId,
            req.user.userId
        );

        if (!hasAccess) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        const lastColumn = await columnModel
            .findOne({ BoardId })
            .sort({ Position: -1 });

        const position = lastColumn ? lastColumn.Position + 1 : 0;

        const column = new columnModel({
            Name: Name.trim(),
            BoardId,
            Position: position
        });

        await column.save();

        return res.status(201).json({
            status: 1,
            message: "Column created successfully",
            data: column
        });

    } catch (error) {
        console.error("Create Column Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Column creation failed",
            error: error.message
        });
    }
});

// RENAME COLUMN API
router.put("/update/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { Name } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Column ID"
            });
        }

        if (!Name || !Name.trim()) {
            return res.status(400).json({
                status: 400,
                message: "Column name is required"
            });
        }

        const column = await columnModel.findById(id);

        if (!column) {
            return res.status(404).json({
                status: 0,
                message: "Column not found"
            });
        }

        const hasAccess = await checkBoardAccess(
            column.BoardId,
            req.user.userId
        );

        if (!hasAccess) {
            return res.status(403).json({
                status: 0,
                message: "Access denied"
            });
        }

        column.Name = Name.trim();

        await column.save();

        return res.status(200).json({
            status: 1,
            message: "Column renamed successfully",
            data: column
        });

    } catch (error) {
        console.error("Rename Column Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Column update failed",
            error: error.message
        });
    }
});


// DELETE API - Delete Column with Complete Cleanup
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Validate Column ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Column ID"
            });
        }

        // Find Column
        const column = await columnModel.findById(id);

        if (!column) {
            return res.status(404).json({
                status: 0,
                message: "Column not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: column.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Only Board Owner can delete columns
        if (board.Owner.toString() !== req.user.userId.toString()) {
            return res.status(403).json({
                status: 0,
                message: "Only board owner can delete columns"
            });
        }

        // Find Tasks in Column
        const tasks = await taskModel.find({
            ColumnId: column._id
        }).select("_id");

        const taskIds = tasks.map(task => task._id);

        // Delete Comments of these Tasks
        await commentModel.deleteMany({
            TaskId: { $in: taskIds }
        });

        // Delete Tasks
        await taskModel.deleteMany({
            ColumnId: column._id
        });

        // Delete Column
        await columnModel.deleteOne({
            _id: column._id
        });

        // Reorder remaining columns
        const remainingColumns = await columnModel
            .find({ BoardId: column.BoardId })
            .sort({ Position: 1 });

        for (let index = 0; index < remainingColumns.length; index++) {
            remainingColumns[index].Position = index;
            await remainingColumns[index].save();
        }

        return res.status(200).json({
            status: 1,
            message: "Column and related data deleted successfully",
            deletedTasks: taskIds.length
        });

    } catch (error) {
        console.error("Delete Column Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Column deletion failed",
            error: error.message
        });
    }
});


// REORDER COLUMNS API
router.put("/reorder", authMiddleware, async (req, res) => {
    try {
        const { BoardId, ColumnIds } = req.body;

        if (
            !BoardId ||
            !Array.isArray(ColumnIds) ||
            ColumnIds.length === 0
        ) {
            return res.status(400).json({
                status: 0,
                message: "Board ID and Column IDs are required"
            });
        }

        const hasAccess = await checkBoardAccess(
            BoardId,
            req.user.userId
        );

        if (!hasAccess) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        const validIds = ColumnIds.every((id) =>
            mongoose.Types.ObjectId.isValid(id)
        );

        if (!validIds || new Set(ColumnIds).size !== ColumnIds.length) {
            return res.status(400).json({
                status: 0,
                message: "Invalid or duplicate Column IDs"
            });
        }

        const columns = await columnModel.find({
            BoardId
        });

        if (
            columns.length !== ColumnIds.length ||
            !ColumnIds.every((id) =>
                columns.some((column) => column._id.toString() === id)
            )
        ) {
            return res.status(400).json({
                status: 0,
                message: "Column IDs must match all columns in this board"
            });
        }

        await Promise.all(
            ColumnIds.map((id, index) =>
                columnModel.updateOne(
                    { _id: id, BoardId },
                    { $set: { Position: index } }
                )
            )
        );

        return res.status(200).json({
            status: 1,
            message: "Columns reordered successfully"
        });

    } catch (error) {
        console.error("Reorder Columns Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Column reordering failed",
            error: error.message
        });
    }
});

module.exports = router;
