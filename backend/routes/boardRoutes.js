
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();
const taskModel = require("../models/taskModel");
const boardModel = require("../models/boardModel");
const userModel = require("../models/userModel");
const columnModel = require("../models/columnModel");
const commentModel = require("../models/commentModel");
const authMiddleware = require("../middleware/authMiddleware");

// CREATE BOARD API
router.post("/create", authMiddleware, async (req, res) => {
    try {
        const { Name, Description } = req.body;

        if (!Name || !Name.trim()) {
            return res.status(400).json({
                status: 0,
                message: "Board name is required"
            });
        }

        const board = new boardModel({
            Name: Name.trim(),
            Description: Description || "",
            Owner: req.user.userId,
            Members: [req.user.userId]
        });

        await board.save();

        const defaultColumns = [
            {
                Name: "To Do",
                BoardId: board._id,
                Position: 0
            },
            {
                Name: "In Progress",
                BoardId: board._id,
                Position: 1
            },
            {
                Name: "Done",
                BoardId: board._id,
                Position: 2
            }
        ];

        await columnModel.insertMany(defaultColumns);

        return res.status(201).json({
            status: 1,
            message: "Board created successfully",
            data: board,
            columns: defaultColumns
        });

    } catch (error) {
        console.error("Create Board Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Board creation failed",
            error: error.message
        });
    }
});


// GET ALL BOARDS API
router.get("/", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;

        const boards = await boardModel
            .find({
                Members: userId
            })
            .populate("Owner", "Name Email")
            .sort({ createdAt: -1 });

        const boardData = await Promise.all(
            boards.map(async (board) => {
                const columns = await columnModel
                    .find({ BoardId: board._id })
                    .sort({ Position: 1 });

                return {
                    ...board.toObject(),
                    Columns: columns
                };
            })
        );

        return res.status(200).json({
            status: 1,
            message: "Boards fetched successfully",
            totalBoards: boardData.length,
            data: boardData
        });

    } catch (error) {
        console.error("Get Boards Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch boards",
            error: error.message
        });
    }
});


// UPDATE BOARD API
router.put("/update/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { Name, Description } = req.body;

        if (!Name || !Name.trim()) {
            return res.status(400).json({
                status: 0,
                message: "Board name is required"
            });
        }

        const board = await boardModel.findOne({
            _id: id,
            Owner: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or you are not the owner"
            });
        }

        board.Name = Name.trim();
        board.Description = Description || "";

        await board.save();

        return res.status(200).json({
            status: 1,
            message: "Board updated successfully",
            data: board
        });

    } catch (error) {
        console.error("Update Board Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        return res.status(500).json({
            status: 0,
            message: "Board update failed",
            error: error.message
        });
    }
});



// DELETE API - Delete Board with Complete Cleanup
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Validate Board ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        // Only Board Owner can delete
        const board = await boardModel.findOne({
            _id: id,
            Owner: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or you are not the owner"
            });
        }

        // Find all tasks of this board
        const tasks = await taskModel.find({
            BoardId: board._id
        }).select("_id");

        const taskIds = tasks.map(task => task._id);

        // Delete all comments of these tasks
        await commentModel.deleteMany({
            TaskId: { $in: taskIds }
        });

        // Delete all tasks
        await taskModel.deleteMany({
            BoardId: board._id
        });

        // Delete all columns
        await columnModel.deleteMany({
            BoardId: board._id
        });

        // Delete board
        await boardModel.deleteOne({
            _id: board._id
        });

        return res.status(200).json({
            status: 1,
            message: "Board and all related data deleted successfully",
            deletedData: {
                tasks: taskIds.length,
                columns: "Deleted",
                comments: "Deleted",
                board: "Deleted"
            }
        });

    } catch (error) {
        console.error("Delete Board Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Board deletion failed",
            error: error.message
        });
    }
});



// POST API - Add Board Member
router.post("/add-member/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;
        const { Email } = req.body;

        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        if (!Email || !Email.trim()) {
            return res.status(400).json({
                status: 0,
                message: "User email is required"
            });
        }

        // Only board owner can add members
        const board = await boardModel.findOne({
            _id: boardId,
            Owner: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or you are not the owner"
            });
        }

        // Find registered user
        const user = await userModel.findOne({
            Email: Email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(404).json({
                status: 0,
                message: "User is not registered"
            });
        }

        // Check existing member
        const alreadyMember = board.Members.some(
            (memberId) => memberId.toString() === user._id.toString()
        );

        if (alreadyMember) {
            return res.status(409).json({
                status: 0,
                message: "User is already a board member"
            });
        }

        board.Members.push(user._id);
        await board.save();

        return res.status(200).json({
            status: 1,
            message: "Board member added successfully",
            data: {
                Name: user.Name,
                Email: user.Email
            }
        });

    } catch (error) {
        console.error("Add Member Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to add board member",
            error: error.message
        });
    }
});


// GET API - Get Board Members
router.get("/members/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        const board = await boardModel.findOne({
            _id: boardId,
            Members: req.user.userId
        }).populate("Members", "Name Email");

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        return res.status(200).json({
            status: 1,
            message: "Board members fetched successfully",
            totalMembers: board.Members.length,
            data: board.Members
        });

    } catch (error) {
        console.error("Get Members Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch board members",
            error: error.message
        });
    }
});


// DELETE API - Remove Board Member
router.delete("/remove-member/:boardId/:userId", authMiddleware, async (req, res) => {
    try {
        const { boardId, userId } = req.params;

        // Validate IDs
        if (
            !mongoose.Types.ObjectId.isValid(boardId) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID or User ID"
            });
        }

        // Find board - only owner can remove members
        const board = await boardModel.findOne({
            _id: boardId,
            Owner: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or you are not the owner"
            });
        }

        // Owner cannot remove themselves
        if (board.Owner.toString() === userId) {
            return res.status(400).json({
                status: 0,
                message: "Board owner cannot be removed"
            });
        }

        // Check whether user is a member
        const isMember = board.Members.some(
            (memberId) => memberId.toString() === userId
        );

        if (!isMember) {
            return res.status(404).json({
                status: 0,
                message: "User is not a board member"
            });
        }

        // Remove member
        board.Members = board.Members.filter(
            (memberId) => memberId.toString() !== userId
        );

        await board.save();

        return res.status(200).json({
            status: 1,
            message: "Board member removed successfully"
        });

    } catch (error) {
        console.error("Remove Member Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to remove board member",
            error: error.message
        });
    }
});


// GET API - Get Single Board Details
router.get("/details/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;

        // Validate Board ID
        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        // Find Board and check membership
        const board = await boardModel.findOne({
            _id: boardId,
            Members: req.user.userId
        })
        .populate("Owner", "Name Email")
        .populate("Members", "Name Email");

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        // Get Columns
        const columns = await columnModel
            .find({ BoardId: boardId })
            .sort({ Position: 1 });

        // Get Tasks
        const tasks = await taskModel
            .find({ BoardId: boardId })
            .populate("Assignee", "Name Email")
            .populate("CreatedBy", "Name Email")
            .sort({ Position: 1 });

        // Group Tasks inside Columns
        const boardColumns = columns.map((column) => ({
            _id: column._id,
            Name: column.Name,
            Position: column.Position,
            Tasks: tasks.filter(
                (task) =>
                    task.ColumnId.toString() === column._id.toString()
            )
        }));

        return res.status(200).json({
            status: 1,
            message: "Board details fetched successfully",
            data: {
                Board: board,
                Columns: boardColumns,
                TotalColumns: columns.length,
                TotalTasks: tasks.length
            }
        });

    } catch (error) {
        console.error("Get Board Details Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch board details",
            error: error.message
        });
    }
});


// PUT API - Leave Board
router.put("/leave/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;
        const userId = req.user.userId;

        // Validate Board ID
        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        // Find Board
        const board = await boardModel.findById(boardId);

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found"
            });
        }

        // Board Owner Cannot Leave
        if (board.Owner.toString() === userId.toString()) {
            return res.status(400).json({
                status: 0,
                message: "Board owner cannot leave their own board"
            });
        }

        // Check Membership
        const isMember = board.Members.some(
            (memberId) => memberId.toString() === userId.toString()
        );

        if (!isMember) {
            return res.status(400).json({
                status: 0,
                message: "You are not a member of this board"
            });
        }

        // Remove Current User
        board.Members = board.Members.filter(
            (memberId) => memberId.toString() !== userId.toString()
        );

        await board.save();

        return res.status(200).json({
            status: 1,
            message: "You have successfully left the board"
        });

    } catch (error) {
        console.error("Leave Board Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to leave board",
            error: error.message
        });
    }
});


module.exports = router;

