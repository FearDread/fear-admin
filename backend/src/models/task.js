const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({
    task: { type: String, required: true, index: true, trim: true, maxlength: 200 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isComplete: { type: Boolean, default: false },
    status: { type: String, enum: ["todo", "doing", "done"], default: "todo" },
    priority: { type: String, enum: ["low", "normal", "high"], default: "normal" },
    dueAt: { type: Date, default: null },
    notes: { type: String, default: "", maxlength: 2000 },
}, { timestamps: true }
);

taskSchema.index({ isComplete: 1, dueAt: 1 });

module.exports = mongoose.model("Task", taskSchema);