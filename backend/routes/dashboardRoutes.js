
const express = require("express");
const router = express.Router();

const boardModel = require("../models/boardModel");
const taskModel = require("../models/taskModel");
const authMiddleware = require("../middleware/authMiddleware");

// GET API - Dashboard Statistics
router.get("/stats", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;

        // Get User Boards
        const boards = await boardModel.find({
            Members: userId
        }).select("_id");

        const boardIds = boards.map(board => board._id);

        // Total Tasks
        const totalTasks = await taskModel.countDocuments({
            BoardId: { $in: boardIds }
        });

        // Tasks by Column
        const todoTasks = await taskModel.countDocuments({
            BoardId: { $in: boardIds },
            ColumnId: {
                $in: await getColumnIds(boardIds, "To Do")
            }
        });

        const inProgressTasks = await taskModel.countDocuments({
            BoardId: { $in: boardIds },
            ColumnId: {
                $in: await getColumnIds(boardIds, "In Progress")
            }
        });

        const completedTasks = await taskModel.countDocuments({
            BoardId: { $in: boardIds },
            ColumnId: {
                $in: await getColumnIds(boardIds, "Done")
            }
        });

        // High Priority Tasks
        const highPriorityTasks = await taskModel.countDocuments({
            BoardId: { $in: boardIds },
            Priority: "High"
        });

        // My Assigned Tasks
        const myAssignedTasks = await taskModel.countDocuments({
            Assignee: userId,
            BoardId: { $in: boardIds }
        });

        return res.status(200).json({
            status: 1,
            message: "Dashboard statistics fetched successfully",
            data: {
                totalBoards: boards.length,
                totalTasks,
                todoTasks,
                inProgressTasks,
                completedTasks,
                highPriorityTasks,
                myAssignedTasks
            }
        });

    } catch (error) {
        console.error("Dashboard Stats Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch dashboard statistics",
            error: error.message
        });
    }
});

// Helper Function
async function getColumnIds(boardIds, columnName) {
    const columnModel = require("../models/columnModel");

    const columns = await columnModel.find({
        BoardId: { $in: boardIds },
        Name: columnName
    }).select("_id");

    return columns.map(column => column._id);
}

module.exports = router;
