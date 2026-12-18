
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";

function Board() {
    const { boardId } = useParams();
    const navigate = useNavigate();

    const [board, setBoard] = useState(null);
    const [columns, setColumns] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);

    const [search, setSearch] = useState("");
    const [priorityFilter, setPriorityFilter] = useState("All");

    const [commentTaskId, setCommentTaskId] = useState(null);
    const [comments, setComments] = useState([]);
    const [commentMessage, setCommentMessage] = useState("");
    const [editingCommentId, setEditingCommentId] = useState(null);

    const [newColumnName, setNewColumnName] = useState("");
    const [editingColumnId, setEditingColumnId] = useState(null);
    const [editingColumnName, setEditingColumnName] = useState("");

    const [boardName, setBoardName] = useState("");
    const [boardDescription, setBoardDescription] = useState("");
    const [showBoardSettings, setShowBoardSettings] = useState(false);
    const [newMemberEmail, setNewMemberEmail] = useState("");

    const [formData, setFormData] = useState({
        Title: "",
        Description: "",
        Priority: "Medium",
        DueDate: "",
        Assignee: ""
    });

    const [draggedTask, setDraggedTask] = useState(null);
    const [draggedColumnId, setDraggedColumnId] = useState(null);

    const getConfig = useCallback(() => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    }), []);

    const loadBoardData = useCallback(async () => {
        const response = await api.get(
            `/boards/details/${boardId}`,
            getConfig()
        );

        if (response.data.status !== 1) {
            throw new Error(response.data.message || "Unable to load board");
        }

        const result = response.data.data || {};
        const boardData = result.Board || result.board || result;

        const columnData = (
            result.Columns ||
            result.columns ||
            []
        ).map(column => ({
            ...column,
            Tasks: column.Tasks || column.tasks || []
        }));

        const taskData = columnData.flatMap(column =>
            column.Tasks.map(task => ({
                ...task,
                ColumnId: task.ColumnId || column._id
            }))
        );

        setBoard(boardData);
        setColumns(columnData);
        setTasks(taskData);
        setBoardName(boardData.Name || "");
        setBoardDescription(boardData.Description || "");
    }, [boardId, getConfig]);

    const loadMembers = useCallback(async () => {
        try {
            const response = await api.get(
                `/boards/members/${boardId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                setMembers(response.data.data || []);
            }
        } catch (error) {
            console.error("Members Error:", error);
        }
    }, [boardId, getConfig]);

    useEffect(() => {
        const fetchBoard = async () => {
            if (!localStorage.getItem("token")) {
                navigate("/login");
                return;
            }

            try {
                await Promise.all([loadBoardData(), loadMembers()]);
            } catch (error) {
                console.error("Board Error:", error);
                setMessage(
                    error.response?.data?.message ||
                    error.message ||
                    "Unable to load board"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchBoard();
    }, [navigate, loadBoardData, loadMembers]);

    const refreshBoard = async () => {
        try {
            await loadBoardData();
        } catch (error) {
            console.error("Refresh Error:", error);
            setMessage("Unable to refresh board");
        }
    };

    const handleChange = e => {
        const { name, value } = e.target;
        setFormData(previous => ({ ...previous, [name]: value }));
    };

    const resetForm = () => {
        setFormData({
            Title: "",
            Description: "",
            Priority: "Medium",
            DueDate: "",
            Assignee: ""
        });
        setEditingTaskId(null);
        setShowForm(false);
    };

    const openCreateForm = () => {
        setEditingTaskId(null);
        setFormData({
            Title: "",
            Description: "",
            Priority: "Medium",
            DueDate: "",
            Assignee: ""
        });
        setShowForm(true);
        setMessage("");
    };

    const handleCreateTask = async e => {
        e.preventDefault();

        if (!columns.length) {
            setMessage("Please create a column first.");
            return;
        }

        try {
            const response = await api.post(
                "/tasks/create",
                {
                    Title: formData.Title,
                    Description: formData.Description,
                    Priority: formData.Priority,
                    DueDate: formData.DueDate || null,
                    BoardId: boardId,
                    ColumnId: columns[0]._id
                },
                getConfig()
            );

            if (response.data.status !== 1) {
                setMessage(response.data.message || "Task creation failed");
                return;
            }

            const createdTask = response.data.data;

            if (formData.Assignee && createdTask?._id) {
                await api.put(
                    `/tasks/assign/${createdTask._id}`,
                    { Assignee: formData.Assignee },
                    getConfig()
                );
            }

            resetForm();
            await refreshBoard();
            setMessage("Task created successfully!");
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to create task");
        }
    };

    const handleEditClick = task => {
        setEditingTaskId(task._id);
        setFormData({
            Title: task.Title || "",
            Description: task.Description || "",
            Priority: task.Priority || "Medium",
            DueDate: task.DueDate
                ? new Date(task.DueDate).toISOString().slice(0, 10)
                : "",
            Assignee: task.Assignee?._id || task.Assignee || ""
        });
        setShowForm(true);
        setMessage("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleUpdateTask = async e => {
        e.preventDefault();

        try {
            const response = await api.put(
                `/tasks/update/${editingTaskId}`,
                {
                    Title: formData.Title,
                    Description: formData.Description,
                    Priority: formData.Priority,
                    DueDate: formData.DueDate || null
                },
                getConfig()
            );

            if (response.data.status !== 1) {
                setMessage(response.data.message || "Task update failed");
                return;
            }

            await api.put(
                `/tasks/assign/${editingTaskId}`,
                { Assignee: formData.Assignee || null },
                getConfig()
            );

            resetForm();
            await refreshBoard();
            setMessage("Task updated successfully!");
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to update task");
        }
    };

    const handleDeleteTask = async taskId => {
        if (!window.confirm("Are you sure you want to delete this task?")) return;

        try {
            const response = await api.delete(
                `/tasks/delete/${taskId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Task deleted successfully!");
            } else {
                setMessage(response.data.message || "Task deletion failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to delete task");
        }
    };

    const handleMoveTask = async (taskId, columnId) => {
        try {
            const response = await api.put(
                `/tasks/move/${taskId}`,
                { ColumnId: columnId },
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Task moved successfully!");
            } else {
                setMessage(response.data.message || "Unable to move task");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to move task");
        }
    };

    const handleTaskDragStart = (task, sourceColumnId) => {
        setDraggedTask(task._id);
        setDraggedColumnId(sourceColumnId);
    };

    const handleTaskDrop = async (destinationColumnId, targetTaskId = null) => {
        if (!draggedTask || !draggedColumnId) return;

        const taskId = draggedTask;
        const sourceColumnId = draggedColumnId;

        setDraggedTask(null);
        setDraggedColumnId(null);

        try {
            const sourceTasks = tasks.filter(task =>
                String(task.ColumnId?._id || task.ColumnId) === String(sourceColumnId)
            );

            const destinationTasks = tasks.filter(task =>
                String(task.ColumnId?._id || task.ColumnId) === String(destinationColumnId)
            );

            if (String(sourceColumnId) === String(destinationColumnId)) {
                const orderedIds = sourceTasks.map(task => task._id);
                const oldIndex = orderedIds.indexOf(taskId);

                if (oldIndex === -1) return;

                orderedIds.splice(oldIndex, 1);

                const newIndex = targetTaskId
                    ? orderedIds.indexOf(targetTaskId)
                    : orderedIds.length;

                orderedIds.splice(
                    newIndex === -1 ? orderedIds.length : newIndex,
                    0,
                    taskId
                );

                await api.put(
                    "/tasks/reorder",
                    {
                        BoardId: boardId,
                        ColumnId: destinationColumnId,
                        TaskIds: orderedIds
                    },
                    getConfig()
                );
            } else {
                await api.put(
                    `/tasks/move/${taskId}`,
                    { ColumnId: destinationColumnId },
                    getConfig()
                );

                const movedIds = destinationTasks
                    .filter(task => task._id !== taskId)
                    .map(task => task._id);

                const targetIndex = targetTaskId
                    ? movedIds.indexOf(targetTaskId)
                    : -1;

                movedIds.splice(
                    targetIndex === -1 ? movedIds.length : targetIndex,
                    0,
                    taskId
                );

                await api.put(
                    "/tasks/reorder",
                    {
                        BoardId: boardId,
                        ColumnId: destinationColumnId,
                        TaskIds: movedIds
                    },
                    getConfig()
                );
            }

            await refreshBoard();
            setMessage("Task position saved successfully!");
        } catch (error) {
            console.error("Drag and Drop Error:", error);
            setMessage(
                error.response?.data?.message || "Unable to save task position"
            );
            await refreshBoard();
        }
    };

    const handleAddColumn = async e => {
        e.preventDefault();
        if (!newColumnName.trim()) return;

        try {
            const response = await api.post(
                "/columns/create",
                { Name: newColumnName.trim(), BoardId: boardId },
                getConfig()
            );

            if (response.data.status === 1) {
                setNewColumnName("");
                await refreshBoard();
                setMessage("Column added successfully!");
            } else {
                setMessage(response.data.message || "Column creation failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to add column");
        }
    };

    const handleRenameColumn = async columnId => {
        if (!editingColumnName.trim()) {
            setMessage("Column name is required");
            return;
        }

        try {
            const response = await api.put(
                `/columns/update/${columnId}`,
                { Name: editingColumnName },
                getConfig()
            );

            if (response.data.status === 1) {
                setEditingColumnId(null);
                setEditingColumnName("");
                await refreshBoard();
                setMessage("Column renamed successfully!");
            } else {
                setMessage(response.data.message || "Column rename failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to rename column");
        }
    };

    const handleDeleteColumn = async columnId => {
        if (!window.confirm(
            "Deleting this column will also delete its tasks and comments. Continue?"
        )) return;

        try {
            const response = await api.delete(
                `/columns/delete/${columnId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Column deleted successfully!");
            } else {
                setMessage(response.data.message || "Column deletion failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to delete column");
        }
    };

    const handleMoveColumn = async (columnIndex, direction) => {
        const newIndex = columnIndex + direction;

        if (newIndex < 0 || newIndex >= columns.length) return;

        const orderedIds = columns.map(column => column._id);
        const [movedColumn] = orderedIds.splice(columnIndex, 1);
        orderedIds.splice(newIndex, 0, movedColumn);

        try {
            const response = await api.put(
                "/columns/reorder",
                { BoardId: boardId, ColumnIds: orderedIds },
                getConfig()
            );

            if (response.data.status !== 1) {
                setMessage(response.data.message || "Column reorder failed");
                return;
            }

            await refreshBoard();
            setMessage("Column order updated successfully!");
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to reorder columns");
            await refreshBoard();
        }
    };

    const handleColumnDrop = async targetColumnId => {
        if (!draggedColumnId || draggedColumnId === targetColumnId) return;

        const orderedIds = columns.map(column => column._id);
        const oldIndex = orderedIds.indexOf(draggedColumnId);
        const newIndex = orderedIds.indexOf(targetColumnId);

        if (oldIndex === -1 || newIndex === -1) return;

        orderedIds.splice(oldIndex, 1);
        orderedIds.splice(newIndex, 0, draggedColumnId);
        setDraggedColumnId(null);

        try {
            await api.put(
                "/columns/reorder",
                { BoardId: boardId, ColumnIds: orderedIds },
                getConfig()
            );

            await refreshBoard();
            setMessage("Columns reordered successfully!");
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to reorder columns");
            await refreshBoard();
        }
    };

    const handleUpdateBoard = async e => {
        e.preventDefault();

        if (!boardName.trim()) {
            setMessage("Board name is required.");
            return;
        }

        try {
            const response = await api.put(
                `/boards/update/${boardId}`,
                {
                    Name: boardName.trim(),
                    Description: boardDescription.trim()
                },
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setShowBoardSettings(false);
                setMessage("Board updated successfully!");
            } else {
                setMessage(response.data.message || "Board update failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to update board");
        }
    };

    const handleAddMember = async e => {
        e.preventDefault();
        if (!newMemberEmail.trim()) return;

        try {
            const response = await api.post(
                `/boards/add-member/${boardId}`,
                { Email: newMemberEmail.trim() },
                getConfig()
            );

            if (response.data.status === 1) {
                setNewMemberEmail("");
                await loadMembers();
                setMessage("Member added successfully!");
            } else {
                setMessage(response.data.message || "Unable to add member");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to add member");
        }
    };

    const handleRemoveMember = async userId => {
        if (!window.confirm("Remove this member from the board?")) return;

        try {
            const response = await api.delete(
                `/boards/remove-member/${boardId}/${userId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                await loadMembers();
                await refreshBoard();
                setMessage("Member removed successfully!");
            } else {
                setMessage(response.data.message || "Unable to remove member");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to remove member");
        }
    };

    const loadComments = async taskId => {
        try {
            const response = await api.get(
                `/tasks/comments/${taskId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                setComments(response.data.data || []);
            } else {
                setComments([]);
                setMessage(response.data.message || "Unable to load comments");
            }
        } catch (error) {
            setComments([]);
            setMessage(error.response?.data?.message || "Unable to load comments");
        }
    };

    const toggleComments = async taskId => {
        if (commentTaskId === taskId) {
            setCommentTaskId(null);
            setComments([]);
            return;
        }

        setCommentTaskId(taskId);
        setEditingCommentId(null);
        setCommentMessage("");
        await loadComments(taskId);
    };

    const handleCommentSubmit = async (e, taskId) => {
        e.preventDefault();
        if (!commentMessage.trim()) return;

        try {
            let response;

            if (editingCommentId) {
                response = await api.put(
                    `/tasks/comment/${editingCommentId}`,
                    { Message: commentMessage },
                    getConfig()
                );
            } else {
                response = await api.post(
                    `/tasks/comment/${taskId}`,
                    { Message: commentMessage },
                    getConfig()
                );
            }

            if (response.data.status === 1) {
                setCommentMessage("");
                setEditingCommentId(null);
                await loadComments(taskId);
                setMessage("Comment saved successfully!");
            } else {
                setMessage(response.data.message || "Comment failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to save comment");
        }
    };

    const handleDeleteComment = async (commentId, taskId) => {
        if (!window.confirm("Delete this comment?")) return;

        try {
            const response = await api.delete(
                `/tasks/comment/${commentId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                await loadComments(taskId);
                setMessage("Comment deleted successfully!");
            } else {
                setMessage(response.data.message || "Comment deletion failed");
            }
        } catch (error) {
            setMessage(error.response?.data?.message || "Unable to delete comment");
        }
    };

    const filteredTasks = tasks.filter(task => {
        const matchesSearch =
            (task.Title || "").toLowerCase().includes(search.toLowerCase()) ||
            (task.Description || "").toLowerCase().includes(search.toLowerCase());

        const matchesPriority =
            priorityFilter === "All" || task.Priority === priorityFilter;

        return matchesSearch && matchesPriority;
    });

    const currentUserId = localStorage.getItem("userId");
    const boardOwnerId = board?.Owner?._id || board?.Owner;
    const isOwner = currentUserId &&
        String(currentUserId) === String(boardOwnerId);

    if (loading) {
        return <div className="dashboard-loading">Loading Board...</div>;
    }

    if (!board) {
        return (
            <div className="dashboard-content">
                <p className="dashboard-message">{message || "Board not found"}</p>
                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    return (
        <div className="board-page">
            <header className="board-header">
                <div>
                    <h1>{board.Name || "TaskBoard"}</h1>
                    <p>{board.Description || "Manage your tasks"}</p>
                    <p>Members: {members.length}</p>
                </div>

                <div className="board-header-actions">
                    {isOwner && (
                        <button
                            type="button"
                            onClick={() => {
                                setBoardName(board.Name || "");
                                setBoardDescription(board.Description || "");
                                setShowBoardSettings(!showBoardSettings);
                                setMessage("");
                            }}
                        >
                            {showBoardSettings ? "Close Edit Board" : "Edit Board"}
                        </button>
                    )}

                    <button type="button" onClick={() => navigate("/dashboard")}>
                        Back to Dashboard
                    </button>
                </div>
            </header>

            <main className="board-content">
                {message && <p className="board-message">{message}</p>}

                {showBoardSettings && isOwner && (
                    <section className="task-form board-settings">
                        <h3>Edit Board Details</h3>

                        <form onSubmit={handleUpdateBoard}>
                            <label>Board Name</label>
                            <input
                                type="text"
                                value={boardName}
                                onChange={e => setBoardName(e.target.value)}
                                placeholder="Enter board name"
                                required
                            />

                            <label>Board Description</label>
                            <textarea
                                value={boardDescription}
                                onChange={e => setBoardDescription(e.target.value)}
                                placeholder="Enter board description"
                                rows="3"
                            />

                            <button type="submit">Save Board Changes</button>

                            <button
                                type="button"
                                onClick={() => {
                                    setBoardName(board.Name || "");
                                    setBoardDescription(board.Description || "");
                                    setShowBoardSettings(false);
                                }}
                            >
                                Cancel
                            </button>
                        </form>

                        <hr />

                        <h4>Board Members</h4>

                        <form onSubmit={handleAddMember}>
                            <input
                                type="email"
                                value={newMemberEmail}
                                onChange={e => setNewMemberEmail(e.target.value)}
                                placeholder="Enter registered user's email"
                                required
                            />
                            <button type="submit">Add Member</button>
                        </form>

                        {members.map(member => (
                            <div key={member._id}>
                                <span>{member.Name} ({member.Email})</span>

                                {String(member._id) !== String(boardOwnerId) && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveMember(member._id)}
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                        ))}
                    </section>
                )}

                <div className="board-toolbar">
                    <h2>TaskBoard</h2>
                    <button onClick={openCreateForm}>+ Add Task</button>
                </div>

                <div className="board-toolbar">
                    <input
                        type="search"
                        placeholder="Search tasks..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />

                    <select
                        value={priorityFilter}
                        onChange={e => setPriorityFilter(e.target.value)}
                    >
                        <option value="All">All Priorities</option>
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                    </select>
                </div>

                {showForm && (
                    <form
                        className="task-form"
                        onSubmit={editingTaskId ? handleUpdateTask : handleCreateTask}
                    >
                        <h3>{editingTaskId ? "Edit Task" : "Create New Task"}</h3>

                        <input
                            type="text"
                            name="Title"
                            placeholder="Enter task title"
                            value={formData.Title}
                            onChange={handleChange}
                            required
                        />

                        <textarea
                            name="Description"
                            placeholder="Enter task description"
                            value={formData.Description}
                            onChange={handleChange}
                            rows="3"
                        />

                        <label>Priority</label>
                        <select
                            name="Priority"
                            value={formData.Priority}
                            onChange={handleChange}
                        >
                            <option value="Low">Low Priority</option>
                            <option value="Medium">Medium Priority</option>
                            <option value="High">High Priority</option>
                        </select>

                        <label>Due Date</label>
                        <input
                            type="date"
                            name="DueDate"
                            value={formData.DueDate}
                            onChange={handleChange}
                        />

                        <label>Assign To</label>
                        <select
                            name="Assignee"
                            value={formData.Assignee}
                            onChange={handleChange}
                        >
                            <option value="">Unassigned</option>
                            {members.map(member => (
                                <option key={member._id} value={member._id}>
                                    {member.Name} ({member.Email})
                                </option>
                            ))}
                        </select>

                        <button type="submit">
                            {editingTaskId ? "Update Task" : "Save Task"}
                        </button>
                        <button type="button" onClick={resetForm}>Cancel</button>
                    </form>
                )}

                <form className="task-form" onSubmit={handleAddColumn}>
                    <h3>Add Column</h3>
                    <input
                        type="text"
                        placeholder="New column name"
                        value={newColumnName}
                        onChange={e => setNewColumnName(e.target.value)}
                        required
                    />
                    <button type="submit">Add Column</button>
                </form>

                <div className="kanban-columns">
                    {columns.map((column, index) => {
                        const columnTasks = filteredTasks.filter(task => {
                            const taskColumnId = task.ColumnId?._id || task.ColumnId;
                            return String(taskColumnId) === String(column._id);
                        });

                        return (
                            <section
                                className="kanban-column"
                                key={column._id}
                                onDragOver={e => e.preventDefault()}
                                onDrop={() => {
                                    if (draggedTask) {
                                        handleTaskDrop(column._id);
                                    } else if (draggedColumnId) {
                                        handleColumnDrop(column._id);
                                    }
                                }}
                            >
                                <div
                                    className="kanban-column-header"
                                    draggable
                                    onDragStart={() => setDraggedColumnId(column._id)}
                                    onDragEnd={() => setDraggedColumnId(null)}
                                >
                                    {editingColumnId === column._id ? (
                                        <>
                                            <input
                                                value={editingColumnName}
                                                onChange={e => setEditingColumnName(e.target.value)}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleRenameColumn(column._id)}
                                            >
                                                Save
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingColumnId(null)}
                                            >
                                                Cancel
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <h3>{column.Name}</h3>
                                            <span>{columnTasks.length}</span>

                                            <button
                                                type="button"
                                                disabled={index === 0}
                                                onClick={() => handleMoveColumn(index, -1)}
                                                title="Move column left"
                                            >
                                                ↑
                                            </button>

                                            <button
                                                type="button"
                                                disabled={index === columns.length - 1}
                                                onClick={() => handleMoveColumn(index, 1)}
                                                title="Move column right"
                                            >
                                                ↓
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingColumnId(column._id);
                                                    setEditingColumnName(column.Name);
                                                }}
                                            >
                                                Rename
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleDeleteColumn(column._id)}
                                            >
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </div>

                                {columnTasks.length > 0 ? (
                                    columnTasks.map(task => {
                                        const priority = task.Priority || "Medium";
                                        const assigneeName = task.Assignee?.Name || "Unassigned";

                                        return (
                                            <div
                                                className="task-card"
                                                key={task._id}
                                                draggable
                                                onDragStart={() => handleTaskDragStart(task, column._id)}
                                                onDragEnd={() => {
                                                    setDraggedTask(null);
                                                    setDraggedColumnId(null);
                                                }}
                                                onDragOver={e => e.preventDefault()}
                                                onDrop={e => {
                                                    e.stopPropagation();
                                                    if (draggedTask) {
                                                        handleTaskDrop(column._id, task._id);
                                                    }
                                                }}
                                            >
                                                <h4>{task.Title}</h4>
                                                <p>{task.Description || "No description"}</p>

                                                <span className={`priority ${priority.toLowerCase()}`}>
                                                    {priority}
                                                </span>

                                                <p>
                                                    <strong>Due:</strong>{" "}
                                                    {task.DueDate
                                                        ? new Date(task.DueDate).toLocaleDateString()
                                                        : "No due date"}
                                                </p>

                                                <p>
                                                    <strong>Assigned:</strong> {assigneeName}
                                                </p>

                                                <div className="task-actions">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditClick(task)}
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteTask(task._id)}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>

                                                <label>Move Task:</label>
                                                <select
                                                    value={column._id}
                                                    onChange={e => handleMoveTask(task._id, e.target.value)}
                                                >
                                                    {columns.map(option => (
                                                        <option key={option._id} value={option._id}>
                                                            {option.Name}
                                                        </option>
                                                    ))}
                                                </select>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleComments(task._id)}
                                                >
                                                    {commentTaskId === task._id ? "Hide Comments" : "Comments"}
                                                </button>

                                                {commentTaskId === task._id && (
                                                    <div className="task-comments">
                                                        <h4>Comments</h4>

                                                        {comments.map(comment => (
                                                            <div key={comment._id}>
                                                                <p>
                                                                    <strong>
                                                                        {comment.UserId?.Name || "User"}:
                                                                    </strong>{" "}
                                                                    {comment.Message}
                                                                </p>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingCommentId(comment._id);
                                                                        setCommentMessage(comment.Message);
                                                                    }}
                                                                >
                                                                    Edit
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteComment(comment._id, task._id)}
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        ))}

                                                        <form onSubmit={e => handleCommentSubmit(e, task._id)}>
                                                            <textarea
                                                                value={commentMessage}
                                                                onChange={e => setCommentMessage(e.target.value)}
                                                                placeholder="Write a comment..."
                                                                required
                                                            />

                                                            <button type="submit">
                                                                {editingCommentId ? "Update Comment" : "Add Comment"}
                                                            </button>

                                                            {editingCommentId && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingCommentId(null);
                                                                        setCommentMessage("");
                                                                    }}
                                                                >
                                                                    Cancel Edit
                                                                </button>
                                                            )}
                                                        </form>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="empty-column">No tasks yet</p>
                                )}
                            </section>
                        );
                    })}
                </div>

                {filteredTasks.length === 0 && (
                    <p className="empty-column">No matching tasks found.</p>
                )}
            </main>
        </div>
    );
}

export default Board;
