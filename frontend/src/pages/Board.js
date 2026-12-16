import React, { useCallback, useEffect, useMemo, useState } from "react";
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
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [showTaskForm, setShowTaskForm] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [draggedTaskId, setDraggedTaskId] = useState(null);
    const [commentsByTask, setCommentsByTask] = useState({});
    const [commentDrafts, setCommentDrafts] = useState({});
    const [openComments, setOpenComments] = useState({});
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editingCommentText, setEditingCommentText] = useState("");
    const [memberEmail, setMemberEmail] = useState("");
    const [showMembers, setShowMembers] = useState(false);
    const [formData, setFormData] = useState({
        Title: "", Description: "", Priority: "Medium", DueDate: ""
    });

    const token = localStorage.getItem("token");
    const currentUser = JSON.parse(localStorage.getItem("user") || "null");
    const config = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` }
    }), [token]);

    const ownerId = board?.Owner?._id || board?.Owner;
    const isOwner = Boolean(ownerId && currentUser?._id && String(ownerId) === String(currentUser._id));

    const loadBoard = useCallback(async () => {
        const response = await api.get(`/boards/details/${boardId}`, config);
        if (response.data.status !== 1) {
            throw new Error(response.data.message || "Unable to load board");
        }
        const data = response.data.data || {};
        const boardData = data.Board || data.board || null;
        const columnData = data.Columns || data.columns || [];
        const taskData = columnData.flatMap((column) =>
            (column.Tasks || column.tasks || []).map((task) => ({
                ...task,
                ColumnId: task.ColumnId?._id || task.ColumnId || column._id
            }))
        );
        setBoard(boardData);
        setColumns(columnData);
        setTasks(taskData);
        if (boardData?.Members) setMembers(boardData.Members);
    }, [boardId, config]);

    const loadMembers = useCallback(async () => {
        const response = await api.get(`/boards/members/${boardId}`, config);
        if (response.data.status === 1) setMembers(response.data.data || []);
    }, [boardId, config]);

    useEffect(() => {
        if (!token) {
            navigate("/login");
            return;
        }
        let active = true;
        const initialLoad = async () => {
            try {
                await loadBoard();
                await loadMembers();
            } catch (error) {
                if (active) setMessage(error.response?.data?.message || error.message || "Unable to load board");
            } finally {
                if (active) setLoading(false);
            }
        };
        initialLoad();
        return () => { active = false; };
    }, [token, navigate, loadBoard, loadMembers]);

    const refreshBoard = async () => {
        await loadBoard();
    };

    const resetTaskForm = () => {
        setFormData({ Title: "", Description: "", Priority: "Medium", DueDate: "" });
        setEditingTaskId(null);
        setShowTaskForm(false);
    };

    const handleTaskSubmit = async (event) => {
        event.preventDefault();
        if (!formData.Title.trim()) return setMessage("Task title is required.");
        setBusy(true);
        try {
            if (editingTaskId) {
                const response = await api.put(`/tasks/update/${editingTaskId}`, formData, config);
                if (response.data.status !== 1) throw new Error(response.data.message || "Task update failed");
                setMessage("Task updated successfully.");
            } else {
                if (!columns.length) throw new Error("Create a column before adding a task.");
                const response = await api.post("/tasks/create", {
                    ...formData,
                    BoardId: boardId,
                    ColumnId: columns[0]._id
                }, config);
                if (response.data.status !== 1) throw new Error(response.data.message || "Task creation failed");
                setMessage("Task created successfully.");
            }
            resetTaskForm();
            await refreshBoard();
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to save task");
        } finally {
            setBusy(false);
        }
    };

    const startEditTask = (task) => {
        setEditingTaskId(task._id);
        setFormData({
            Title: task.Title || "",
            Description: task.Description || "",
            Priority: task.Priority || "Medium",
            DueDate: task.DueDate ? new Date(task.DueDate).toISOString().slice(0, 10) : ""
        });
        setShowTaskForm(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleDeleteTask = async (taskId) => {
        if (!window.confirm("Delete this task and its comments permanently?")) return;
        try {
            const response = await api.delete(`/tasks/delete/${taskId}`, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Task deletion failed");
            setTasks((previous) => previous.filter((task) => task._id !== taskId));
            setMessage("Task deleted successfully.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to delete task");
        }
    };

    const moveTask = async (taskId, columnId) => {
        try {
            const response = await api.put(`/tasks/move/${taskId}`, { ColumnId: columnId }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Task move failed");
            await refreshBoard();
            setMessage("Task moved successfully.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to move task");
        }
    };

    const handleDrop = async (columnId) => {
        if (!draggedTaskId) return;
        const task = tasks.find((item) => item._id === draggedTaskId);
        setDraggedTaskId(null);
        if (task && String(task.ColumnId?._id || task.ColumnId) !== String(columnId)) {
            await moveTask(task._id, columnId);
        }
    };

    const addColumn = async () => {
        const name = window.prompt("Enter new column name:");
        if (!name || !name.trim()) return;
        try {
            const response = await api.post("/columns/create", { Name: name.trim(), BoardId: boardId }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Column creation failed");
            await refreshBoard();
            setMessage("Column added successfully.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to add column");
        }
    };

    const renameColumn = async (column) => {
        const name = window.prompt("Enter new column name:", column.Name);
        if (!name || !name.trim() || name.trim() === column.Name) return;
        try {
            const response = await api.put(`/columns/update/${column._id}`, { Name: name.trim() }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Column rename failed");
            await refreshBoard();
            setMessage("Column renamed successfully.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to rename column");
        }
    };

    const deleteColumn = async (column) => {
        if (!window.confirm(`Delete column "${column.Name}" and ALL tasks/comments inside it? This cannot be undone.`)) return;
        try {
            const response = await api.delete(`/columns/delete/${column._id}`, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Column deletion failed");
            await refreshBoard();
            setMessage("Column and its tasks deleted.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to delete column");
        }
    };

    const toggleComments = async (taskId) => {
        const willOpen = !openComments[taskId];
        setOpenComments((previous) => ({ ...previous, [taskId]: willOpen }));
        if (willOpen && !commentsByTask[taskId]) {
            try {
                const response = await api.get(`/tasks/comments/${taskId}`, config);
                if (response.data.status === 1) {
                    setCommentsByTask((previous) => ({ ...previous, [taskId]: response.data.data || [] }));
                }
            } catch (error) {
                setMessage(error.response?.data?.message || "Unable to load comments");
            }
        }
    };

    const addComment = async (taskId) => {
        const Message = (commentDrafts[taskId] || "").trim();
        if (!Message) return;
        try {
            const response = await api.post(`/tasks/comment/${taskId}`, { Message }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Comment failed");
            const refreshed = await api.get(`/tasks/comments/${taskId}`, config);
            setCommentsByTask((previous) => ({ ...previous, [taskId]: refreshed.data.data || [] }));
            setCommentDrafts((previous) => ({ ...previous, [taskId]: "" }));
            setMessage("Comment added.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to add comment");
        }
    };

    const saveCommentEdit = async (commentId, taskId) => {
        try {
            const response = await api.put(`/tasks/comment/${commentId}`, { Message: editingCommentText }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Comment update failed");
            const refreshed = await api.get(`/tasks/comments/${taskId}`, config);
            setCommentsByTask((previous) => ({ ...previous, [taskId]: refreshed.data.data || [] }));
            setEditingCommentId(null);
            setEditingCommentText("");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to update comment");
        }
    };

    const deleteComment = async (commentId, taskId) => {
        if (!window.confirm("Delete this comment?")) return;
        try {
            const response = await api.delete(`/tasks/comment/${commentId}`, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Comment deletion failed");
            setCommentsByTask((previous) => ({
                ...previous,
                [taskId]: (previous[taskId] || []).filter((comment) => comment._id !== commentId)
            }));
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to delete comment");
        }
    };

    const updateBoard = async () => {
        const name = window.prompt("Board name:", board.Name || "");
        if (!name || !name.trim()) return;
        const description = window.prompt("Board description:", board.Description || "");
        if (description === null) return;
        try {
            const response = await api.put(`/boards/update/${boardId}`, { Name: name.trim(), Description: description }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Board update failed");
            await refreshBoard();
            setMessage("Board updated successfully.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to update board");
        }
    };

    const deleteBoard = async () => {
        if (!window.confirm("Delete this board and all its columns, tasks and comments permanently?")) return;
        try {
            const response = await api.delete(`/boards/delete/${boardId}`, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Board deletion failed");
            navigate("/dashboard");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to delete board");
        }
    };

    const addMember = async (event) => {
        event.preventDefault();
        if (!memberEmail.trim()) return;
        try {
            const response = await api.post(`/boards/add-member/${boardId}`, { Email: memberEmail.trim() }, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Unable to add member");
            setMemberEmail("");
            await loadMembers();
            setMessage("Board member added.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to add member");
        }
    };

    const removeMember = async (member) => {
        if (!window.confirm(`Remove ${member.Name} from this board?`)) return;
        try {
            const response = await api.delete(`/boards/remove-member/${boardId}/${member._id}`, config);
            if (response.data.status !== 1) throw new Error(response.data.message || "Unable to remove member");
            await loadMembers();
            setMessage("Member removed.");
        } catch (error) {
            setMessage(error.response?.data?.message || error.message || "Unable to remove member");
        }
    };

    if (loading) return <div className="dashboard-loading">Loading Board...</div>;
    if (!board) return <main className="board-content"><p className="dashboard-message">{message || "Board not found"}</p><button onClick={() => navigate("/dashboard")}>Back to Dashboard</button></main>;

    return (
        <div className="board-page">
            <header className="board-header">
                <div>
                    <h1>{board.Name}</h1>
                    <p>{board.Description || "Manage your tasks"}</p>
                </div>
                <div className="board-header-actions">
                    <button className="secondary-btn" onClick={() => navigate("/dashboard")}>Dashboard</button>
                    {isOwner && <>
                        <button className="secondary-btn" onClick={updateBoard}>Edit Board</button>
                        <button className="danger-btn" onClick={deleteBoard}>Delete Board</button>
                    </>}
                </div>
            </header>

            <main className="board-content">
                {message && <div className="board-message">{message}</div>}

                <div className="board-toolbar">
                    <h2>Kanban Board</h2>
                    <div className="board-toolbar-actions">
                        <button onClick={() => { resetTaskForm(); setShowTaskForm((value) => !value); }}>+ Add Task</button>
                        <button className="secondary-btn" onClick={addColumn}>+ Add Column</button>
                        <button className="secondary-btn" onClick={() => setShowMembers((value) => !value)}>Board Members ({members.length})</button>
                    </div>
                </div>

                {showMembers && <section className="members-panel">
                    <h3>Board Members</h3>
                    {isOwner && <form className="member-add-form" onSubmit={addMember}>
                        <input type="email" placeholder="Registered user's email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} required />
                        <button type="submit">Add Member</button>
                    </form>}
                    <ul className="member-list">
                        {members.map((member) => <li key={member._id}>
                            <span>{member.Name} <small>{member.Email}</small></span>
                            {isOwner && String(member._id) !== String(ownerId) && <button className="danger-text-btn" onClick={() => removeMember(member)}>Remove</button>}
                        </li>)}
                    </ul>
                </section>}

                {showTaskForm && <form className="task-form task-edit-form" onSubmit={handleTaskSubmit}>
                    <h3>{editingTaskId ? "Edit Task" : "Create Task"}</h3>
                    <input type="text" placeholder="Task title" value={formData.Title} onChange={(event) => setFormData({ ...formData, Title: event.target.value })} required />
                    <textarea placeholder="Task description" rows="3" value={formData.Description} onChange={(event) => setFormData({ ...formData, Description: event.target.value })} />
                    <select value={formData.Priority} onChange={(event) => setFormData({ ...formData, Priority: event.target.value })}>
                        <option value="Low">Low Priority</option><option value="Medium">Medium Priority</option><option value="High">High Priority</option>
                    </select>
                    <label>Due date</label>
                    <input type="date" value={formData.DueDate} onChange={(event) => setFormData({ ...formData, DueDate: event.target.value })} />
                    <div className="form-actions">
                        <button type="submit" disabled={busy}>{busy ? "Saving..." : editingTaskId ? "Update Task" : "Save Task"}</button>
                        <button type="button" className="secondary-btn" onClick={resetTaskForm}>Cancel</button>
                    </div>
                </form>}

                <div className="kanban-columns">
                    {columns.map((column) => {
                        const columnTasks = tasks.filter((task) => String(task.ColumnId?._id || task.ColumnId) === String(column._id));
                        return <section className="kanban-column" key={column._id} onDragOver={(event) => event.preventDefault()} onDrop={() => handleDrop(column._id)}>
                            <div className="kanban-column-header">
                                <h3>{column.Name}</h3><span>{columnTasks.length}</span>
                            </div>
                            {isOwner && <div className="column-actions">
                                <button onClick={() => renameColumn(column)}>Rename</button>
                                <button className="danger-text-btn" onClick={() => deleteColumn(column)}>Delete</button>
                            </div>}
                            {columnTasks.length ? columnTasks.map((task) => {
                                const priority = task.Priority || "Medium";
                                return <article className="task-card" key={task._id} draggable onDragStart={() => setDraggedTaskId(task._id)} onDragEnd={() => setDraggedTaskId(null)}>
                                    <h4>{task.Title}</h4>
                                    <p>{task.Description || "No description"}</p>
                                    <span className={`priority ${priority.toLowerCase()}`}>{priority}</span>
                                    {task.DueDate && <p className="task-due-date">Due: {new Date(task.DueDate).toLocaleDateString()}</p>}
                                    <label>Move task</label>
                                    <select value={column._id} onChange={(event) => moveTask(task._id, event.target.value)}>
                                        {columns.map((option) => <option key={option._id} value={option._id}>{option.Name}</option>)}
                                    </select>
                                    <div className="task-actions">
                                        <button onClick={() => startEditTask(task)}>Edit</button>
                                        <button className="danger-text-btn" onClick={() => handleDeleteTask(task._id)}>Delete</button>
                                        <button className="secondary-btn" onClick={() => toggleComments(task._id)}>Comments</button>
                                    </div>
                                    {openComments[task._id] && <div className="task-comments">
                                        {(commentsByTask[task._id] || []).map((comment) => {
                                            const authorId = comment.UserId?._id || comment.UserId;
                                            const canEdit = String(authorId) === String(currentUser?._id);
                                            return <div className="comment-item" key={comment._id}>
                                                <strong>{comment.UserId?.Name || "User"}</strong>
                                                {editingCommentId === comment._id ? <>
                                                    <textarea value={editingCommentText} onChange={(event) => setEditingCommentText(event.target.value)} />
                                                    <button onClick={() => saveCommentEdit(comment._id, task._id)}>Save</button>
                                                    <button className="secondary-btn" onClick={() => setEditingCommentId(null)}>Cancel</button>
                                                </> : <p>{comment.Message}</p>}
                                                {(canEdit || isOwner) && editingCommentId !== comment._id && <div className="comment-actions">
                                                    {canEdit && <button onClick={() => { setEditingCommentId(comment._id); setEditingCommentText(comment.Message); }}>Edit</button>}
                                                    <button className="danger-text-btn" onClick={() => deleteComment(comment._id, task._id)}>Delete</button>
                                                </div>}
                                            </div>;
                                        })}
                                        <div className="comment-add-form">
                                            <input value={commentDrafts[task._id] || ""} onChange={(event) => setCommentDrafts((previous) => ({ ...previous, [task._id]: event.target.value }))} placeholder="Write a comment..." />
                                            <button onClick={() => addComment(task._id)}>Send</button>
                                        </div>
                                    </div>}
                                </article>;
                            }) : <p className="empty-column">No tasks yet. Drop a task here or add one.</p>}
                        </section>;
                    })}
                </div>
            </main>
        </div>
    );
}

export default Board;
