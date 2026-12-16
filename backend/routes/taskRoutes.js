
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const taskModel = require("../models/taskModel");
const boardModel = require("../models/boardModel");
const columnModel = require("../models/columnModel");
const authMiddleware = require("../middleware/authMiddleware");
const commentModel = require("../models/commentModel");

// CREATE TASK API
router.post("/create", authMiddleware, async (req, res) => {
    try {
        const {
            Title,
            Description,
            Priority,
            DueDate,
            BoardId,
            ColumnId
        } = req.body;

        if (
            !Title ||
            !Title.trim() ||
            !BoardId ||
            !ColumnId
        ) {
            return res.status(400).json({
                status: 0,
                message: "Title, Board ID and Column ID are required"
            });
        }

        if (
            !mongoose.Types.ObjectId.isValid(BoardId) ||
            !mongoose.Types.ObjectId.isValid(ColumnId)
        ) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID or Column ID"
            });
        }

        const board = await boardModel.findOne({
            _id: BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        const column = await columnModel.findOne({
            _id: ColumnId,
            BoardId: BoardId
        });

        if (!column) {
            return res.status(404).json({
                status: 0,
                message: "Column not found in this board"
            });
        }

        const validPriorities = ["Low", "Medium", "High"];

        if (
            Priority &&
            !validPriorities.includes(Priority)
        ) {
            return res.status(400).json({
                status: 0,
                message: "Priority must be Low, Medium or High"
            });
        }

        let dueDate = null;

        if (DueDate) {
            dueDate = new Date(DueDate);

            if (isNaN(dueDate.getTime())) {
                return res.status(400).json({
                    status: 0,
                    message: "Invalid due date"
                });
            }
        }

        const lastTask = await taskModel
            .findOne({ ColumnId })
            .sort({ Position: -1 });

        const position = lastTask ? lastTask.Position + 1 : 0;

        const task = new taskModel({
            Title: Title.trim(),
            Description: Description || "",
            Priority: Priority || "Medium",
            DueDate: dueDate,
            BoardId,
            ColumnId,
            CreatedBy: req.user.userId,
            Position: position
        });

        await task.save();

        return res.status(201).json({
            status: 1,
            message: "Task created successfully",
            data: task
        });

    } catch (error) {
        console.error("Create Task Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task creation failed",
            error: error.message
        });
    }
});


// GET ALL TASKS API
router.get("/board/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;

        // Validate Board ID
        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: boardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(404).json({
                status: 0,
                message: "Board not found or access denied"
            });
        }

        // Fetch Tasks
        const tasks = await taskModel
            .find({ BoardId: boardId })
            .populate("Assignee", "Name Email")
            .populate("CreatedBy", "Name Email")
            .sort({ ColumnId: 1, Position: 1, createdAt: 1 });

        // Fetch Columns
        const columns = await columnModel
            .find({ BoardId: boardId })
            .sort({ Position: 1 });

        // Group Tasks By Column
        const result = columns.map((column) => {
            return {
                _id: column._id,
                Name: column.Name,
                Position: column.Position,
                Tasks: tasks.filter(
                    (task) =>
                        task.ColumnId.toString() ===
                        column._id.toString()
                )
            };
        });

        return res.status(200).json({
            status: 1,
            message: "Tasks fetched successfully",
            totalTasks: tasks.length,
            data: result
        });

    } catch (error) {
        console.error("Get Tasks Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch tasks",
            error: error.message
        });
    }
});


// UPDATE TASK API
router.put("/update/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const {
            Title,
            Description,
            Priority,
            DueDate
        } = req.body;

        // Validate Task ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        // Find Task
        const task = await taskModel.findById(id);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Access denied"
            });
        }

        // Validate Title
        if (Title !== undefined) {
            if (!Title.trim()) {
                return res.status(400).json({
                    status: 0,
                    message: "Task title cannot be empty"
                });
            }

            task.Title = Title.trim();
        }

        // Update Description
        if (Description !== undefined) {
            task.Description = Description;
        }

        // Validate Priority
        if (Priority !== undefined) {
            const validPriorities = ["Low", "Medium", "High"];

            if (!validPriorities.includes(Priority)) {
                return res.status(400).json({
                    status: 0,
                    message: "Invalid priority"
                });
            }

            task.Priority = Priority;
        }

        // Update Due Date
        if (DueDate !== undefined) {
            if (DueDate === null || DueDate === "") {
                task.DueDate = null;
            } else {
                const date = new Date(DueDate);

                if (isNaN(date.getTime())) {
                    return res.status(400).json({
                        status: 0,
                        message: "Invalid due date"
                    });
                }

                task.DueDate = date;
            }
        }

        await task.save();

        return res.status(200).json({
            status: 1,
            message: "Task updated successfully",
            data: task
        });

    } catch (error) {
        console.error("Update Task Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task update failed",
            error: error.message
        });
    }
});


// DELETE TASK API
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Validate Task ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        // Find Task
        const task = await taskModel.findById(id);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Access denied"
            });
        }

        // Delete Related Comments
        await commentModel.deleteMany({
            TaskId: task._id
        });

        // Delete Task
        await taskModel.deleteOne({
            _id: task._id
        });

        return res.status(200).json({
            status: 1,
            message: "Task deleted successfully"
        });

    } catch (error) {
        console.error("Delete Task Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task deletion failed",
            error: error.message
        });
    }
});


// PUT API - Move Task to Another Column
router.put("/move/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { ColumnId } = req.body;

        // Validate Task ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        // Validate Column ID
        if (!mongoose.Types.ObjectId.isValid(ColumnId)) {
            return res.status(400).json({
                status: 400,
                message: "Invalid Column ID"
            });
        }

        // Find Task
        const task = await taskModel.findById(id);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Check Destination Column
        const column = await columnModel.findOne({
            _id: ColumnId,
            BoardId: task.BoardId
        });

        if (!column) {
            return res.status(400).json({
                status: 0,
                message: "Column does not belong to this board"
            });
        }

        // Find Last Task Position in Destination Column
        const lastTask = await taskModel.findOne({
            BoardId: task.BoardId,
            ColumnId: ColumnId
        }).sort({ Position: -1 });

        const newPosition = lastTask ? lastTask.Position + 1 : 0;

        // Move Task
        task.ColumnId = ColumnId;
        task.Position = newPosition;

        await task.save();

        return res.status(200).json({
            status: 1,
            message: "Task moved successfully",
            data: task
        });

    } catch (error) {
        console.error("Move Task Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task move failed",
            error: error.message
        });
    }
});


// POST API - Add Task Comment
router.post("/comment/:taskId", authMiddleware, async (req, res) => {
    try {
        const { taskId } = req.params;
        const { Message } = req.body;

        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        if (!Message || !Message.trim()) {
            return res.status(400).json({
                status: 0,
                message: "Comment message is required"
            });
        }

        const task = await taskModel.findById(taskId);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        const newComment = new commentModel({
            TaskId: task._id,
            BoardId: task.BoardId,
            UserId: req.user.userId,
            Message: Message.trim()
        });

        await newComment.save();

        return res.status(201).json({
            status: 1,
            message: "Comment added successfully",
            data: newComment
        });

    } catch (error) {
        console.error("Add Comment Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to add comment",
            error: error.message
        });
    }
});


// GET API - Get Task Comments
router.get("/comments/:taskId", authMiddleware, async (req, res) => {
    try {
        const { taskId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        const task = await taskModel.findById(taskId);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        const comments = await commentModel
            .find({ TaskId: taskId })
            .populate("UserId", "Name Email")
            .sort({ createdAt: 1 });

        return res.status(200).json({
            status: 1,
            message: "Comments fetched successfully",
            totalComments: comments.length,
            data: comments
        });

    } catch (error) {
        console.error("Get Comments Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch comments",
            error: error.message
        });
    }
});


// GET API - Search and Filter Tasks
router.get("/search/:boardId", authMiddleware, async (req, res) => {
    try {
        const { boardId } = req.params;
        const { keyword, priority, assignee } = req.query;

        // Validate Board ID
        if (!mongoose.Types.ObjectId.isValid(boardId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: boardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Build Search Query
        const searchQuery = {
            BoardId: boardId
        };

        // Search by Title
        if (keyword && keyword.trim()) {
            searchQuery.Title = {
                $regex: keyword.trim(),
                $options: "i"
            };
        }

        // Filter by Priority
        if (priority) {
            if (!["Low", "Medium", "High"].includes(priority)) {
                return res.status(400).json({
                    status: 0,
                    message: "Invalid Priority"
                });
            }

            searchQuery.Priority = priority;
        }

        // Filter by Assignee
        if (assignee) {
            if (!mongoose.Types.ObjectId.isValid(assignee)) {
                return res.status(400).json({
                    status: 0,
                    message: "Invalid Assignee ID"
                });
            }

            searchQuery.Assignee = assignee;
        }

        // Fetch Tasks
        const tasks = await taskModel
            .find(searchQuery)
            .populate("Assignee", "Name Email")
            .populate("CreatedBy", "Name Email")
            .sort({ ColumnId: 1, Position: 1 });

        return res.status(200).json({
            status: 1,
            message: "Tasks searched successfully",
            totalTasks: tasks.length,
            data: tasks
        });

    } catch (error) {
        console.error("Search Tasks Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task search failed",
            error: error.message
        });
    }
});


// DELETE API - Delete Task Comment
router.delete("/comment/:commentId", authMiddleware, async (req, res) => {
    try {
        const { commentId } = req.params;

        // Validate Comment ID
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Comment ID"
            });
        }

        // Find Comment
        const comment = await commentModel.findById(commentId);

        if (!comment) {
            return res.status(404).json({
                status: 0,
                message: "Comment not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: comment.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Only comment author or board owner can delete
        const isAuthor =
            comment.UserId.toString() === req.user.userId.toString();

        const isOwner =
            board.Owner.toString() === req.user.userId.toString();

        if (!isAuthor && !isOwner) {
            return res.status(403).json({
                status: 0,
                message: "You are not allowed to delete this comment"
            });
        }

        await commentModel.deleteOne({ _id: commentId });

        return res.status(200).json({
            status: 1,
            message: "Comment deleted successfully"
        });

    } catch (error) {
        console.error("Delete Comment Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Comment deletion failed",
            error: error.message
        });
    }
});


// PUT API - Update Task Comment
router.put("/comment/:commentId", authMiddleware, async (req, res) => {
    try {
        const { commentId } = req.params;
        const { Message } = req.body;

        // Validate Comment ID
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Comment ID"
            });
        }

        // Validate Message
        if (!Message || !Message.trim()) {
            return res.status(400).json({
                status: 400,
                message: "Comment message is required"
            });
        }

        // Find Comment
        const comment = await commentModel.findById(commentId);

        if (!comment) {
            return res.status(404).json({
                status: 0,
                message: "Comment not found"
            });
        }

        // Check Comment Author
        if (comment.UserId.toString() !== req.user.userId.toString()) {
            return res.status(403).json({
                status: 0,
                message: "Only comment author can update this comment"
            });
        }

        // Check Board Membership
        const board = await boardModel.findOne({
            _id: comment.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Update Comment
        comment.Message = Message.trim();

        await comment.save();

        return res.status(200).json({
            status: 1,
            message: "Comment updated successfully",
            data: comment
        });

    } catch (error) {
        console.error("Update Comment Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Comment update failed",
            error: error.message
        });
    }
});


// PUT API - Assign Task to User
router.put("/assign/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { Assignee } = req.body;

        // Validate Task ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Task ID"
            });
        }

        // Find Task
        const task = await taskModel.findById(id);

        if (!task) {
            return res.status(404).json({
                status: 0,
                message: "Task not found"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: task.BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Allow null to unassign a task
        if (Assignee === null || Assignee === "") {
            task.Assignee = null;
            await task.save();

            return res.status(200).json({
                status: 1,
                message: "Task unassigned successfully",
                data: task
            });
        }

        // Validate Assignee ID
        if (!mongoose.Types.ObjectId.isValid(Assignee)) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Assignee ID"
            });
        }

        // Check Assignee is a Board Member
        const isMember = board.Members.some(
            (memberId) => memberId.toString() === Assignee
        );

        if (!isMember) {
            return res.status(400).json({
                status: 0,
                message: "Assignee must be a board member"
            });
        }

        // Assign Task
        task.Assignee = Assignee;
        await task.save();

        const updatedTask = await taskModel
            .findById(id)
            .populate("Assignee", "Name Email");

        return res.status(200).json({
            status: 1,
            message: "Task assigned successfully",
            data: updatedTask
        });

    } catch (error) {
        console.error("Assign Task Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task assignment failed",
            error: error.message
        });
    }
});


// GET API - Get My Assigned Tasks
router.get("/my-tasks", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;

        // Find tasks assigned to logged-in user
        const tasks = await taskModel
            .find({ Assignee: userId })
            .populate("BoardId", "Name Description")
            .populate("ColumnId", "Name Position")
            .populate("Assignee", "Name Email")
            .populate("CreatedBy", "Name Email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: 1,
            message: "My assigned tasks fetched successfully",
            totalTasks: tasks.length,
            data: tasks
        });

    } catch (error) {
        console.error("My Tasks Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Unable to fetch assigned tasks",
            error: error.message
        });
    }
});


// PUT API - Reorder Tasks
router.put("/reorder", authMiddleware, async (req, res) => {
    try {
        const { BoardId, ColumnId, TaskIds } = req.body;

        // Validate IDs
        if (
            !mongoose.Types.ObjectId.isValid(BoardId) ||
            !mongoose.Types.ObjectId.isValid(ColumnId)
        ) {
            return res.status(400).json({
                status: 0,
                message: "Invalid Board ID or Column ID"
            });
        }

        // Validate TaskIds
        if (!Array.isArray(TaskIds) || TaskIds.length === 0) {
            return res.status(400).json({
                status: 0,
                message: "TaskIds must be a non-empty array"
            });
        }

        if (
            TaskIds.some(id => !mongoose.Types.ObjectId.isValid(id)) ||
            new Set(TaskIds).size !== TaskIds.length
        ) {
            return res.status(400).json({
                status: 0,
                message: "Invalid or duplicate Task IDs"
            });
        }

        // Check Board Access
        const board = await boardModel.findOne({
            _id: BoardId,
            Members: req.user.userId
        });

        if (!board) {
            return res.status(403).json({
                status: 0,
                message: "Board access denied"
            });
        }

        // Check Column belongs to Board
        const column = await columnModel.findOne({
            _id: ColumnId,
            BoardId: BoardId
        });

        if (!column) {
            return res.status(404).json({
                status: 0,
                message: "Column not found"
            });
        }

        // Fetch all tasks in this column
        const existingTasks = await taskModel.find({
            BoardId: BoardId,
            ColumnId: ColumnId
        });

        // Ensure every task is included exactly once
        const existingIds = existingTasks.map(task => task._id.toString());
        const sortedIds = [...TaskIds].sort();
        const expectedIds = [...existingIds].sort();

        if (
            sortedIds.length !== expectedIds.length ||
            sortedIds.some((id, index) => id !== expectedIds[index])
        ) {
            return res.status(400).json({
                status: 0,
                message: "TaskIds must contain all tasks in this column exactly once"
            });
        }

        // Update task positions
        const operations = TaskIds.map((taskId, index) => ({
            updateOne: {
                filter: {
                    _id: taskId,
                    BoardId: BoardId,
                    ColumnId: ColumnId
                },
                update: {
                    $set: { Position: index }
                }
            }
        }));

        await taskModel.bulkWrite(operations);

        return res.status(200).json({
            status: 1,
            message: "Tasks reordered successfully"
        });

    } catch (error) {
        console.error("Reorder Tasks Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Task reordering failed",
            error: error.message
        });
    }
});


module.exports = router;
